import type MarkdownIt from 'markdown-it'

export function useFrontMatterPreviewExtension(markdown: MarkdownIt) {
  markdown.block.ruler.before('hr', 'front_matter', (state, start, end, silent) => {
    if (start !== 0 || state.parentType !== 'root') return false
    const line = (n: number) => state.src.slice(state.bMarks[n], state.eMarks[n])
    if (!/^\uFEFF?---[ \t]*$/.test(line(0))) return false
    let close = 1
    while (close < end && !/^---[ \t]*$/.test(line(close))) close++
    if (close === end) return false
    if (silent) return true
    const token = state.push('front_matter', '', 0)
    token.content = state.getLines(1, close, 0, false).replace(/\n$/, '')
    token.map = [0, close + 1]
    token.block = true
    state.line = close + 1
    return true
  })
  markdown.renderer.rules.front_matter = (tokens, index) =>
    `<pre class="lume-front-matter" data-front-matter=""><code>${markdown.utils.escapeHtml(tokens[index].content)}</code></pre>\n`
  return markdown
}
