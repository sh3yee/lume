import { t } from '@/app/i18n'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { watch } from 'vue'
import type { GlassCheckboxInstance } from '@/ui/glass/mountGlassCheckbox'
import { type Editor } from '@milkdown/kit/core'
import {
  extendListItemSchemaForTask,
  gfm,
  remarkGFMPlugin,
  wrapInTaskListInputRule,
  strikethroughInputRule,
} from '@milkdown/preset-gfm'
import { bulletListSchema, orderedListSchema } from '@milkdown/kit/preset/commonmark'
import type MarkdownIt from 'markdown-it'
import { InputRule } from '@milkdown/kit/prose/inputrules'
import { splitListItem } from '@milkdown/kit/prose/schema-list'
import { Plugin } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView } from '@milkdown/kit/prose/view'
import { $inputRule, $prose, $useKeymap } from '@milkdown/kit/utils'
import { tableInputPlugin } from './tableInput'
import type { Node } from '@milkdown/kit/prose/model'

// remark expects a boolean; the string 'false' would otherwise turn a tight list into a loose one.
const normalizeListSpread = (node: Node) =>
  node.type.create(
    { ...node.attrs, spread: node.attrs.spread === true || node.attrs.spread === 'true' },
    node.content,
    node.marks,
  )

// Milkdown 列表解析器把 spread 写为字符串，兼容其序列化约定和命令创建的布尔值。
export const preservedBulletListSchema = bulletListSchema.extendSchema((previous) => (ctx) => {
  const schema = previous(ctx)
  return {
    ...schema,
    attrs: { ...schema.attrs, spread: { default: false, validate: 'boolean|string' } },
    toMarkdown: {
      ...schema.toMarkdown,
      runner: (state, node) => schema.toMarkdown.runner(state, normalizeListSpread(node)),
    },
  }
})
export const preservedOrderedListSchema = orderedListSchema.extendSchema((previous) => (ctx) => {
  const schema = previous(ctx)
  return {
    ...schema,
    attrs: { ...schema.attrs, spread: { default: false, validate: 'boolean|string' } },
    toMarkdown: {
      ...schema.toMarkdown,
      runner: (state, node) => schema.toMarkdown.runner(state, normalizeListSpread(node)),
    },
  }
})
export const taskListSchema = extendListItemSchemaForTask.extendSchema((previous) => (ctx) => {
  const schema = previous(ctx)
  return {
    ...schema,
    attrs: { ...schema.attrs, spread: { default: true, validate: 'boolean|string' } },
    toMarkdown: {
      ...schema.toMarkdown,
      runner: (state, node) => schema.toMarkdown.runner(state, normalizeListSpread(node)),
    },
  }
})

const taskListInputRule = $inputRule(
  () =>
    new InputRule(/^\[([ xX])\]\s$/, (state, match, start, end) => {
      const $start = state.doc.resolve(start)
      if (
        $start.depth < 2 ||
        $start.parent.type.name !== 'paragraph' ||
        $start.marks().some((mark) => mark.type.spec.code)
      )
        return null
      const item = $start.node(-1)
      if (item.type.name !== 'list_item' || $start.index(-1) !== 0 || item.attrs.checked != null)
        return null
      return state.tr
        .delete(start, end)
        .setNodeAttribute($start.before(-1), 'checked', match[1].toLowerCase() === 'x')
    }),
)

const taskListKeymap = $useKeymap('lumeTaskList', {
  NextTask: {
    shortcuts: 'Enter',
    priority: 60,
    command: () => (state, dispatch, view) => {
      const { $from, $to } = state.selection
      if (
        $from.depth < 2 ||
        !$from.sameParent($to) ||
        $from.parent.type.name !== 'paragraph' ||
        $from.parent.content.size === 0
      )
        return false
      const item = $from.node(-1)
      if (item.type.name !== 'list_item' || typeof item.attrs.checked !== 'boolean') return false
      return splitListItem(item.type)(
        state,
        dispatch &&
          ((tr) => {
            // 段尾和段中拆分均创建未完成任务，不继承原项的勾选状态。
            tr.setNodeAttribute(tr.selection.$from.before(-1), 'checked', false)
            dispatch(tr)
          }),
        view,
      )
    },
  },
})

let glassCheckboxLoader: Promise<typeof import('@/ui/glass/mountGlassCheckbox')> | null = null

function loadGlassCheckbox() {
  glassCheckboxLoader ??= import('@/ui/glass/mountGlassCheckbox')
  return glassCheckboxLoader
}

function findTaskItemPos(doc: Node, widgetPos: number): number | null {
  const directPos = widgetPos - 2
  const direct = directPos >= 0 ? doc.nodeAt(directPos) : null
  if (direct?.type.name === 'list_item' && typeof direct.attrs.checked === 'boolean') {
    return directPos
  }
  const safePos = Math.max(0, Math.min(widgetPos, doc.content.size))
  const $pos = doc.resolve(safePos)
  for (let depth = $pos.depth; depth >= 1; depth -= 1) {
    const ancestor = $pos.node(depth)
    if (ancestor.type.name === 'list_item' && typeof ancestor.attrs.checked === 'boolean') {
      return $pos.before(depth)
    }
  }
  return null
}

// 同一文本块内的输入不会改变列表结构或勾选状态。跨块编辑、属性变化和
// 重复内容导致的重叠差异区间都走完整同步。
function onlyInlineEdit(before: Node, after: Node) {
  const start = before.content.findDiffStart(after.content)
  if (start === null) return true
  const end = before.content.findDiffEnd(after.content)
  if (!end || end.a < start || end.b < start) return false
  const from = before.resolve(start)
  const next = after.resolve(start)
  return (
    from.parent.isTextblock &&
    next.parent.isTextblock &&
    from.sameParent(before.resolve(end.a)) &&
    next.sameParent(after.resolve(end.b))
  )
}

interface TaskCheckboxWidgetHandle {
  syncFromView: () => void
  renderCurrentMode: () => void
  setNearViewport: (visible: boolean) => void
  destroy: () => void
}

const taskCheckboxes = $prose(() => {
  const activeWidgets = new Set<TaskCheckboxWidgetHandle>()
  const widgetByDom = new WeakMap<HTMLElement, TaskCheckboxWidgetHandle>()

  // 只缓存当前文档。光标移动不改变 ProseMirror 的不可变文档节点。
  let cachedDoc: Node | undefined
  let cachedDecorations = DecorationSet.empty
  let observer: IntersectionObserver | undefined
  function observeTask(host: HTMLElement) {
    if (typeof IntersectionObserver === 'undefined') return
    observer ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          widgetByDom.get(entry.target as HTMLElement)?.setNearViewport(entry.isIntersecting)
        }
      },
      { rootMargin: '240px 0px' },
    )
    observer.observe(host)
  }

  // 每个任务的首段只有一个复选框。位置由 getPos 动态提供，勾选状态由
  // syncFromView 同步，前文增删字符时可以复用原来的 DOM、焦点和玻璃画布。
  const widgetSpec = {
    key: 'lume-task-checkbox',
    side: -1,
    stopEvent: () => true,
    destroy(dom: globalThis.Node) {
      if (dom instanceof HTMLElement) widgetByDom.get(dom)?.destroy()
    },
  }

  // 只保留两种初始状态，避免渲染闭包长期持有旧文档的列表节点。
  function taskTemplate(initialChecked: boolean) {
    return {
      attrs: { class: 'lume-task-item', 'data-task-checked': String(initialChecked) },
      render(view: EditorView, getPos: () => number | undefined) {
        const host = document.createElement('span')
        host.className = 'lume-task-checkbox'
        host.contentEditable = 'false'
        host.addEventListener('mousedown', (event) => event.preventDefault())

        let checked = initialChecked
        let disabled = !view.editable
        let destroyed = false
        let nearViewport = typeof IntersectionObserver === 'undefined'
        let glassMountSeq = 0
        let glassInstance: GlassCheckboxInstance | null = null
        let nativeInput: HTMLInputElement | null = null

        const applyToggle = (nextChecked: boolean) => {
          const widgetPos = getPos()
          if (typeof widgetPos !== 'number') return
          const itemPos = findTaskItemPos(view.state.doc, widgetPos)
          if (itemPos === null) return
          const item = view.state.doc.nodeAt(itemPos)
          if (item?.type.name !== 'list_item' || typeof item.attrs.checked !== 'boolean') {
            return
          }
          if (!view.editable) {
            checked = item.attrs.checked
            disabled = true
            renderCurrentMode()
            return
          }
          if (item.attrs.checked === nextChecked) return
          view.dispatch(view.state.tr.setNodeAttribute(itemPos, 'checked', nextChecked))
        }

        const mountNative = () => {
          glassMountSeq += 1
          if (glassInstance) {
            glassInstance.unmount()
            glassInstance = null
          }
          if (!nativeInput) {
            host.replaceChildren()
            const input = document.createElement('input')
            input.type = 'checkbox'
            input.className = 'lume-task-checkbox__native'
            input.setAttribute('aria-label', t('切换任务完成状态'))
            input.addEventListener('change', () => applyToggle(input.checked))
            host.appendChild(input)
            nativeInput = input
          }
          nativeInput.checked = checked
          nativeInput.disabled = disabled
        }

        const mountGlass = () => {
          const options = {
            checked,
            disabled,
            ariaLabel: t('切换任务完成状态'),
            onChange: applyToggle,
          }
          if (glassInstance) {
            glassInstance.update(options)
            return
          }
          // 异步加载 React 模块前先渲染原生样式占位，避免出现空白闪烁。
          if (!nativeInput) mountNative()
          const seq = ++glassMountSeq
          void loadGlassCheckbox().then(({ mountGlassCheckbox }) => {
            if (destroyed || seq !== glassMountSeq || !glassEnabled.value || !nearViewport) return
            if (nativeInput === host.ownerDocument.activeElement) return
            nativeInput = null
            host.replaceChildren()
            glassInstance = mountGlassCheckbox(host, {
              checked,
              disabled,
              ariaLabel: t('切换任务完成状态'),
              onChange: applyToggle,
            })
          })
        }

        const renderCurrentMode = () => {
          if (destroyed) return
          if (
            glassEnabled.value &&
            (nearViewport || (glassInstance && host.contains(host.ownerDocument.activeElement)))
          )
            mountGlass()
          else mountNative()
        }

        // 离屏任务保留原生输入框用于键盘导航，焦点离开后再替换控件。
        const onFocusOut = () => queueMicrotask(renderCurrentMode)
        host.addEventListener('focusout', onFocusOut)
        renderCurrentMode()

        const handle: TaskCheckboxWidgetHandle = {
          renderCurrentMode,
          setNearViewport(visible) {
            if (nearViewport === visible) return
            nearViewport = visible
            if (glassEnabled.value) renderCurrentMode()
          },
          syncFromView() {
            if (destroyed) return
            const widgetPos = getPos()
            if (typeof widgetPos !== 'number') return
            const itemPos = findTaskItemPos(view.state.doc, widgetPos)
            if (itemPos === null) return
            const item = view.state.doc.nodeAt(itemPos)
            if (item?.type.name !== 'list_item' || typeof item.attrs.checked !== 'boolean') {
              return
            }
            const nextChecked = item.attrs.checked
            const nextDisabled = !view.editable
            if (nextChecked === checked && nextDisabled === disabled) return
            checked = nextChecked
            disabled = nextDisabled
            renderCurrentMode()
          },
          destroy() {
            if (destroyed) return
            destroyed = true
            glassMountSeq += 1
            observer?.unobserve(host)
            widgetByDom.delete(host)
            host.removeEventListener('focusout', onFocusOut)
            glassInstance?.unmount()
            glassInstance = null
            nativeInput = null
            activeWidgets.delete(handle)
          },
        }

        activeWidgets.add(handle)
        widgetByDom.set(host, handle)
        observeTask(host)
        return host
      },
    }
  }
  const checkedTask = taskTemplate(true)
  const uncheckedTask = taskTemplate(false)

  return new Plugin({
    view(editor) {
      let editable = editor.editable
      const stopStyleWatch = watch(glassEnabled, () => {
        for (const handle of activeWidgets) handle.renderCurrentMode()
      })
      return {
        update(view, previous) {
          if (editable === view.editable) {
            if (!activeWidgets.size || previous.doc === view.state.doc) return
            if (onlyInlineEdit(previous.doc, view.state.doc)) return
          }
          editable = view.editable
          for (const handle of activeWidgets) handle.syncFromView()
        },
        destroy() {
          stopStyleWatch()
          observer?.disconnect()
          observer = undefined
          cachedDoc = undefined
          cachedDecorations = DecorationSet.empty
          for (const handle of Array.from(activeWidgets)) handle.destroy()
        },
      }
    },
    props: {
      decorations(state) {
        if (cachedDoc === state.doc) return cachedDecorations
        const decorations: Decoration[] = []
        state.doc.descendants((node, pos) => {
          if (node.type.name !== 'list_item' || typeof node.attrs.checked !== 'boolean') return
          const task = node.attrs.checked ? checkedTask : uncheckedTask
          decorations.push(
            Decoration.node(pos, pos + node.nodeSize, task.attrs),
            Decoration.widget(pos + 2, task.render, widgetSpec),
          )
        })
        cachedDecorations = DecorationSet.create(state.doc, decorations)
        cachedDoc = state.doc
        return cachedDecorations
      },
    },
  })
})

/** 注册表格、任务列表和删除线等 GFM 编辑能力。 */
export function useGfmWysiwygExtension(editor: Editor) {
  return editor
    .config((ctx) => ctx.set(remarkGFMPlugin.options.key, { singleTilde: false }))
    .use(
      gfm
        .filter((plugin) => plugin !== strikethroughInputRule)
        .map((plugin) => (plugin === wrapInTaskListInputRule ? taskListInputRule : plugin)),
    )
    .use(preservedBulletListSchema)
    .use(preservedOrderedListSchema)
    .use(taskListSchema)
    .use(taskListKeymap)
    .use(taskCheckboxes)
    .use(tableInputPlugin)
}

/** 显式启用 markdown-it 内置的 GFM 兼容预览规则。 */
export function useGfmPreviewExtension(markdown: MarkdownIt) {
  markdown.renderer.rules.lume_task_checkbox = (tokens, index) => tokens[index].content
  markdown.core.ruler.after('inline', 'lume-task-lists', (state) => {
    const tokens = state.tokens
    for (let index = 2; index < tokens.length; index += 1) {
      const token = tokens[index]
      const item = tokens[index - 2]
      if (
        token.type !== 'inline' ||
        tokens[index - 1].type !== 'paragraph_open' ||
        item.type !== 'list_item_open'
      )
        continue
      const first = token.children?.[0]
      if (first?.type !== 'text') continue
      const match = first.content.match(/^\[([ xX])\](?:\s+|$)/)
      if (!match) continue
      first.content = first.content.slice(match[0].length)
      const checkbox = new state.Token('lume_task_checkbox', '', 0)
      checkbox.content = `<span class="lume-task-checkbox"><input class="lume-task-checkbox__native" type="checkbox" disabled${match[1].toLowerCase() === 'x' ? ' checked' : ''} aria-label="${t('任务完成状态')}"></span> `
      token.children!.unshift(checkbox)
      item.attrJoin('class', 'lume-task-item')
    }
  })
  return markdown.enable(['table', 'strikethrough'])
}
