<script setup lang="ts">
import { createElement } from 'react'
import { GlassActionButton } from '../../../vendor/liquid-glass/glass-action-button'
import type { GlassMaterial } from '../../../vendor/liquid-glass/glass-layer'
import { useReactRoot } from './useReactRoot'

const props = withDefaults(
  defineProps<{
    label: string
    pendingLabel?: string
    successLabel?: string
    errorLabel?: string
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
    disabled: false,
    resetAfter: 0,
    resetKey: undefined,
    material: 'tinted',
    size: 'sm',
    buttonClass: 'bg-[#007aff] text-white dark:bg-[#0a84ff]',
    onActionError: undefined,
  },
)

useReactRoot(() =>
  createElement(GlassActionButton, {
    material: props.material,
    size: props.size,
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
</script>

<template>
  <div ref="host" class="lume-glass-action-button"></div>
</template>

<style scoped>
.lume-glass-action-button {
  display: inline-flex;
  align-items: center;
}
</style>
