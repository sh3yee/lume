use crate::error::{LumeError, LumeResult};
use serde::Serialize;
use std::{
    collections::HashMap,
    fs::OpenOptions,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

const MAX_WORKSPACE_ENTRIES: usize = 5_000;
const MAX_WORKSPACE_DEPTH: usize = 32;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceEntry {
    pub name: String,
    pub path: String,
    pub is_directory: bool,
    pub children: Vec<WorkspaceEntry>,
}

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct WorkspaceFileStamp {
    pub modified_millis: u128,
    pub size: u64,
    pub is_directory: bool,
}

pub(crate) fn is_text_path(path: &Path) -> bool {
    if let Some(name) = path.file_name().and_then(|value| value.to_str()) {
        if include_str!("../../../src/features/files/text-names.txt")
            .split_whitespace()
            .any(|candidate| name.eq_ignore_ascii_case(candidate))
        {
            return true;
        }
    }
    let Some(extension) = path.extension().and_then(|value| value.to_str()) else {
        return false;
    };
    include_str!("../../../src/features/files/text-extensions.txt")
        .split_whitespace()
        .any(|candidate| extension.eq_ignore_ascii_case(candidate))
}

#[derive(Serialize)]
pub struct WorkspaceTree {
    entries: Vec<WorkspaceEntry>,
    truncated: bool,
}

// 树和轮询共用遍历顺序、过滤与计数，避免展示的文件未被监听。
struct Scan<'a> {
    excluded: &'a [String],
    count: usize,
    truncated: bool,
    stamps: Option<HashMap<String, WorkspaceFileStamp>>,
}

impl Scan<'_> {
    fn visit(&mut self, directory: &Path, depth: usize) -> LumeResult<Vec<WorkspaceEntry>> {
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(directory)?.flatten() {
            let file_name = entry.file_name();
            let name = file_name.to_string_lossy();
            if name.eq_ignore_ascii_case(".git") {
                continue;
            }
            // 从目录项读取类型，优先排除无需额外读取元数据的条目。
            let Ok(file_type) = entry.file_type() else {
                continue;
            };
            let is_directory = file_type.is_dir();
            if file_type.is_symlink()
                || (is_directory
                    && self
                        .excluded
                        .iter()
                        .any(|item| name.eq_ignore_ascii_case(item)))
                || (!is_directory && (!file_type.is_file() || !is_text_path(Path::new(&file_name))))
            {
                continue;
            }
            let path = entry.path();
            // 轮询需要最新的时间戳和大小，路径上的链接变化也要重新检查。
            let metadata = if self.stamps.is_some() {
                let Ok(metadata) = std::fs::symlink_metadata(&path) else {
                    continue;
                };
                if metadata.file_type() != file_type {
                    continue;
                }
                Some(metadata)
            } else {
                None
            };
            if depth > MAX_WORKSPACE_DEPTH || self.count >= MAX_WORKSPACE_ENTRIES {
                self.truncated = true;
                break;
            }
            self.count += 1;
            if let (Some(stamps), Some(metadata)) = (&mut self.stamps, metadata) {
                let modified_millis = metadata
                    .modified()
                    .ok()
                    .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                    .map_or(0, |time| time.as_millis());
                stamps.insert(
                    path.to_string_lossy().into_owned(),
                    WorkspaceFileStamp {
                        modified_millis,
                        size: if is_directory { 0 } else { metadata.len() },
                        is_directory,
                    },
                );
            }
            let children = if is_directory {
                self.visit(&path, depth + 1).unwrap_or_default()
            } else {
                Vec::new()
            };
            if self.stamps.is_none() {
                entries.push(WorkspaceEntry {
                    name: name.into_owned(),
                    path: path.to_string_lossy().into_owned(),
                    is_directory,
                    children,
                });
            }
        }
        entries.sort_by(|a, b| {
            b.is_directory
                .cmp(&a.is_directory)
                .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
        });
        Ok(entries)
    }
}

pub fn read_workspace(path: &str, excluded: &[String]) -> LumeResult<WorkspaceTree> {
    let root = Path::new(path);
    let metadata = std::fs::symlink_metadata(root)?;
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Err(LumeError::InvalidPath(
            "工作区路径必须是普通目录".to_string(),
        ));
    }
    let mut scan = Scan {
        excluded,
        count: 0,
        truncated: false,
        stamps: None,
    };
    let entries = scan.visit(root, 0)?;
    Ok(WorkspaceTree {
        entries,
        truncated: scan.truncated,
    })
}

pub fn create_workspace_entry(
    parent_path: &str,
    name: &str,
    is_directory: bool,
) -> LumeResult<String> {
    let parent = Path::new(parent_path);
    let metadata = std::fs::symlink_metadata(parent)?;
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Err(LumeError::InvalidPath("目标位置必须是普通目录".to_string()));
    }
    let name = name.trim();
    if name.is_empty()
        || matches!(name, "." | "..")
        || Path::new(name).components().count() != 1
        || name.contains(['/', '\\'])
    {
        return Err(LumeError::InvalidPath("名称不能包含路径分隔符".to_string()));
    }
    let path = parent.join(name);
    if path.exists() {
        return Err(LumeError::InvalidPath("同名文件或文件夹已存在".to_string()));
    }
    if is_directory {
        std::fs::create_dir(&path)?;
    } else {
        if !is_text_path(&path) {
            return Err(LumeError::InvalidPath("不支持此文本文件扩展名".to_string()));
        }
        OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)?;
    }
    Ok(path.to_string_lossy().into_owned())
}

fn canonical_workspace_path(workspace_path: &str) -> LumeResult<PathBuf> {
    let root = std::fs::canonicalize(workspace_path)?;
    if !root.is_dir() {
        return Err(LumeError::InvalidPath(
            "工作区路径必须是普通目录".to_string(),
        ));
    }
    Ok(root)
}

fn ensure_workspace_descendant(root: &Path, path: &Path) -> LumeResult<PathBuf> {
    let canonical = std::fs::canonicalize(path)?;
    if !canonical.starts_with(root) {
        return Err(LumeError::InvalidPath(
            "不能操作工作区之外的路径".to_string(),
        ));
    }
    Ok(canonical)
}

fn ensure_workspace_entry(root: &Path, path: &Path) -> LumeResult<PathBuf> {
    let canonical = ensure_workspace_descendant(root, path)?;
    if canonical == root {
        return Err(LumeError::InvalidPath("不能操作工作区根目录".to_string()));
    }
    Ok(canonical)
}

fn ensure_destination(root: &Path, parent_path: &str, name: &str) -> LumeResult<PathBuf> {
    let parent = ensure_workspace_descendant(root, Path::new(parent_path))?;
    if !parent.is_dir() {
        return Err(LumeError::InvalidPath("目标位置必须是普通目录".to_string()));
    }
    let name = name.trim();
    if name.is_empty()
        || matches!(name, "." | "..")
        || Path::new(name).components().count() != 1
        || name.contains(['/', '\\'])
    {
        return Err(LumeError::InvalidPath("名称不能包含路径分隔符".to_string()));
    }
    let destination = parent.join(name);
    if destination.exists() {
        return Err(LumeError::InvalidPath("同名文件或文件夹已存在".to_string()));
    }
    Ok(destination)
}

pub fn rename_workspace_entry(
    workspace_path: &str,
    path: &str,
    new_name: &str,
) -> LumeResult<String> {
    let root = canonical_workspace_path(workspace_path)?;
    let source = ensure_workspace_entry(&root, Path::new(path))?;
    let parent = source
        .parent()
        .ok_or_else(|| LumeError::InvalidPath("无法确定父目录".to_string()))?;
    let destination = ensure_destination(&root, &parent.to_string_lossy(), new_name)?;
    if source.is_file() && !is_text_path(&destination) {
        return Err(LumeError::InvalidPath("不支持此文本文件扩展名".to_string()));
    }
    std::fs::rename(source, &destination)?;
    Ok(destination.to_string_lossy().into_owned())
}

pub fn move_workspace_entry(
    workspace_path: &str,
    path: &str,
    target_directory: &str,
) -> LumeResult<String> {
    let root = canonical_workspace_path(workspace_path)?;
    let source = ensure_workspace_entry(&root, Path::new(path))?;
    let target = ensure_workspace_descendant(&root, Path::new(target_directory))?;
    if !target.is_dir() || target.starts_with(&source) {
        return Err(LumeError::InvalidPath("目标目录无效".to_string()));
    }
    let name = source
        .file_name()
        .ok_or_else(|| LumeError::InvalidPath("无法确定文件名".to_string()))?;
    let destination = target.join(name);
    if destination.exists() {
        return Err(LumeError::InvalidPath("目标目录中存在同名条目".to_string()));
    }
    std::fs::rename(source, &destination)?;
    Ok(destination.to_string_lossy().into_owned())
}

pub fn delete_workspace_entry(workspace_path: &str, path: &str) -> LumeResult<()> {
    let root = canonical_workspace_path(workspace_path)?;
    let target = ensure_workspace_entry(&root, Path::new(path))?;
    if target.is_dir() {
        std::fs::remove_dir_all(target)?;
    } else {
        std::fs::remove_file(target)?;
    }
    Ok(())
}

pub fn workspace_file_stamps(
    path: &str,
    excluded: &[String],
) -> LumeResult<HashMap<String, WorkspaceFileStamp>> {
    let root = Path::new(path);
    let metadata = std::fs::symlink_metadata(root)?;
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Err(LumeError::InvalidPath(
            "工作区路径必须是普通目录".to_string(),
        ));
    }
    let mut scan = Scan {
        excluded,
        count: 0,
        truncated: false,
        stamps: Some(HashMap::new()),
    };
    scan.visit(root, 0)?;
    Ok(scan.stamps.unwrap_or_default())
}
