import markdownItFootnote from 'markdown-it-footnote'
import type MarkdownIt from 'markdown-it'

/** 注册脚注引用、定义列表和返回链接的 Preview 渲染。 */
export function useFootnotesPreviewExtension(markdown: MarkdownIt) {
  return markdown.use(markdownItFootnote)
}
