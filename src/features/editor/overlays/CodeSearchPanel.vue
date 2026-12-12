<script setup lang="ts">
import { computed, ref, watch, type ShallowRef } from 'vue'
import type { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  replaceAll,
  replaceNext,
  setSearchQuery,
} from '@codemirror/search'
import FindReplaceWidget from './FindReplaceWidget.vue'

const props = defineProps<{ view: EditorView; state: ShallowRef<EditorState> }>()
const widget = ref<InstanceType<typeof FindReplaceWidget>>()
const query = computed(() => getSearchQuery(props.state.value))
const doc = computed(() => props.state.value.doc)
const countLimit = 10000

const matches = computed(() => {
  const items: { from: number; to: number }[] = []
  if (query.value.valid) {
    const cursor = query.value.getCursor(doc.value)
    while (items.length <= countLimit) {
      const result = cursor.next()
      if (result.done) break
      items.push({ from: result.value.from, to: result.value.to })
    }
  }
  return items
})
const activeIndex = computed(() => {
  const { from, to } = props.state.value.selection.main
  return matches.value.findIndex((item) => item.from === from && item.to === to)
})

function setQuery(change: Partial<SearchQuery>, select = true) {
  const { view } = props
  const next = new SearchQuery({ ...query.value, ...change })
  view.dispatch({ effects: setSearchQuery.of(next) })
  if (!select || !matches.value.length) return
  const start = view.state.selection.main.from
  const nextMatch = next.getCursor(view.state, start).next()
  const match = nextMatch.done ? matches.value[0] : nextMatch.value
  view.dispatch({
    selection: { anchor: match.from, head: match.to },
    effects: EditorView.scrollIntoView(match.from, { y: 'center' }),
    userEvent: 'select.search',
  })
}

function focus(replace: boolean) {
  if (replace) widget.value?.showReplace()
  else widget.value?.focus(true)
}
watch(
  () => query.value.search,
  (text) => widget.value?.setQuery(text),
)
defineExpose({ focus })
</script>

<template>
  <FindReplaceWidget
    ref="widget"
    :active-index="activeIndex"
    :match-count="matches.length"
    :truncated="matches.length > countLimit"
    :code-query="query"
    @find="setQuery({ search: $event })"
    @toggle="setQuery({ [$event]: !query[$event] })"
    @replacement="setQuery({ replace: $event }, false)"
    @move="query.valid && ($event > 0 ? findNext(view) : findPrevious(view))"
    @replace="query.valid && replaceNext(view)"
    @replace-all="query.valid && replaceAll(view)"
    @close="closeSearchPanel(view)"
  />
</template>
