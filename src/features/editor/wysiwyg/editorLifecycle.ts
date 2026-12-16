import type { DraftPasteHandlers } from '../source/plainDraft'
import type { ImageInputAttributes } from './imageInput'
import type { ImageClipboardOptions } from '@/features/images/editor/imageClipboard'
import { Editor, defaultValueCtx, editorViewCtx, rootCtx, serializerCtx } from '@milkdown/kit/core'
import { history } from '@milkdown/kit/plugin/history'
import { listener, listenerCtx } from '@milkdown/kit/plugin/listener'
import type { NodeSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { replaceAll } from '@milkdown/kit/utils'
import { useWysiwygMarkdownExtensions } from '../extensions'
import { selectionCursorPosition } from './cursorPosition'
import { createEditorInteractionPlugin } from './editorInteraction'
import type { EditorContext } from './selectionContext'
import type { Node } from '@milkdown/kit/prose/model'

export const getPendingEditorMarkdown = (editor: Editor | null, synchronizedDoc: Node | null) => {
  if (!editor || !synchronizedDoc) return null
  return editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    if (view.state.doc.eq(synchronizedDoc)) return null
    const serialize = ctx.get(serializerCtx)
    const markdown = serialize(view.state.doc)
    // 链接源码的展开与收起会改变编辑态节点，但不应让未编辑的文件重新格式化。
    return markdown === serialize(synchronizedDoc) ? null : markdown
  })
}

export async function createWysiwygEditor(
  options: ImageClipboardOptions & {
    draftPaste: DraftPasteHandlers
    initialMarkdown: string
    root: HTMLElement
    importImageFile: (file: File) => Promise<string | null>
    selectImages?: () => Promise<ImageInputAttributes[]>
    isDocumentActive: () => boolean
    onImageSelect: (view: EditorView, selection: NodeSelection) => void
    onMarkdownChange: (markdown: string, view: EditorView | null) => void
    onSelectionChange: (view: EditorView | null, line: number, column: number) => void
    resolveImageSource: (src: string) => string | Promise<string>
    resolveHtmlSource?: (src: string) => string | Promise<string>
    onViewUpdate?: (view: EditorView) => void
    onAction?: (id: string, target: EditorContext) => void
  },
) {
  return useWysiwygMarkdownExtensions(
    Editor.make().config((ctx) => {
      ctx.set(rootCtx, options.root)
      ctx.set(defaultValueCtx, options.initialMarkdown)

      // Milkdown 在同一次防抖回调中先通知 updated，再给出该节点的 Markdown。
      let pendingDoc: Node | null = null
      ctx
        .get(listenerCtx)
        .updated((_, doc) => {
          pendingDoc = doc
        })
        .markdownUpdated((listenerContext, markdown, previousMarkdown) => {
          const doc = pendingDoc
          pendingDoc = null
          // 节点属性调整但 Markdown 未变化时，不把原始文件格式化为一次编辑。
          if (markdown === previousMarkdown) return
          let view: EditorView | null = null
          try {
            view = listenerContext.get(editorViewCtx)
          } catch {
            // editorViewCtx may not be available during initial listener hydration.
          }
          // 外部同步后仍可能收到旧事务的防抖回调，不能用旧内容覆盖新文档。
          // 编辑态节点的变化可能不影响输出，例如刚展开的链接源码。
          // 仅在节点不匹配时校验 Markdown，保留这种情况下的有效写回。
          if (view && (!doc || !view.state.doc.eq(doc))) {
            if (listenerContext.get(serializerCtx)(view.state.doc) !== markdown) return
          }
          options.onMarkdownChange(markdown, view)
        })
        .selectionUpdated((listenerContext, selection) => {
          const { line, column } = selectionCursorPosition(selection.$from)
          let view: EditorView | null = null
          try {
            view = listenerContext.get(editorViewCtx)
          } catch {
            view = null
          }
          options.onSelectionChange(view, line, column)
        })
    }),
    options,
  )
    .use(history)
    .use(listener)
    .use(createEditorInteractionPlugin(options))
    .create()
}

export function replaceEditorMarkdown(editor: Editor, markdown: string) {
  // 外部内容同步重建基准，不触发编辑回调或写入用户撤销历史。
  editor.action(replaceAll(markdown, true))
}

export async function destroyWysiwygEditor(editor: Editor | null) {
  await editor?.destroy()
}
