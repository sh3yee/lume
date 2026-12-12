import { t } from '@/app/i18n'
import { textExtensions } from '@/features/files/textFiles'
export interface BrowserDocumentFile {
  content: string
  name: string
  path: null
}

/** 使用浏览器 File API 选择并读取 Markdown 文件。 */
export function openBrowserDocument(): Promise<BrowserDocumentFile | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = textExtensions.map((ext) => '.' + ext).join(',')
    input.style.display = 'none'
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      void file
        .arrayBuffer()
        .then((bytes) => {
          const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
          if (content.includes('\0')) throw new Error(t('无法编辑二进制文件'))
          resolve({ content, name: file.name, path: null })
        })
        .catch(reject)
    }
    input.oncancel = () => resolve(null)
    document.body.appendChild(input)
    input.click()
    input.remove()
  })
}

/** 使用浏览器下载能力保存 Markdown。 */
export function saveBrowserDocument(content: string, name: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
