import { createApp, shallowRef } from 'vue'
import { EditorView, type Panel } from '@codemirror/view'
import { search } from '@codemirror/search'
import CodeSearchPanel from '../overlays/CodeSearchPanel.vue'

const panels = new WeakMap<EditorView, InstanceType<typeof CodeSearchPanel>>()

export function focusSearch(view: EditorView, replace: boolean) {
  panels.get(view)?.focus(replace)
}

function createPanel(view: EditorView): Panel {
  const dom = document.createElement('div')
  dom.className = 'code-search'
  const state = shallowRef(view.state)
  const app = createApp(CodeSearchPanel, { view, state })
  return {
    dom,
    top: true,
    mount() {
      const panel = app.mount(dom) as InstanceType<typeof CodeSearchPanel>
      panels.set(view, panel)
      panel.focus(false)
    },
    update(update) {
      state.value = update.state
    },
    destroy() {
      panels.delete(view)
      app.unmount()
    },
  }
}

export const codeSearch = search({
  createPanel,
  scrollToMatch: (range) => EditorView.scrollIntoView(range, { y: 'center' }),
})
