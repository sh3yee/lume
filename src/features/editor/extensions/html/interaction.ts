import { parserCtx, serializerCtx } from '@milkdown/kit/core'
import type { Node } from '@milkdown/kit/prose/model'
import { NodeSelection, Plugin, TextSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { isHistoryTransaction } from '@milkdown/kit/prose/history'
import { countNodeType, diffTopLevelRanges } from '../../wysiwyg/docDiff'
import { parseHtmlTag } from './remark'
import { prepareHtmlParagraphBreak } from './paragraphBreak'
import {
  collapseHtmlSource,
  expandHtmlSource,
  htmlEditingKey,
  type HtmlSourceEntry,
} from './sourceEditing'

interface HtmlSourceCache {
  sourceCount: number
  decorations: DecorationSet
}

const htmlSourceCache = new WeakMap<Node, HtmlSourceCache>()

function collectHtmlSourceDecorations(doc: Node, from: number, to: number) {
  const decorations: Decoration[] = []
  let sourceCount = 0
  if (from >= to) return { sourceCount, decorations }
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== 'html_source') return
    sourceCount += 1
    for (const match of node.textContent.matchAll(/<!--[^]*?-->|<\/?[a-z][^<>]*>/gi)) {
      const start = pos + 1 + match.index
      decorations.push(
        Decoration.inline(start, start + match[0].length, { class: 'lume-html-syntax' }),
      )
    }
    return false
  })
  return { sourceCount, decorations }
}

function getHtmlSourceCache(doc: Node): HtmlSourceCache {
  const cached = htmlSourceCache.get(doc)
  if (cached) return cached
  const { sourceCount, decorations } = collectHtmlSourceDecorations(doc, 0, doc.content.size)
  const entry: HtmlSourceCache = {
    sourceCount,
    decorations: decorations.length ? DecorationSet.create(doc, decorations) : DecorationSet.empty,
  }
  htmlSourceCache.set(doc, entry)
  return entry
}

export const openHtmlSource = (
  view: EditorView,
  pos: number,
  node: Node,
  serialize: (doc: Node) => string,
  cursor?: number,
) => {
  if (!view.editable) return
  view.dispatch(expandHtmlSource(view.state.tr, pos, node, serialize, cursor).scrollIntoView())
  view.focus()
}

export const htmlInteraction = $prose((ctx) => {
  let editorView: EditorView | null = null
  const parseSource = (source: string) => {
    try {
      const prefix = 'lume '
      const parsed = ctx.get(parserCtx)(prefix + source)
      const paragraph = parsed.firstChild
      if (parsed.childCount !== 1 || paragraph?.type.name !== 'paragraph') return null
      let complete = !source.trimStart().startsWith('<')
      let unfinished = false
      paragraph.descendants((node) => {
        if (node.type.name === 'html_inline') complete = true
        if (node.type.name !== 'html') return
        const raw = String(node.attrs.value)
        const tag = parseHtmlTag(raw)
        if (tag && (tag.closing || !tag.void)) unfinished = true
        else complete = true
      })
      return complete && !unfinished ? paragraph.content.cut(prefix.length) : null
    } catch {
      // 未补全的 HTML 继续保留源码，不能在收起时丢失或转义用户输入。
      return null
    }
  }
  const closeSource = (view: EditorView, pos: number, node: Node, preserveCursor = false) => {
    if (!parseSource(node.textContent)) return false
    // 收起由追加事务完成，并入最近一次输入；不能让一次撤销只切换显示状态。
    const tr = view.state.tr.setSelection(
      preserveCursor
        ? view.state.selection
        : TextSelection.near(view.state.doc.resolve(pos + node.nodeSize)),
    )
    view.dispatch(tr.setMeta(htmlEditingKey, { close: pos }).scrollIntoView())
    return true
  }
  return new Plugin<HtmlSourceEntry | null>({
    key: htmlEditingKey,
    state: {
      init(_, state) {
        getHtmlSourceCache(state.doc)
        return null
      },
      apply(tr, entry, previous, state) {
        if (tr.docChanged) {
          const prevCache = htmlSourceCache.get(previous.doc)
          const diff = prevCache ? diffTopLevelRanges(previous.doc, state.doc) : null
          if (prevCache && diff) {
            const removed = countNodeType(previous.doc, 'html_source', diff.oldFrom, diff.oldTo)
            const { sourceCount: added, decorations: fresh } = collectHtmlSourceDecorations(
              state.doc,
              diff.newFrom,
              diff.newTo,
            )
            const sourceCount = Math.max(0, prevCache.sourceCount - removed + added)
            if (sourceCount === 0) {
              htmlSourceCache.set(
                state.doc,
                prevCache.sourceCount === 0 && prevCache.decorations === DecorationSet.empty
                  ? prevCache
                  : { sourceCount: 0, decorations: DecorationSet.empty },
              )
            } else {
              let decorations = prevCache.decorations.map(tr.mapping, state.doc)
              const stale = decorations.find(diff.newFrom, diff.newTo)
              if (stale.length) decorations = decorations.remove(stale)
              if (fresh.length) decorations = decorations.add(state.doc, fresh)
              htmlSourceCache.set(state.doc, { sourceCount, decorations })
            }
          } else if (prevCache) {
            htmlSourceCache.set(state.doc, prevCache)
          }
        }
        const selection = tr.selection
        if (
          !(selection instanceof NodeSelection) ||
          !['html', 'html_block'].includes(selection.node.type.name)
        )
          return null
        // 从正文后方退格进入源码时保留方向，显式点击入口仍从开头编辑。
        return {
          pos: selection.from,
          atEnd:
            tr.getMeta(htmlEditingKey)?.sourceCursor !== 'start' &&
            !isHistoryTransaction(tr) &&
            ((previous.selection instanceof TextSelection &&
              previous.selection.empty &&
              tr.mapping.map(previous.selection.from) >= selection.to) ||
              (entry?.atEnd === true && tr.mapping.map(entry.pos) === selection.from)),
        }
      },
    },
    view(view) {
      editorView = view
      return {
        destroy: () => {
          editorView = null
        },
      }
    },
    props: {
      handleTextInput(view, from, to, text) {
        const { $from, empty } = view.state.selection
        if (
          !view.editable ||
          view.composing ||
          !text ||
          !empty ||
          from !== to ||
          from !== $from.pos ||
          $from.parent.type.name !== 'html_source' ||
          $from.parentOffset !== $from.parent.content.size ||
          !parseSource($from.parent.textContent)
        )
          return false
        const pos = $from.after()
        const tr = view.state.tr.insertText(text, pos, pos)
        view.dispatch(
          tr.setSelection(TextSelection.create(tr.doc, pos + text.length)).setStoredMarks([]),
        )
        return true
      },
      decorations(state) {
        return getHtmlSourceCache(state.doc).decorations
      },
      handleDOMEvents: {
        keydown(view, event) {
          if (
            view.editable &&
            !view.composing &&
            !event.isComposing &&
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
          ) {
            const { $from } = view.state.selection
            if ($from.parent.type.name === 'html_source') {
              if (!closeSource(view, $from.before(), $from.parent, true)) {
                event.preventDefault()
                return true
              }
            }
            prepareHtmlParagraphBreak(view.state, view.dispatch)
          }
          // 继续执行已有换段规则，保留列表续项、表格退出等容器行为。
          return false
        },
        mousedown(view, event) {
          if (!view.editable || event.button !== 0 || (!event.ctrlKey && !event.metaKey))
            return false
          const target =
            event.target instanceof Element ? event.target.closest('[data-html-inline]') : null
          if (!target || !view.dom.contains(target)) return false
          if (event.target instanceof Element && event.target.closest('a[href]')) return false
          event.preventDefault()
          const position = view.posAtDOM(target, 0)
          const $pos = view.state.doc.resolve(position)
          const atPosition = view.state.doc.nodeAt(position)
          if (atPosition?.type.name === 'html_inline') {
            openHtmlSource(view, position, atPosition, ctx.get(serializerCtx))
            return true
          }
          for (let depth = $pos.depth; depth > 0; depth--) {
            const node = $pos.node(depth)
            if (node.type.name !== 'html_inline') continue
            openHtmlSource(view, $pos.before(depth), node, ctx.get(serializerCtx))
            break
          }
          return true
        },
        blur(view) {
          if (!view.editable || getHtmlSourceCache(view.state.doc).sourceCount === 0) return false
          const sources: { pos: number; node: Node }[] = []
          view.state.doc.descendants((node, pos) => {
            if (node.type.name === 'html_source') sources.push({ node, pos })
          })
          for (const source of sources.reverse()) closeSource(view, source.pos, source.node)
          return false
        },
      },
      handleClickOn(view, pos, node, nodePos, event) {
        if (
          !view.editable ||
          view.composing ||
          event.button !== 0 ||
          event.shiftKey ||
          event.ctrlKey ||
          event.metaKey ||
          node.type.name !== 'html_inline'
        )
          return false
        openHtmlSource(view, nodePos, node, ctx.get(serializerCtx), pos)
        return true
      },
      handleKeyDown(view, event) {
        if (!view.editable || view.composing || event.isComposing) return false
        const { $from } = view.state.selection
        if ($from.parent.type.name !== 'html_source') return false
        if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
          closeSource(view, $from.before(), $from.parent)
          return true
        }
        if (
          !event.shiftKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          ((event.key === 'ArrowLeft' && $from.parentOffset === 0) ||
            (event.key === 'ArrowRight' && $from.parentOffset === $from.parent.content.size))
        ) {
          const pos = event.key === 'ArrowLeft' ? $from.before() : $from.after()
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)))
          return true
        }
        return false
      },
    },
    appendTransaction(transactions, _old, state) {
      if (editorView?.composing || !transactions.some((tr) => tr.selectionSet)) return null
      const tr = state.tr
      const sources: { pos: number; node: Node }[] = []
      if (getHtmlSourceCache(state.doc).sourceCount > 0) {
        state.doc.descendants((node, pos) => {
          if (
            node.type.name === 'html_source' &&
            (!(state.selection.from > pos && state.selection.to < pos + node.nodeSize) ||
              transactions.some((transaction) => transaction.getMeta(htmlEditingKey)?.close === pos))
          )
            sources.push({ node, pos })
        })
      }
      let edited = false
      for (const { node, pos } of sources.reverse()) {
        const content = parseSource(node.textContent)
        if (content) {
          collapseHtmlSource(tr, pos, node, content)
          if (node.textContent !== node.attrs.original) edited = true
        }
      }
      if (
        editorView?.editable !== false &&
        editorView?.hasFocus() &&
        tr.selection.empty &&
        !transactions.some(
          (transaction) =>
            transaction.docChanged ||
            transaction.getMeta(htmlEditingKey) ||
            isHistoryTransaction(transaction),
        )
      ) {
        const { $from } = tr.selection
        for (let depth = 1; depth <= $from.depth; depth++) {
          const node = $from.node(depth)
          if (node.type.name !== 'html_inline') continue
          expandHtmlSource(tr, $from.before(depth), node, ctx.get(serializerCtx), $from.pos)
          break
        }
      }
      if (!tr.docChanged) return null
      tr.setMeta(htmlEditingKey, true).setMeta('addToHistory', edited)
      return tr
    },
  })
})
