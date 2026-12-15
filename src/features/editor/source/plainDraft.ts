import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { detectDraftLanguage } from '@/features/documents/model/draftLanguage'

export interface DraftCodeInput {
  language: string
  text: string
  before: string
  anchor: number
}

export type DraftPasteHandlers = {
  onCodePaste: (input: DraftCodeInput) => boolean
  onPlainPaste: () => void
}

export function isEmptyParagraph(doc: ProseNode) {
  return (
    doc.childCount === 1 &&
    doc.firstChild?.type.name === 'paragraph' &&
    !doc.firstChild.content.size
  )
}

// 已有格式、多个段落和对象仍由 Markdown 编辑器管理。
export function typedDraftCode(
  previous: ProseNode,
  current: ProseNode,
  head: number,
): DraftCodeInput | null {
  const paragraph = current.firstChild
  if (
    current.childCount !== 1 ||
    paragraph?.type.name !== 'paragraph' ||
    paragraph.childCount !== 1 ||
    !paragraph.firstChild?.isText ||
    paragraph.firstChild.marks.length ||
    previous.childCount !== 1 ||
    previous.firstChild?.type.name !== 'paragraph'
  )
    return null
  const text = paragraph.textContent
  const language = detectDraftLanguage(text)
  return language === 'Markdown'
    ? null
    : { language, text, before: previous.textContent, anchor: head - 1 }
}
