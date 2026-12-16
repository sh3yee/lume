import MarkdownIt from 'markdown-it'
import { getCurrentScope, nextTick, onScopeDispose, ref, watch, type Ref } from 'vue'
import { markdownPreferences } from '@/app/preferences/useMarkdownPreference'
import { useDocument } from '@/features/documents/model/useDocument'
import { useEmojiPreviewExtension } from '../extensions/emoji/preview'
import { useFootnotesPreviewExtension } from '../extensions/footnotes/preview'
import { useFrontMatterPreviewExtension } from '../extensions/front-matter/preview'
import { useHtmlPreviewExtension } from '../extensions/html/preview'
import { useInlineFormattingPreviewExtension } from '../extensions/inline-formatting/preview'
import { useTocPreviewExtension } from '../extensions/toc/preview'

export interface DocumentOutlineItem {
  level: number
  text: string
  index: number
  lineIndex: number
  previewId: string | null
}

/** 仅用于大纲解析的轻量公式分词规则，避免打开大纲时拉入完整 KaTeX 渲染器。 */
function useOutlineMathTokenizer(markdown: MarkdownIt) {
  markdown.block.ruler.after('blockquote', 'lume_outline_math_block', (state, start, end, silent) => {
    const startPos = state.bMarks[start] + state.tShift[start]
    const maxPos = state.eMarks[start]
    if (startPos + 2 > maxPos || state.src.slice(startPos, startPos + 2) !== '$$') return false
    const rest = state.src.slice(startPos + 2, maxPos).trim()
    if (rest.endsWith('$$') && rest.length >= 2) {
      if (silent) return true
      state.line = start + 1
      return true
    }
    let nextLine = start + 1
    while (nextLine < end) {
      const lineStart = state.bMarks[nextLine] + state.tShift[nextLine]
      const lineEnd = state.eMarks[nextLine]
      if (state.src.slice(lineStart, lineEnd).trim().endsWith('$$')) {
        if (silent) return true
        state.line = nextLine + 1
        return true
      }
      nextLine += 1
    }
    return false
  })

  markdown.inline.ruler.after('escape', 'lume_outline_math_inline', (state, silent) => {
    if (!markdownPreferences.enabled.inlineMath) return false
    const start = state.pos
    if (state.src.charCodeAt(start) !== 0x24 || state.src.charCodeAt(start + 1) === 0x24) {
      return false
    }
    const prev = start > 0 ? state.src[start - 1] : undefined
    if (prev === '$' || prev === '\\' || (prev !== undefined && /[\p{L}\p{N}]/u.test(prev))) {
      return false
    }
    let match = start + 1
    while ((match = state.src.indexOf('$', match)) !== -1) {
      let backslashes = 0
      while (state.src.charCodeAt(match - 1 - backslashes) === 0x5c) backslashes += 1
      if (backslashes % 2 === 0) break
      match += 1
    }
    if (match === -1 || match === start + 1) return false
    const next = state.src[match + 1]
    if (next === '$' || (next !== undefined && /[\p{L}\p{N}]/u.test(next))) return false
    if (!silent) {
      const token = state.push('math_inline', 'math', 0)
      token.markup = '$'
      token.content = state.src.slice(start + 1, match)
    }
    state.pos = match + 1
    return true
  })
  return markdown
}

let outlineParser: MarkdownIt | undefined
function getOutlineParser() {
  if (!outlineParser) {
    // 仅挂载影响标题提取与 previewId 顺序的轻量规则，不引入 KaTeX/Mermaid/CodeMirror。
    const base = new MarkdownIt({ html: true, linkify: false, typographer: true, breaks: false })
    outlineParser = useOutlineMathTokenizer(
      useFootnotesPreviewExtension(
        useInlineFormattingPreviewExtension(
          useEmojiPreviewExtension(
            useHtmlPreviewExtension(useTocPreviewExtension(useFrontMatterPreviewExtension(base))),
          ),
        ),
      ),
    )
  }
  return outlineParser
}

function parseOutlineItems(content: string): DocumentOutlineItem[] {
  if (!content) return []
  const tokens = getOutlineParser().parse(content, {})
  const items: DocumentOutlineItem[] = []

  tokens.forEach((token, tokenIndex) => {
    if (token.type !== 'heading_open' || !token.map) return
    const inline = tokens[tokenIndex + 1]
    const text =
      inline.children
        ?.map((child) => {
          if (['text', 'code_inline', 'image'].includes(child.type)) return child.content
          return child.type === 'softbreak' ? ' ' : ''
        })
        .join('') ?? inline.content

    items.push({
      level: Number(token.tag.slice(1)),
      text,
      index: items.length,
      lineIndex: token.map[0],
      previewId: token.attrGet('id'),
    })
  })

  return items
}

const { activeDocument, updateCursor } = useDocument()

const normalizeHeadingText = (text: string) => text.replace(/\s+/g, ' ').trim()

const getRenderedHeadingText = (heading: HTMLElement) => {
  const content = heading.cloneNode(true) as HTMLElement
  content.querySelectorAll('.lume-image-resizer').forEach((image) => {
    image.replaceWith(image.querySelector('img')?.alt ?? '')
  })
  content.querySelectorAll('img').forEach((image) => image.replaceWith(image.alt))
  content
    .querySelectorAll('.lume-math, [data-type="footnote_reference"], .lume-html-atom')
    .forEach((element) => element.remove())
  return normalizeHeadingText(content.textContent ?? '')
}

const findWysiwygHeading = (
  root: Element,
  items: readonly DocumentOutlineItem[],
  target: DocumentOutlineItem,
) => {
  const headings = Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
    .filter((heading) => !heading.closest('.lume-html-block, .lume-html-atom'))
    .map((element) => ({
      element,
      level: Number(element.tagName.slice(1)),
      text: getRenderedHeadingText(element),
    }))
  // Preview 将脚注移到文末，所见即所得则保留源码顺序。
  const sourceItems = [...items].sort((first, second) => first.lineIndex - second.lineIndex)
  const matches = (heading: (typeof headings)[number], item: DocumentOutlineItem) =>
    heading.level === item.level && heading.text === normalizeHeadingText(item.text)
  const sameOrder =
    headings.length === sourceItems.length &&
    sourceItems.every((item, index) => matches(headings[index], item))
  if (sameOrder) return headings[sourceItems.indexOf(target)]?.element

  // 编辑器 Markdown 有防抖；大纲尚未同步时，只定位能唯一确认的标题。
  const candidates = headings.filter((heading) => matches(heading, target))
  return candidates.length === 1 ? candidates[0].element : undefined
}

export const useDocumentOutline = (active?: Ref<boolean>) => {
  const enabled = active ?? ref(true)
  const outlineItems = ref<DocumentOutlineItem[]>([])
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingSince = 0
  let lastDocId: string | undefined
  let lastContent: string | undefined
  let lastInlineMath: boolean | undefined
  let lastEmoji: boolean | undefined

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  const refresh = () => {
    clearTimer()
    const doc = activeDocument.value
    const id = doc?.id
    const content = doc?.content ?? ''
    const inlineMath = markdownPreferences.enabled.inlineMath
    const emoji = markdownPreferences.enabled.emoji
    if (
      id === lastDocId &&
      content === lastContent &&
      inlineMath === lastInlineMath &&
      emoji === lastEmoji
    ) {
      return
    }
    lastDocId = id
    lastContent = content
    lastInlineMath = inlineMath
    lastEmoji = emoji
    outlineItems.value = parseOutlineItems(content)
  }

  const scheduleRefresh = () => {
    const now = performance.now()
    if (timer !== null) clearTimeout(timer)
    else pendingSince = now
    const delay = Math.min(200, Math.max(0, 600 - (now - pendingSince)))
    timer = setTimeout(refresh, delay)
  }

  watch(
    [
      enabled,
      () => activeDocument.value?.id,
      () => markdownPreferences.enabled.inlineMath,
      () => markdownPreferences.enabled.emoji,
    ],
    ([isActive]) => {
      if (isActive) refresh()
      else clearTimer()
    },
    { immediate: true },
  )

  watch(
    () => activeDocument.value?.content,
    () => {
      if (enabled.value) scheduleRefresh()
    },
  )

  if (getCurrentScope()) onScopeDispose(clearTimer)

  /** 渲染视图中滚动到标题；源码视图用解析器行号区分重名和 Setext 标题。 */
  const navigateToHeading = async (index: number) => {
    const target = outlineItems.value[index]
    const documentId = activeDocument.value?.id
    if (!target) return false

    await nextTick()
    if (activeDocument.value?.id !== documentId || outlineItems.value[index] !== target) {
      return false
    }

    const wysiwyg = document.querySelector('.lume-wysiwyg-pane__content .ProseMirror')
    const preview = document.querySelector('.lume-preview-pane__content')
    const heading = wysiwyg
      ? findWysiwygHeading(wysiwyg, outlineItems.value, target)
      : target.previewId
        ? preview?.querySelector<HTMLElement>(`#${target.previewId}`)
        : undefined
    if (heading) {
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return true
    }

    if (wysiwyg) return false

    const textarea = document.querySelector<HTMLTextAreaElement>(
      '.lume-source-editor__textarea, .lume-editor-pane__textarea',
    )
    if (!textarea) return false

    const position = textarea.value
      .split('\n')
      .slice(0, target.lineIndex)
      .reduce((total, line) => total + line.length + 1, 0)
    const lineHeight = Number.parseFloat(window.getComputedStyle(textarea).lineHeight) || 28.8
    textarea.focus()
    textarea.setSelectionRange(position, position)
    textarea.scrollTop = Math.max(0, target.lineIndex * lineHeight - textarea.clientHeight / 3)
    updateCursor(target.lineIndex + 1, 1)
    return true
  }

  return { outlineItems, navigateToHeading }
}
