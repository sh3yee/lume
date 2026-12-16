import type { DraftPasteHandlers } from '../source/plainDraft'
import type { ImageInputAttributes } from '../wysiwyg/imageInput'
import type { ImageClipboardOptions } from '@/features/images/editor/imageClipboard'
import { type Editor } from '@milkdown/kit/core'
import type { NodeSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { useBaseWysiwygExtension } from './base'
import { useCodeBlockWysiwygExtension } from './code-block'
import { useFootnotesWysiwygExtension } from './footnotes'
import { useGfmWysiwygExtension } from './gfm'
import { useImagesWysiwygExtension } from './images'
import { useMarkdownPasteWysiwygExtension } from './markdown-paste'
import { useMathWysiwygExtension } from './math'
import { useMermaidWysiwygExtension } from './mermaid'
import { useSearchWysiwygExtension } from './search'
import { useFrontMatterWysiwygExtension } from './front-matter'
import { useTocWysiwygExtension } from './toc'
import { useCalloutsWysiwygExtension } from './callouts'
import { useHtmlWysiwygExtension } from './html'
import { useEmojiWysiwygExtension } from './emoji'
import { useInlineFormattingWysiwygExtension } from './inline-formatting'
import { captureSelectionContext, type EditorContext } from '../wysiwyg/selectionContext'

export { useSourceEmojiCompletion } from './emoji/useSourceEmojiCompletion'

/** 按稳定顺序注册 WYSIWYG Markdown 扩展。 */
export function useWysiwygMarkdownExtensions(
  editor: Editor,
  options: ImageClipboardOptions & {
    draftPaste: DraftPasteHandlers
    importImageFile: (file: File) => Promise<string | null>
    selectImages?: () => Promise<ImageInputAttributes[]>
    isDocumentActive: () => boolean
    onImageSelect: (view: EditorView, selection: NodeSelection) => void
    resolveImageSource: (src: string) => string | Promise<string>
    resolveHtmlSource?: (src: string) => string | Promise<string>
    onViewUpdate?: (view: EditorView) => void
    onAction?: (id: string, target: EditorContext) => void
  },
) {
  const documentEditor = useTocWysiwygExtension(
    useFrontMatterWysiwygExtension(useGfmWysiwygExtension(useBaseWysiwygExtension(editor))),
  )
  const baseEditor = useInlineFormattingWysiwygExtension(
    useEmojiWysiwygExtension(useCalloutsWysiwygExtension(documentEditor)),
  )
  const imageEditor = useImagesWysiwygExtension(baseEditor, {
    importFile: options.importImageFile,
    importImageSource: options.importImageSource,
    getImageClipboardOrigin: options.getImageClipboardOrigin,
    selectImages: options.selectImages,
    isActive: options.isDocumentActive,
    onSelect: options.onImageSelect,
    resolveSource: options.resolveImageSource,
  })
  const mathEditor = useMathWysiwygExtension(
    useHtmlWysiwygExtension(
      imageEditor,
      options.resolveHtmlSource ?? options.resolveImageSource,
      (view, href) => {
        const target = captureSelectionContext(view)
        target.link = {
          from: target.selection.from,
          to: target.selection.to,
          mark: view.state.schema.marks.link.create({ href }),
        }
        options.onAction?.('openLink', target)
      },
    ),
  )
  const mermaidEditor = useMermaidWysiwygExtension(mathEditor)
  const footnotesEditor = useFootnotesWysiwygExtension(mermaidEditor)
  const codeBlockEditor = useCodeBlockWysiwygExtension(footnotesEditor, options.onViewUpdate)
  return useMarkdownPasteWysiwygExtension(
    useSearchWysiwygExtension(codeBlockEditor),
    options.draftPaste,
  )
}
