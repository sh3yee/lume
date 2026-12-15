<script setup lang="ts">
import { createElement, type ReactNode } from 'react'
import {
  GlassMenu,
  GlassMenuCheckboxItem,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuShortcut,
  GlassMenuTrigger,
} from '../../../vendor/liquid-glass/glass-menu'
import { t } from '@/app/i18n'
import { useReactRoot } from './useReactRoot'

export interface TitleBarGlassMenuItem {
  id: string
  label: string
  hint?: string
  checked?: boolean
  group: 'file' | 'view' | 'app'
  action: () => unknown
}

const props = defineProps<{
  items: TitleBarGlassMenuItem[]
}>()

const emit = defineEmits<{
  open: []
}>()

const EllipsisIcon = () =>
  createElement(
    'svg',
    {
      width: 16,
      height: 16,
      viewBox: '0 0 24 24',
      fill: 'currentColor',
      'aria-hidden': true,
    },
    createElement('circle', { cx: 5, cy: 12, r: 1.8 }),
    createElement('circle', { cx: 12, cy: 12, r: 1.8 }),
    createElement('circle', { cx: 19, cy: 12, r: 1.8 }),
  )

const ITEM_CLASS =
  'h-[32px]! rounded-[12px]! pl-[30px]! pr-3! text-[13px]! font-normal! data-[highlighted]:bg-[#007aff]! data-[highlighted]:text-white! dark:data-[highlighted]:bg-[#0a84ff]!'

useReactRoot(() => {
  const children: ReactNode[] = []
  let previousGroup: TitleBarGlassMenuItem['group'] | null = null

  for (const item of props.items) {
    if (previousGroup && previousGroup !== item.group) {
      children.push(
        createElement(GlassMenuSeparator, {
          key: `sep-${item.id}`,
          className: 'mx-2.5! my-1!',
        }),
      )
    }
    previousGroup = item.group

    const rowChildren: ReactNode[] = [
      createElement('span', { key: 'label', className: 'truncate' }, item.label),
    ]
    if (item.hint) {
      rowChildren.push(
        createElement(
          GlassMenuShortcut,
          {
            key: 'hint',
            className: 'text-[11px]! opacity-60! in-data-[highlighted]:opacity-85!',
          },
          item.hint,
        ),
      )
    }

    if (item.checked !== undefined) {
      children.push(
        createElement(
          GlassMenuCheckboxItem,
          {
            key: item.id,
            value: item.id,
            checked: item.checked,
            closeOnSelect: true,
            className: `${ITEM_CLASS} lume-glass-menu-check`,
            onCheckedChange: () => {
              void item.action()
            },
          },
          ...rowChildren,
        ),
      )
    } else {
      children.push(
        createElement(
          GlassMenuItem,
          {
            key: item.id,
            value: item.id,
            className: ITEM_CLASS,
            onSelect: () => {
              void item.action()
            },
          },
          ...rowChildren,
        ),
      )
    }
  }

  return createElement(
    GlassMenu,
    {
      tempo: 'quick',
      onOpenChange: (open: boolean) => {
        if (open) emit('open')
      },
    },
    createElement(
      GlassMenuTrigger,
      {
        'aria-label': t('更多操作'),
        title: t('更多操作'),
        className:
          'h-[30px]! w-[30px]! px-0! text-neutral-600! dark:text-neutral-300! [&_svg]:size-4!',
      },
      createElement(EllipsisIcon),
    ),
    createElement(
      GlassMenuContent,
      {
        side: 'bottom',
        align: 'end',
        sideOffset: 8,
        className:
          'z-[3000]! min-w-[232px]! rounded-[18px]! p-1.5! text-[13px]! lume-titlebar-glass-menu-content',
      },
      ...children,
    ),
  )
})
</script>

<template>
  <div ref="host" class="lume-titlebar-glass-menu" @pointerdown.stop @contextmenu.stop></div>
</template>

<style>
.lume-titlebar-glass-menu {
  display: inline-flex;
  align-items: center;
}

/* Pin macOS-style checkmarks cleanly into the leading 30px gutter so labels & shortcuts align. */
.lume-glass-menu-check > span:last-child:has(> svg) {
  position: absolute;
  left: 9px;
  top: 50%;
  transform: translateY(-50%);
  margin-left: 0 !important;
  padding-left: 0 !important;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.lume-glass-menu-check > span:last-child:has(> svg) > svg {
  width: 13px !important;
  height: 13px !important;
}
</style>
