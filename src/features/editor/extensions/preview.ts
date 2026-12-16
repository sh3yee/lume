import MarkdownIt from 'markdown-it'
import { markdownPreferences } from '@/app/preferences/useMarkdownPreference'
import { useCodeBlockPreviewExtension } from './code-block'
import { useFootnotesPreviewExtension } from './footnotes/preview'
import { useGfmPreviewExtension } from './gfm'
import { useMathPreviewExtension } from './math/preview'
import { useMermaidPreviewExtension } from './mermaid'
import { useFrontMatterPreviewExtension } from './front-matter/preview'
import { useTocPreviewExtension } from './toc/preview'
import { useCalloutsPreviewExtension } from './callouts'
import { useHtmlPreviewExtension } from './html'
import { useEmojiPreviewExtension } from './emoji'
import { useInlineFormattingPreviewExtension } from './inline-formatting'

/** 创建 Preview 共用的基础 Markdown 渲染器。 */
function createBasePreviewExtension() {
  const markdown = new MarkdownIt({ html: true, linkify: true, typographer: true, breaks: false })
  markdown.core.ruler.before('inline', 'lume-auto-links', (state) => {
    state.md.options.linkify = markdownPreferences.enabled.autoLink
  })
  return markdown
}

/** 按稳定顺序创建并配置 Preview Markdown 扩展。 */
export function createMarkdownPreview() {
  const documentMarkdown = useTocPreviewExtension(
    useFrontMatterPreviewExtension(useGfmPreviewExtension(createBasePreviewExtension())),
  )
  const markdown = useInlineFormattingPreviewExtension(
    useEmojiPreviewExtension(
      useHtmlPreviewExtension(useCalloutsPreviewExtension(documentMarkdown)),
    ),
  )
  const footnotesMarkdown = useFootnotesPreviewExtension(markdown)
  const mathMarkdown = useMathPreviewExtension(footnotesMarkdown)
  return useCodeBlockPreviewExtension(useMermaidPreviewExtension(mathMarkdown))
}
