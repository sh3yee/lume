<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { CornerDownLeft, X } from 'lucide-vue-next'
import { EditorView } from '@codemirror/view'
import { t } from '@/app/i18n'
import { GlassSurface } from '@/ui/glass/components'

const props = defineProps<{ view: EditorView }>()
const emit = defineEmits<{ close: [] }>()
const input = ref<HTMLInputElement>()
const value = ref('')
const error = ref('')

function focus() {
  const { state } = props.view
  value.value = String(state.doc.lineAt(state.selection.main.head).number)
  error.value = ''
  void nextTick(() => input.value?.select())
}

function jump() {
  const { view } = props
  const { doc, selection } = view.state
  const current = doc.lineAt(selection.main.head).number
  const match = /^([+-]?)(\d+)?(?::(\d+))?(%)?$/.exec(value.value.trim())
  const [, sign, number, column, percent] = match ?? []
  const offset = Number(number) * (sign === '-' ? -1 : 1)
  const target = number
    ? Math.round((sign ? current : 0) + (percent ? (doc.lines * offset) / 100 : offset))
    : current
  if ((!number && !column) || target < 1 || target > doc.lines) {
    error.value = t('请输入 1 到 {0} 之间的行号', doc.lines)
    return
  }
  const line = doc.line(target)
  const index = Number(column ?? 1) - 1
  if (index < 0 || index > line.length) {
    error.value = t('请输入 1 到 {0} 之间的列号', line.length + 1)
    return
  }
  const anchor = line.from + index
  view.dispatch({
    selection: { anchor },
    effects: EditorView.scrollIntoView(anchor, { y: 'center' }),
  })
  emit('close')
}
defineExpose({ focus })
</script>

<template>
  <form
    data-glass-skip
    class="code-jump"
    @submit.prevent="jump"
    @keydown.esc.prevent="emit('close')"
    @contextmenu.prevent
  >
    <GlassSurface />
    <div class="code-jump__row">
      <label for="code-line">{{ t('跳转到行') }}</label>
      <input
        id="code-line"
        ref="input"
        v-model="value"
        :placeholder="t('行号或行号:列号')"
        :aria-invalid="!!error"
        autocomplete="off"
        @input="error = ''"
      />
      <button type="submit" :aria-label="t('跳转')" :title="t('跳转')">
        <CornerDownLeft :size="15" />
      </button>
      <button type="button" :aria-label="t('关闭')" :title="t('关闭')" @click="emit('close')">
        <X :size="15" />
      </button>
    </div>
    <div v-if="error" role="alert">{{ error }}</div>
  </form>
</template>

<style scoped>
.code-jump {
  position: absolute;
  right: 14px;
  top: 14px;
  z-index: var(--lume-z-raised);
  width: min(305px, calc(100% - 28px));
  padding: 4px 4px 4px 10px;
  background:
    var(--lume-glass-reflection), color-mix(in srgb, var(--lume-bg-overlay) 80%, transparent);
  border: 1px solid var(--lume-glass-edge);
  border-radius: 10px;
  backdrop-filter: var(--lume-glass-filter, blur(0px)) blur(20px) saturate(140%);
  box-shadow:
    inset 0 1px var(--lume-glass-rim),
    0 10px 28px var(--lume-glass-depth);
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-sm);
}
.code-jump__row {
  display: flex;
  align-items: center;
  gap: 4px;
}
input {
  min-width: 0;
  flex: 1;
  height: 28px;
  margin-left: 4px;
  padding: 0 7px;
  border-radius: 7px;
  border: 1px solid var(--lume-glass-edge);
  background: var(--lume-input-focus-bg);
  color: var(--lume-text-primary);
  font: inherit;
}
input:focus {
  outline: none;
  border-color: var(--lume-accent-default);
}
button {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
}
button:hover,
button:focus-visible {
  background: var(--lume-accent-subtle);
  color: var(--lume-accent-default);
}
[role='alert'] {
  color: var(--lume-code-invalid);
  padding: 5px 0;
}
</style>
