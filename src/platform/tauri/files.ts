import { textExtensions } from '@/features/files/textFiles'
import { t } from '@/app/i18n'
import { invokeCommand } from './client'

export interface MarkdownFile {
  path: string
  name: string
  content: string
}

/** 使用原生对话框选择并读取 Markdown 文件。 */
export async function openDocument() {
  const { open } = await import('@tauri-apps/plugin-dialog')
  const selected = await open({
    multiple: false,
    filters: [
      { name: t('文本文件'), extensions: textExtensions },
      { name: t('所有文件'), extensions: ['*'] },
    ],
  })
  if (typeof selected !== 'string') return null
  return readDroppedMarkdownFile(selected)
}

export async function selectSavePath(
  currentPath: string | null,
  currentName: string,
  saveAs: boolean,
) {
  if (currentPath && !saveAs) return currentPath
  const { save } = await import('@tauri-apps/plugin-dialog')
  return save({ defaultPath: currentName })
}

export async function writeDocument(path: string, content: string) {
  const { writeFile } = await import('@tauri-apps/plugin-fs')
  await writeFile(path, new TextEncoder().encode(content))
}

export function readDroppedMarkdownFile(path: string) {
  return invokeCommand<MarkdownFile>('lume_read_markdown_file', { path })
}

export function revealFileInFolder(path: string) {
  return invokeCommand<void>('lume_reveal_file', { path })
}
