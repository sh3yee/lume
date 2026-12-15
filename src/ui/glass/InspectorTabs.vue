<script setup lang="ts">
import { createElement } from 'react'
import { GlassTabs } from '../../../vendor/liquid-glass/glass-tabs'
import { t } from '@/app/i18n'
import { useReactRoot } from './useReactRoot'

type Panel = 'outline' | 'stats'
const panel = defineModel<Panel>({ required: true })
useReactRoot(() =>
  createElement(GlassTabs<Panel>, {
    'aria-label': t('文档信息视图'),
    options: [
      { value: 'outline', label: t('大纲') },
      { value: 'stats', label: t('统计') },
    ],
    value: panel.value,
    onValueChange: (value: Panel) => {
      panel.value = value
    },
    size: 'sm',
  }),
)
</script>

<template><div ref="host" class="lume-inspector-tabs"></div></template>

<style scoped>
.lume-inspector-tabs {
  flex: none;
  margin: 10px 12px 6px;
}

.lume-inspector-tabs :deep([data-glass-host]) {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  background: rgb(0 0 0 / 5.5%);
  box-shadow: inset 0 0.5px 1.5px rgb(0 0 0 / 7%);
}

:root[data-theme='dark'] .lume-inspector-tabs :deep([data-glass-host]) {
  background: rgb(255 255 255 / 7%);
  box-shadow: inset 0 0.5px 1.5px rgb(0 0 0 / 38%);
}

.lume-inspector-tabs :deep([role='radio']) {
  position: relative;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  flex: 1;
  height: 26px;
  padding: 0 6px;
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

.lume-inspector-tabs :deep([role='radio']:focus-visible) {
  outline: 2px solid var(--lume-apple-accent, var(--lume-accent-default));
}

.lume-inspector-tabs :deep([role='radio']:hover),
.lume-inspector-tabs :deep([aria-checked='true']) {
  color: var(--lume-text-primary);
}

/* Solid RGB fill required because GlassLens samples backgroundColor without alpha. */
.lume-inspector-tabs :deep([data-glass-highlight]) {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #ffffff;
  box-shadow:
    0 1px 3px rgb(0 0 0 / 11%),
    0 0.5px 1px rgb(0 0 0 / 5%);
}

:root[data-theme='dark'] .lume-inspector-tabs :deep([data-glass-highlight]) {
  background: #3e3e42;
  box-shadow:
    inset 0 0.5px 0 rgb(255 255 255 / 22%),
    0 2px 6px rgb(0 0 0 / 36%);
}

.lume-inspector-tabs :deep([data-glass-moving] [data-glass-highlight]) {
  opacity: 0;
}

.lume-inspector-tabs :deep(.z-20) {
  position: relative;
  z-index: 20;
}
</style>
