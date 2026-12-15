<script setup lang="ts">
import { createElement } from 'react'
import { GlassTabs, type GlassTabOption } from '../../../vendor/liquid-glass/glass-tabs'
import { useReactRoot } from './useReactRoot'

const props = withDefaults(
  defineProps<{
    label: string
    options: readonly GlassTabOption<string>[]
    disabled?: boolean
    size?: 'sm' | 'md' | 'lg'
  }>(),
  {
    disabled: false,
    size: 'sm',
  },
)

const value = defineModel<string>({ required: true })

useReactRoot(() =>
  createElement(GlassTabs<string>, {
    'aria-label': props.label,
    options: props.options,
    value: value.value,
    onValueChange: (next: string) => {
      if (!props.disabled) value.value = next
    },
    size: props.size,
  }),
)
</script>

<template>
  <div
    ref="host"
    class="lume-glass-segmented-tabs"
    :class="{ 'is-disabled': disabled }"
    :aria-disabled="disabled || undefined"
  ></div>
</template>

<style scoped>
.lume-glass-segmented-tabs {
  display: inline-flex;
  max-width: 100%;
}

.lume-glass-segmented-tabs.is-disabled {
  opacity: 0.55;
  pointer-events: none;
}

.lume-glass-segmented-tabs :deep([data-glass-host]) {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  background: rgb(0 0 0 / 5.5%);
  box-shadow: inset 0 0.5px 1.5px rgb(0 0 0 / 7%);
}

:root[data-theme='dark'] .lume-glass-segmented-tabs :deep([data-glass-host]) {
  background: rgb(255 255 255 / 7%);
  box-shadow: inset 0 0.5px 1.5px rgb(0 0 0 / 38%);
}

.lume-glass-segmented-tabs :deep([role='radio']) {
  position: relative;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-width: 72px;
  height: 26px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--lume-glass-ink, var(--lume-text-secondary));
  font-size: var(--lume-font-size-xs);
  font-weight: var(--lume-font-weight-semibold);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: color 140ms ease-out;
}

.lume-glass-segmented-tabs :deep([role='radio']:focus-visible) {
  outline: 2px solid var(--lume-apple-accent, var(--lume-accent-default));
}

.lume-glass-segmented-tabs :deep([role='radio']:hover),
.lume-glass-segmented-tabs :deep([aria-checked='true']) {
  color: var(--lume-text-primary);
}

/* Solid RGB fill required because GlassLens samples backgroundColor without alpha. */
.lume-glass-segmented-tabs :deep([data-glass-highlight]) {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #ffffff;
  box-shadow:
    0 1px 3px rgb(0 0 0 / 11%),
    0 0.5px 1px rgb(0 0 0 / 5%);
}

:root[data-theme='dark'] .lume-glass-segmented-tabs :deep([data-glass-highlight]) {
  background: #3e3e42;
  box-shadow:
    inset 0 0.5px 0 rgb(255 255 255 / 22%),
    0 2px 6px rgb(0 0 0 / 36%);
}

.lume-glass-segmented-tabs :deep([data-glass-moving] [data-glass-highlight]) {
  opacity: 0;
}

.lume-glass-segmented-tabs :deep(.z-20) {
  position: relative;
  z-index: 20;
}
</style>
