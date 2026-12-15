import type { OpenDocument } from './documentTypes'
import { fileLanguage } from '@/features/files/fileLanguages'
import { detectDraftLanguage } from './draftLanguage'
import { isLargeText } from './textFormat'

type ModeDocument = Pick<
  OpenDocument,
  'kind' | 'name' | 'content' | 'editorView' | 'languageOverride' | 'detectedLanguage'
>

export function documentLanguage(doc: ModeDocument) {
  if (doc.languageOverride) return doc.languageOverride
  if (doc.kind === 'file') return fileLanguage(doc.name)
  if (doc.detectedLanguage) return doc.detectedLanguage
  if (doc.kind === 'placeholder' || doc.editorView === 'wysiwyg') return 'Markdown'
  return doc.kind === 'draft' ? detectDraftLanguage(doc.content) : 'Markdown'
}

export function selectLanguage(doc: ModeDocument, language: string) {
  doc.languageOverride = language || undefined
  delete doc.detectedLanguage
  if (!language && doc.kind !== 'file') {
    const detected = detectDraftLanguage(doc.content)
    if (detected !== 'Markdown') doc.detectedLanguage = detected
  }
  doc.editorView = documentLanguage(doc) === 'Markdown' ? 'wysiwyg' : 'source'
}

export function documentView(
  doc: ModeDocument,
  language: string,
  defaultView: 'source' | 'wysiwyg',
) {
  if (language !== 'Markdown' || isLargeText(doc.content)) return 'source'
  if (doc.editorView) return doc.editorView === 'wysiwyg' ? 'wysiwyg' : 'source'
  return doc.kind === 'file' ? defaultView : 'wysiwyg'
}

export function refreshFileMode(doc: ModeDocument, name: string) {
  if (doc.name === name) return
  if (
    doc.kind === 'file' &&
    fileLanguage(doc.name) === fileLanguage(name) &&
    doc.name.split('.').pop()?.toLowerCase() === name.split('.').pop()?.toLowerCase()
  )
    return
  delete doc.languageOverride
  delete doc.detectedLanguage
  delete doc.editorView
}
