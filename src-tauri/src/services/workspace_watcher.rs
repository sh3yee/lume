use crate::{
    error::{LumeError, LumeResult},
    services::workspace_scanner::{self, WorkspaceFileStamp},
};
use notify::{Event, EventKind, RecursiveMode, Watcher};
use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    path::Path,
    sync::{
        mpsc::{self, RecvTimeoutError, Sender},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};

pub const WORKSPACE_CHANGE_EVENT: &str = "lume://workspace-change";
const EVENT_DEBOUNCE: Duration = Duration::from_millis(160);
const MAX_DEBOUNCE_WAIT: Duration = Duration::from_millis(450);
const FALLBACK_POLL_INTERVAL: Duration = Duration::from_millis(1500);

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceChangeBatch {
    pub workspace_path: String,
    pub changes: Vec<WorkspaceChange>,
    pub scan_duration_ms: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceChange {
    pub kind: WorkspaceChangeKind,
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub previous_path: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum WorkspaceChangeKind {
    Created,
    Modified,
    Deleted,
    Renamed,
}

enum WatcherSignal {
    Event(notify::Result<Event>),
    Stop,
}

#[derive(Default)]
struct WatcherControl {
    generation: u64,
    stop_tx: Option<Sender<WatcherSignal>>,
}

#[derive(Clone, Default)]
pub struct WorkspaceWatcherState(Arc<Mutex<WatcherControl>>);

impl WorkspaceWatcherState {
    fn replace_watcher(&self, stop_tx: Option<Sender<WatcherSignal>>) -> LumeResult<u64> {
        let mut control = self
            .0
            .lock()
            .map_err(|_| LumeError::Generic("工作区监听状态不可用".to_string()))?;
        control.generation += 1;
        if let Some(previous_tx) = std::mem::replace(&mut control.stop_tx, stop_tx) {
            let _ = previous_tx.send(WatcherSignal::Stop);
        }
        Ok(control.generation)
    }

    fn is_current(&self, generation: u64) -> bool {
        self.0
            .lock()
            .is_ok_and(|control| control.generation == generation)
    }
}

fn is_ignored_path(path: &Path, root: &Path, excluded: &[String]) -> bool {
    let relative = path.strip_prefix(root).unwrap_or(path);
    relative.components().any(|component| {
        let Some(name) = component.as_os_str().to_str() else {
            return false;
        };
        name.eq_ignore_ascii_case(".git")
            || excluded.iter().any(|item| name.eq_ignore_ascii_case(item))
    })
}

fn should_trigger_scan(event: &Event, root: &Path, excluded: &[String]) -> bool {
    if matches!(event.kind, EventKind::Access(_)) {
        return false;
    }
    if event.need_rescan() || event.paths.is_empty() {
        return true;
    }
    event
        .paths
        .iter()
        .any(|path| !is_ignored_path(path, root, excluded))
}

fn compare_snapshots(
    previous: &HashMap<String, WorkspaceFileStamp>,
    current: &HashMap<String, WorkspaceFileStamp>,
) -> Vec<WorkspaceChange> {
    let mut changes = Vec::new();
    let mut created_by_stamp: HashMap<&WorkspaceFileStamp, Vec<&String>> = HashMap::new();
    for (path, stamp) in current {
        if !previous.contains_key(path) {
            created_by_stamp.entry(stamp).or_default().push(path);
        }
    }
    let mut renamed_created: HashSet<&String> = HashSet::new();
    let mut renamed_deleted: HashSet<&String> = HashSet::new();

    for (previous_path, previous_stamp) in previous {
        if current.contains_key(previous_path) {
            continue;
        }
        let Some(bucket) = created_by_stamp.get(previous_stamp) else {
            continue;
        };
        let mut matched: Option<&String> = None;
        let mut unique = true;
        for path in bucket {
            if renamed_created.contains(path) {
                continue;
            }
            if matched.is_some() {
                unique = false;
                break;
            }
            matched = Some(path);
        }
        if unique {
            if let Some(path) = matched {
                renamed_created.insert(path);
                renamed_deleted.insert(previous_path);
                changes.push(WorkspaceChange {
                    kind: WorkspaceChangeKind::Renamed,
                    path: path.to_string(),
                    previous_path: Some(previous_path.clone()),
                });
            }
        }
    }
    for (path, stamp) in current {
        let kind = match previous.get(path) {
            None if !renamed_created.contains(path) => Some(WorkspaceChangeKind::Created),
            None => None,
            Some(previous_stamp) if previous_stamp != stamp => Some(WorkspaceChangeKind::Modified),
            Some(_) => None,
        };
        if let Some(kind) = kind {
            changes.push(WorkspaceChange {
                kind,
                path: path.clone(),
                previous_path: None,
            });
        }
    }
    for path in previous.keys() {
        if !current.contains_key(path) && !renamed_deleted.contains(path) {
            changes.push(WorkspaceChange {
                kind: WorkspaceChangeKind::Deleted,
                path: path.clone(),
                previous_path: None,
            });
        }
    }
    changes.sort_by(|left, right| left.path.cmp(&right.path));
    changes
}

fn emit_snapshot_diff(
    app: &AppHandle,
    state: &WorkspaceWatcherState,
    generation: u64,
    workspace_path: &str,
    excluded: &[String],
    previous: &mut HashMap<String, WorkspaceFileStamp>,
) {
    let started = Instant::now();
    let Ok(current) = workspace_scanner::workspace_file_stamps(workspace_path, excluded) else {
        return;
    };
    let changes = compare_snapshots(previous, &current);
    *previous = current;
    if changes.is_empty() || !state.is_current(generation) {
        return;
    }
    let payload = WorkspaceChangeBatch {
        workspace_path: workspace_path.to_string(),
        changes,
        scan_duration_ms: started.elapsed().as_millis() as u64,
    };
    let _ = app.emit(WORKSPACE_CHANGE_EVENT, payload);
}

pub fn start_workspace_watcher(
    app: AppHandle,
    state: WorkspaceWatcherState,
    workspace_path: String,
    excluded: Vec<String>,
) -> LumeResult<()> {
    let (tx, rx) = mpsc::channel::<WatcherSignal>();
    let generation = state.replace_watcher(Some(tx.clone()))?;
    let mut previous = workspace_scanner::workspace_file_stamps(&workspace_path, &excluded)?;

    let event_tx = tx.clone();
    let watcher = notify::recommended_watcher(move |result| {
        let _ = event_tx.send(WatcherSignal::Event(result));
    })
    .and_then(|mut watcher| {
        watcher.watch(Path::new(&workspace_path), RecursiveMode::Recursive)?;
        Ok(watcher)
    })
    .ok();

    thread::spawn(move || {
        // 优先使用操作系统原生文件系统事件，空闲时不唤醒也不扫描磁盘；失败时退回低频轮询。
        if let Some(_watcher) = watcher {
            let root = Path::new(&workspace_path);
            while state.is_current(generation) {
                let Ok(signal) = rx.recv() else {
                    break;
                };
                match signal {
                    WatcherSignal::Stop => break,
                    WatcherSignal::Event(Ok(event)) => {
                        if !should_trigger_scan(&event, root, &excluded) {
                            continue;
                        }
                    }
                    WatcherSignal::Event(Err(_)) => {}
                }

                // 合并短时间内的批量写入（如保存、切换分支），同时限定最长等待时间。
                let batch_started = Instant::now();
                let mut stopped = false;
                loop {
                    let remaining = MAX_DEBOUNCE_WAIT.saturating_sub(batch_started.elapsed());
                    if remaining.is_zero() {
                        break;
                    }
                    let timeout = EVENT_DEBOUNCE.min(remaining);
                    match rx.recv_timeout(timeout) {
                        Ok(WatcherSignal::Stop) | Err(RecvTimeoutError::Disconnected) => {
                            stopped = true;
                            break;
                        }
                        Ok(WatcherSignal::Event(Ok(event))) => {
                            if should_trigger_scan(&event, root, &excluded) {
                                continue;
                            }
                        }
                        Ok(WatcherSignal::Event(Err(_))) => continue,
                        Err(RecvTimeoutError::Timeout) => break,
                    }
                }
                if stopped || !state.is_current(generation) {
                    break;
                }
                emit_snapshot_diff(
                    &app,
                    &state,
                    generation,
                    &workspace_path,
                    &excluded,
                    &mut previous,
                );
            }
            return;
        }

        while state.is_current(generation) {
            match rx.recv_timeout(FALLBACK_POLL_INTERVAL) {
                Ok(WatcherSignal::Stop) | Err(RecvTimeoutError::Disconnected) => break,
                Ok(WatcherSignal::Event(_)) | Err(RecvTimeoutError::Timeout) => {}
            }
            if !state.is_current(generation) {
                break;
            }
            emit_snapshot_diff(
                &app,
                &state,
                generation,
                &workspace_path,
                &excluded,
                &mut previous,
            );
        }
    });
    Ok(())
}

pub fn stop_workspace_watcher(state: &WorkspaceWatcherState) -> LumeResult<()> {
    state.replace_watcher(None).map(|_| ())
}
