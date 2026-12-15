<script setup lang="ts">
import { createElement, type ReactNode } from 'react'
import { onBeforeUnmount, onMounted } from 'vue'
import { GlassActionButton } from '../../../vendor/liquid-glass/glass-action-button'
import type { GlassMaterial } from '../../../vendor/liquid-glass/glass-layer'
import { useReactRoot } from './useReactRoot'

type GlassActionIcon = 'arrow' | 'refresh' | 'download' | 'restart'

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

const resolveIcon = (name?: GlassActionIcon): ReactNode => {
  if (name === 'refresh') {
    return createElement(
      'svg',
      svgProps,
      createElement('path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8' }),
      createElement('path', { d: 'M21 3v5h-5' }),
      createElement('path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16' }),
      createElement('path', { d: 'M8 16H3v5' }),
    )
  }
  if (name === 'download') {
    return createElement(
      'svg',
      svgProps,
      createElement('path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }),
      createElement('polyline', { points: '7 10 12 15 17 10' }),
      createElement('line', { x1: 12, x2: 12, y1: 15, y2: 3 }),
    )
  }
  if (name === 'restart') {
    return createElement(
      'svg',
      svgProps,
      createElement('path', { d: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8' }),
      createElement('path', { d: 'M21 3v5h-5' }),
    )
  }
  return undefined
}

const props = withDefaults(
  defineProps<{
    label: string
    pendingLabel?: string
    successLabel?: string
    errorLabel?: string
    icon?: GlassActionIcon
    disabled?: boolean
    resetAfter?: number
    resetKey?: string | number
    material?: GlassMaterial
    size?: 'sm' | 'md' | 'lg'
    buttonClass?: string
    action: () => unknown
    onActionError?: (error: unknown) => void
  }>(),
  {
    pendingLabel: undefined,
    successLabel: undefined,
    errorLabel: undefined,
    icon: undefined,
    disabled: false,
    resetAfter: 0,
    resetKey: undefined,
    material: 'tinted',
    size: 'sm',
    buttonClass: 'bg-[#007aff] text-white dark:bg-[#0a84ff]',
    onActionError: undefined,
  },
)

let readyObserver: MutationObserver | undefined
let rafA = 0
let rafB = 0

const host = useReactRoot(() =>
  createElement(GlassActionButton, {
    material: props.material,
    size: props.size,
    icon: resolveIcon(props.icon),
    disabled: props.disabled,
    pendingLabel: props.pendingLabel,
    successLabel: props.successLabel,
    errorLabel: props.errorLabel,
    resetAfter: props.resetAfter,
    resetKey: props.resetKey,
    className: props.buttonClass,
    onAction: props.action,
    onActionError: props.onActionError,
    children: props.label,
  }),
)

onMounted(() => {
  const root = host.value
  if (!root) return

  // 在 prefers-reduced-motion 下，GlassLayer 首帧发现水滴后次帧更新 drop.x 不会置 dirty，
  // 首次 data-glass-ready 就绪后补发一次公开的 glass-measure 事件让分离态水滴重绘到位。
  const syncDroplet = () => {
    const button = root.querySelector<HTMLElement>('[data-glass-host][data-glass-ready]')
    if (!button) return false
    readyObserver?.disconnect()
    readyObserver = undefined
    rafA = requestAnimationFrame(() => {
      rafB = requestAnimationFrame(() => {
        button.dispatchEvent(new Event('glass-measure'))
      })
    })
    return true
  }

  if (syncDroplet()) return
  readyObserver = new MutationObserver(() => {
    syncDroplet()
  })
  readyObserver.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-glass-ready'],
  })
})

onBeforeUnmount(() => {
  readyObserver?.disconnect()
  cancelAnimationFrame(rafA)
  cancelAnimationFrame(rafB)
})
</script>

<template>
  <div ref="host" class="lume-glass-action-button"></div>
</template>

<style scoped>
.lume-glass-action-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
}
</style>
