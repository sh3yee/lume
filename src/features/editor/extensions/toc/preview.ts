import { t } from '@/app/i18n'
import type MarkdownIt from 'markdown-it'

export function useTocPreviewExtension(markdown: MarkdownIt) {
  markdown.core.ruler.after('inline', 'toc', (state) => {
    const headings: { text: string; level: number; id: string }[] = []
    state.tokens.forEach((token, i) => {
      if (token.type !== 'heading_open') return
      const inline = state.tokens[i + 1]
      const text =
        inline.children
          ?.map((child) =>
            ['text', 'code_inline', 'image'].includes(child.type)
              ? child.content
              : child.type === 'softbreak'
                ? ' '
                : '',
          )
          .join('') ?? inline.content
      const id = `lume-heading-${headings.length + 1}`
      token.attrSet('id', id)
      headings.push({ text, level: Number(token.tag.slice(1)), id })
    })
    state.tokens.forEach((token, i) => {
      if (token.type !== 'paragraph_open' || !/^\[toc\]$/i.test(state.tokens[i + 1]?.content ?? ''))
        return
      token.hidden = true
      state.tokens[i + 2].hidden = true
      const inline = state.tokens[i + 1]
      inline.type = 'toc'
      inline.meta = headings
    })
  })
  markdown.renderer.rules.toc = (tokens, i) => {
    const headings = tokens[i].meta as { text: string; level: number; id: string }[]
    return `<nav class="lume-toc" data-toc="" aria-label="${t('目录')}">${headings.map((h) => `<a class="lume-toc-entry md-toc-h${h.level}" style="padding-inline-start:${(h.level - 1) * 1.25}em" href="#${h.id}">${markdown.utils.escapeHtml(h.text || t('无标题'))}</a>`).join('') || t('目录 · 添加标题后自动生成')}</nav>\n`
  }
  return markdown
}
