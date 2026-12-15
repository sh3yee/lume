<script setup lang="ts">
import { createElement, type ReactNode } from 'react'
import { GlassLayer, type GlassMaterial, type GlassOptics } from '../../../vendor/liquid-glass/glass-layer'
import { useReactRoot } from './useReactRoot'

export type GlassButtonIcon = 'reset' | 'spinner'
export type GlassButtonSize = 'xs' | 'sm' | 'md'

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  xs: 'h-[30px] gap-1.5 px-3 text-[12px] [&_svg]:size-3.5',
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
}

const DEFAULT_CLEAR_OPTICS: GlassOptics = {
  rim: 1.15,
  reflection: 1.05,
  shadow: 0.72,
  borderColor: '#ffffff',
  borderAlpha: 0.65,
  borderWidth: 1,
  outlineColor: '#000000',
  outlineAlpha: 0.08,
  outlineWidth: 1,
  dark: {
    tint: 0.48,
    tintColor: '#2c2c30',
    borderColor: '#ffffff',
    borderAlpha: 0.22,
    outlineColor: '#000000',
    outlineAlpha: 0.45,
  },
}

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

const resolveIcon = (name?: GlassButtonIcon): ReactNode => {
  if (name === 'reset') {
    return createElement(
      'svg',
      { ...svgProps, className: 'shrink-0 opacity-80' },
      createElement('path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }),
      createElement('path', { d: 'M3 3v5h5' }),
    )
  }
  if (name === 'spinner') {
    return createElement(
      'svg',
      { ...svgProps, strokeWidth: 2.2, className: 'shrink-0', 'data-glass-spin': '' },
      createElement('path', { d: 'M21 12a9 9 0 1 1-6.22-8.56' }),
    )
  }
  return null
}

const props = withDefaults(
  defineProps<{
    label: string
    icon?: GlassButtonIcon
    disabled?: boolean
    material?: GlassMaterial
    size?: GlassButtonSize
    buttonClass?: string
    onClick: () => unknown
  }>(),
  {
    icon: undefined,
    disabled: false,
    material: 'clear',
    size: 'xs',
    buttonClass:
      'border border-black/10 bg-white/70 text-neutral-700 hover:text-neutral-950 dark:border-white/15 dark:bg-white/10 dark:text-neutral-200 dark:hover:text-white',
  },
)

useReactRoot(() => {
  const iconNode = resolveIcon(props.icon)
  return createElement(
    'button',
    {
      type: 'button',
      'data-glass-host': '',
      'data-glass-tempo': 'quick',
      disabled: props.disabled,
      onClick: () => {
        if (!props.disabled) props.onClick()
      },
      className: `inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap outline-none select-none transition-colors focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 ${SIZE_CLASSES[props.size]} ${props.buttonClass}`,
    },
    createElement(GlassLayer, {
      material: props.material,
      tint: props.material === 'clear' ? 0.52 : undefined,
      blur: props.material === 'clear' ? 6 : 0,
      optics: props.material === 'clear' ? DEFAULT_CLEAR_OPTICS : undefined,
    }),
    iconNode,
    createElement('span', { className: 'leading-none' }, props.label),
  )
})
</script>

<template>
  <div ref="host" class="lume-glass-button"></div>
</template>

<style scoped>
.lume-glass-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
}
</style>
