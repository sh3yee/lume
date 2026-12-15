import type { OpenDocument } from './documentTypes'
export const withoutBom = (text: string) => text.replace(/^\uFEFF/, '')
export const hasBom = (text: string) => text.startsWith('\uFEFF')
export const lineEnding = (doc: Pick<OpenDocument, 'content' | 'lineEnding'>) =>
  doc.content.match(/\r?\n/)?.[0] ?? doc.lineEnding ?? '\n'
export const normalizeLines = (text: string) => text.replace(/\r\n/g, '\n')
export function withFormat(text: string, doc: Pick<OpenDocument, 'content' | 'lineEnding'>) {
  return (hasBom(doc.content) ? '\uFEFF' : '') + text.replace(/\r?\n/g, lineEnding(doc))
}
export function formatMarkdown(text: string, doc: OpenDocument) {
  if (doc.kind === 'file') {
    const trailing = doc.content.match(/(?:\r?\n)+$/)?.[0] ?? ''
    text = text.replace(/(?:\r?\n)+$/, '') + trailing
  }
  return withFormat(text, doc)
}
export const isLargeText = (text: string) => text.length >= 1024 * 1024
