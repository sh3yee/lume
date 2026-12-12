import { t } from '@/app/i18n'
import { isTauri } from '@/platform/tauri/client'
import { readDroppedMarkdownFile } from '@/platform/tauri/files'
import { prepareDocumentImages } from '@/features/images/services/imageAssetService'
import { isGitConflictPath } from '@/features/git/gitConflictPaths'
import { openBrowserDocument, saveBrowserDocument } from '@/platform/browser/files'
import { openDocument, selectSavePath, writeDocument } from '@/platform/tauri/files'

import { codeLanguages, documentLanguage } from '@/features/editor/source/languages'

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

export async function saveDocumentFile(
  document: {
    languageOverride?: string
    detectedLanguage?: string
    editorView?: string
    kind?: string
    content: string
    id: string
    name: string
    path: string | null
  },
  saveAs = false,
) {
  const language = documentLanguage(document)
  const markdown = language === 'Markdown'
  const extension = markdown
    ? 'md'
    : (codeLanguages.find((item) => item.name === language)?.extensions[0] ?? 'txt')
  const name =
    document.kind !== 'file' && !document.name.includes('.')
      ? document.name + '.' + extension
      : document.name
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
  if (isGitConflictPath(path)) throw new Error(t('此文件有 Git 合并冲突，请在版本管理中解决。'))
  const prepared =
    markdown && (document.kind !== 'file' || /\.(md|markdown)$/i.test(document.name))
      ? await prepareDocumentImages(document.content, path, document.id, document.path)
      : { content: document.content, imageReplacements: new Map<string, string>() }
  await writeDocument(path, prepared.content)
  return { ...prepared, name: path.split(/[\\/]/).pop() || document.name, path }
}
