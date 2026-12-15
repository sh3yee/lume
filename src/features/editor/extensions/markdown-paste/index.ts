import { parserCtx, schemaCtx, type Editor } from '@milkdown/kit/core'
import { DOMParser, DOMSerializer } from '@milkdown/kit/prose/model'
import { Plugin } from '@milkdown/kit/prose/state'
import { $prose } from '@milkdown/kit/utils'
import { isEmptyParagraph, type DraftPasteHandlers } from '../../source/plainDraft'
import { detectDraftLanguage } from '@/features/documents/model/draftLanguage'
import { parseWithFootnoteContext } from '../footnotes/references'

const BLOCK_MARKDOWN_PATTERNS = [
  /^\[toc\]$/im,
  /^ {0,3}#{1,6}\s+\S/m,
  /^ {0,3}(?:[-+*]\s+\S|\d+[.)]\s+\S)/m,
  /^ {0,3}>\s?\S/m,
  /^ {0,3}(?:`{3,}|~{3,})\S*/m,
  /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/m,
  /^ {0,3}\[[^\]]+\]:\s+\S+/m,
  /^ {0,3}\[\^[^\]]+\]:\s+\S+/m,
]

const INLINE_MARKDOWN_PATTERNS = [
  /<!--[\s\S]*?-->|<[a-z][\w:-]*(?:\s[^<>]*?)?\s*\/?>(?:[\s\S]*?<\/[a-z][\w:-]*\s*>)?/i,
  /\[\^[^\]\s]+\]/,
  /!?\[[^\]\n]+\]\([^\s)]+(?:\s+["'][^"']*["'])?\)/,
  /(?:^|\s)\*\*\S(?:.*?\S)?\*\*(?:\s|$)/,
  /(?:^|\s)~~\S(?:.*?\S)?~~(?:\s|$)/,
  /(?:^|\s)`[^`\n]+`(?:\s|$)/,
]

function hasMarkdownTable(source: string) {
  const lines = source.split('\n')
  return lines.some((line, index) => {
    if (!line.includes('|')) return false
    const delimiter = lines[index + 1]?.trim() ?? ''
    return /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(delimiter)
  })
}

function isMarkdownSource(source: string) {
  const value = source.trim()
  if (!value) return false
  return (
    BLOCK_MARKDOWN_PATTERNS.some((pattern) => pattern.test(value)) ||
    INLINE_MARKDOWN_PATTERNS.some((pattern) => pattern.test(value)) ||
    hasMarkdownTable(value)
  )
}

const markdownPastePlugin = (handlers: DraftPasteHandlers) =>
  $prose((ctx) => {
    let pasteAsPlainText = false
    let resetPlainTextTimer: number | undefined

    return new Plugin({
      props: {
        handleKeyDown(view, event) {
          if (view.composing || event.isComposing || event.keyCode === 229) return false
          if (
            event.key.toLowerCase() !== 'v' ||
            !event.shiftKey ||
            (!event.ctrlKey && !event.metaKey)
          ) {
            return false
          }

          pasteAsPlainText = true
          window.clearTimeout(resetPlainTextTimer)
          resetPlainTextTimer = window.setTimeout(() => {
            pasteAsPlainText = false
          }, 1000)
          return false
        },
        handlePaste(view, event) {
          if (view.composing) return false
          if (pasteAsPlainText) {
            pasteAsPlainText = false
            window.clearTimeout(resetPlainTextTimer)
            const source = event.clipboardData?.getData('text/plain') ?? ''
            if (!source) return false

            event.preventDefault()
            handlers.onPlainPaste()
            const { from, to } = view.state.selection
            view.dispatch(
              view.state.tr
                .insertText(source, from, to)
                .setMeta('uiEvent', 'paste')
                .scrollIntoView(),
            )
            return true
          }

          const clipboard = event.clipboardData
          if (!clipboard || clipboard.files.length > 0) return false

          if (view.state.selection.$from.parent.type.spec.code) return false
          const text = clipboard.getData('text/plain')
          const source = text.replace(/\r\n?/g, '\n')
          const language = detectDraftLanguage(source)
          if (language !== 'Markdown') {
            const { doc, schema, tr } = view.state
            event.preventDefault()
            if (
              isEmptyParagraph(doc) &&
              handlers.onCodePaste({ language, text, before: '', anchor: text.length })
            )
              return true
            const block = schema.nodes.code_block.create(
              { language: language.toLowerCase() },
              schema.text(source),
            )
            view.dispatch(
              tr.replaceSelectionWith(block, false).setMeta('uiEvent', 'paste').scrollIntoView(),
            )
            return true
          }
          if (!isMarkdownSource(source)) return false

          const doc = parseWithFootnoteContext(source, view.state.doc, ctx.get(parserCtx))
          const schema = ctx.get(schemaCtx)
          const fragment = DOMSerializer.fromSchema(schema).serializeFragment(doc.content)
          const slice = DOMParser.fromSchema(schema).parseSlice(fragment)

          event.preventDefault()
          view.dispatch(
            view.state.tr.replaceSelection(slice).setMeta('uiEvent', 'paste').scrollIntoView(),
          )
          return true
        },
      },
    })
  })

/** 将剪贴板中的明确 Markdown 结构解析为 WYSIWYG 节点。 */
export function useMarkdownPasteWysiwygExtension(editor: Editor, handlers: DraftPasteHandlers) {
  return editor.use(markdownPastePlugin(handlers))
}
