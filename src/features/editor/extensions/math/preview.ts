import markdownItKatex from '@vscode/markdown-it-katex'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type MarkdownIt from 'markdown-it'
import { markdownPreferences } from '@/app/preferences/useMarkdownPreference'

/** 注册与 WYSIWYG 相同分隔符规则的 KaTeX Preview 渲染。 */
export function useMathPreviewExtension(markdown: MarkdownIt) {
  markdown.use(markdownItKatex, {
    katex,
    throwOnError: false,
  })
  const renderInlineMath = markdown.renderer.rules.math_inline!
  markdown.renderer.rules.math_inline = (tokens, index, options, env, renderer) =>
    markdownPreferences.enabled.inlineMath
      ? renderInlineMath(tokens, index, options, env, renderer)
      : markdown.utils.escapeHtml(`$${tokens[index].content}$`)
  return markdown
}
