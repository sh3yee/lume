import { t } from '@/app/i18n'
import { useDocumentStore } from '@/features/documents/model/documentStore'
import { useWorkspaceStore } from '@/features/workspace/model/workspaceStore'
import { isSameDocumentPath } from '@/features/documents/model/documentPath'
import { isTauri } from '@/platform/tauri/client'
import { readDroppedMarkdownFile } from '@/platform/tauri/files'
import {
  collectStagedSources,
  prepareDocumentImages,
} from '@/features/images/services/imageAssetService'
import { isGitConflictPath } from '@/features/git/gitConflictPaths'
import { openBrowserDocument, saveBrowserDocument } from '@/platform/browser/files'
import { openDocument, selectSavePath, writeDocument } from '@/platform/tauri/files'

import { isMarkdownPath } from '../textFiles'
import { suggestedFileName } from '../fileLanguages'
import type { OpenDocument } from '@/features/documents/model/documentTypes'
import { documentLanguage } from '@/features/documents/model/documentMode'

export interface OpenFilesResult {
  opened: number
  rejected: Array<{ path: string; message: string }>
}

const MAX_DROPPED_FILES = 20

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return t('读取失败')
}

export async function selectDocumentFile() {
  return isTauri() ? openDocument() : openBrowserDocument()
}

export async function readDroppedDocuments(paths: string[]) {
  const files: Array<{ content: string; name: string; path: string }> = []
  const result: OpenFilesResult = { opened: 0, rejected: [] }
  const limitedPaths = paths.slice(0, MAX_DROPPED_FILES)

  if (paths.length > MAX_DROPPED_FILES) {
    result.rejected.push({ path: '', message: t('单次最多打开 {0} 个文件', MAX_DROPPED_FILES) })
  }
  for (const path of limitedPaths) {
    try {
      files.push(await readDroppedMarkdownFile(path))
      result.opened += 1
    } catch (error) {
      result.rejected.push({ path, message: getErrorMessage(error) })
    }
  }
  return { files, result }
}

export async function saveDocumentFile(document: OpenDocument, saveAs = false) {
  const name =
    document.kind === 'file'
      ? document.name
      : suggestedFileName(document.name.replace(/[<>:"/\\|?*]/g, '_'), documentLanguage(document))
  if (!isTauri()) {
    saveBrowserDocument(document.content, name)
    return {
      content: document.content,
      name,
      path: document.path,
      imageReplacements: new Map<string, string>(),
    }
  }

  const path = await selectSavePath(document.path, name, saveAs)
  if (!path) return null
  if (
    useDocumentStore().documents.value.some(
      (other) => other.id !== document.id && isSameDocumentPath(other.path, path),
    )
  )
    throw new Error(t('目标文件已打开'))
  if (
    isSameDocumentPath(document.path, path) &&
    useWorkspaceStore().hasDocumentConflict(document.id)
  )
    throw new Error(t('请先解决文件冲突。'))
  if (isGitConflictPath(path)) throw new Error(t('此文件有 Git 合并冲突，请在版本管理中解决。'))
  const prepared = isMarkdownPath(path)
    ? await prepareDocumentImages(
        document.content,
        path,
        document.id,
        document.path ?? document.originalPath ?? null,
      )
    : { content: document.content, imageReplacements: new Map<string, string>() }
  if (collectStagedSources(prepared.content, document.id).length)
    throw new Error(t('文档含未迁移的图片，请先另存为 Markdown 或移除暂存图片引用。'))
  await writeDocument(path, prepared.content)
  return { ...prepared, name: path.split(/[\\/]/).pop() || document.name, path }
}
