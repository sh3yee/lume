import { language, t } from '@/app/i18n'
import type { Node } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { countNodeType, diffTopLevelRanges } from '../../wysiwyg/docDiff'
import { goToFootnoteDefinition, goToFootnoteReference } from './commands'
import { getFootnoteDefinitions, normalizeFootnoteLabel } from './references'

interface FootnoteDecorationState {
  footnoteCount: number
  lang: string
  decorations: DecorationSet
}

const footnoteInteractionKey = new PluginKey<FootnoteDecorationState>('lumeFootnoteInteraction')

function countFootnoteNodes(doc: Node, from = 0, to = doc.content.size) {
  return (
    countNodeType(doc, 'footnote_definition', from, to) +
    countNodeType(doc, 'footnote_reference', from, to)
  )
}

function buildFootnoteDecorations(doc: Node, lang: string) {
  const definitions = getFootnoteDefinitions(doc)
  const referenced = new Set<string>()
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.type.name !== 'footnote_reference') return
    if (typeof node.attrs.source === 'string') return
    const label = normalizeFootnoteLabel(String(node.attrs.label))
    referenced.add(label)
    const definition = definitions.get(label)?.node
    const description = definition?.textBetween(0, definition.content.size, '\n', ' ')
    decorations.push(
      Decoration.node(pos, pos + node.nodeSize, {
        title: description || t('脚注尚未填写内容'),
        'aria-label': t('脚注 {0}，Ctrl/Cmd + 单击跳转到定义', node.attrs.label),
      }),
    )
  })
  for (const [label, { node, pos }] of definitions) {
    const empty =
      node.childCount === 1 &&
      node.firstChild?.type.name === 'paragraph' &&
      node.firstChild.content.size === 0
    if (empty) {
      decorations.push(
        Decoration.node(pos, pos + node.nodeSize, { class: 'lume-footnote-empty' }),
      )
    }
    if (empty || !referenced.has(label)) continue
    let end = pos + node.nodeSize - 1
    if (node.lastChild?.type.name === 'paragraph') end -= 1
    decorations.push(
      Decoration.widget(
        end,
        (view) => {
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'lume-footnote-backref'
          button.contentEditable = 'false'
          button.textContent = '↩'
          button.title = t('返回脚注引用')
          button.setAttribute('aria-label', t('返回脚注 {0} 的引用', node.attrs.label))
          button.addEventListener('mousedown', (event) => event.preventDefault())
          button.addEventListener('click', (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (goToFootnoteReference(label)(view.state, view.dispatch)) view.focus()
          })
          return button
        },
        {
          key: `footnote-backref-${label}-${lang}`,
          side: 1,
          stopEvent: () => true,
        },
      ),
    )
  }
  return DecorationSet.create(doc, decorations)
}

export const footnoteInteractionPlugin = $prose(
  () =>
    new Plugin({
      key: footnoteInteractionKey,
      state: {
        init(_, state) {
          const footnoteCount = countFootnoteNodes(state.doc)
          const lang = language.value
          return {
            footnoteCount,
            lang,
            decorations: footnoteCount
              ? buildFootnoteDecorations(state.doc, lang)
              : DecorationSet.empty,
          }
        },
        apply(tr, prev, oldState, newState) {
          const lang = language.value
          if (!tr.docChanged) {
            if (prev.footnoteCount === 0 || prev.lang === lang) return prev
            return {
              footnoteCount: prev.footnoteCount,
              lang,
              decorations: buildFootnoteDecorations(newState.doc, lang),
            }
          }
          const diff = diffTopLevelRanges(oldState.doc, newState.doc)
          if (!diff) return prev
          const removed = countFootnoteNodes(oldState.doc, diff.oldFrom, diff.oldTo)
          const added = countFootnoteNodes(newState.doc, diff.newFrom, diff.newTo)
          const footnoteCount = Math.max(0, prev.footnoteCount - removed + added)
          if (footnoteCount === 0) {
            return prev.footnoteCount === 0 && prev.decorations === DecorationSet.empty
              ? prev
              : { footnoteCount: 0, lang, decorations: DecorationSet.empty }
          }
          // 本次变更未触及脚注定义或引用，且界面语言未变时，仅映射现有位置。
          if (removed === 0 && added === 0 && prev.lang === lang) {
            return {
              footnoteCount,
              lang,
              decorations: prev.decorations.map(tr.mapping, newState.doc),
            }
          }
          return {
            footnoteCount,
            lang,
            decorations: buildFootnoteDecorations(newState.doc, lang),
          }
        },
      },
      props: {
        decorations(state) {
          const pluginState = footnoteInteractionKey.getState(state)
          if (!pluginState || pluginState.footnoteCount === 0) return DecorationSet.empty
          const lang = language.value
          return pluginState.lang === lang
            ? pluginState.decorations
            : buildFootnoteDecorations(state.doc, lang)
        },
        handleClickOn(view, _pos, node, _nodePos, event, direct) {
          if (
            !direct ||
            event.button !== 0 ||
            (!event.ctrlKey && !event.metaKey) ||
            node.type.name !== 'footnote_reference'
          )
            return false
          if (!goToFootnoteDefinition(String(node.attrs.label))(view.state, view.dispatch))
            return false
          event.preventDefault()
          view.focus()
          return true
        },
      },
    }),
)
