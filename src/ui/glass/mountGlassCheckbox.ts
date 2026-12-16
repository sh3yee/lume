import { Checkbox as CheckboxControl } from '@ui-sdk/react/checkbox'
import { createElement, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useGlassCap } from '../../../vendor/liquid-glass/controls/Checkbox'
import { focusRing, useSyncedState } from '../../../vendor/liquid-glass/controls/shared'

export interface GlassCheckboxOptions {
  checked: boolean
  disabled: boolean
  ariaLabel: string
  onChange: (checked: boolean) => void
}

export interface GlassCheckboxInstance {
  update: (options: GlassCheckboxOptions) => void
  unmount: () => void
}

function getAccentColor() {
  return document.documentElement.dataset.theme === 'dark' ? '#0a84ff' : '#007aff'
}

/**
 * 结合正文行高与字号计算液态玻璃复选框的核心尺寸（px）。
 * 玻璃帽自身会以 1.2× 外扩，15px 正文下 12px 核心框对应的视觉尺寸约 14.4px，与文字齐平不抢眼。
 */
function getTaskBoxSize() {
  const raw = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--lume-writing-font-size'),
  )
  const fontSize = Number.isFinite(raw) && raw > 0 ? raw : 15
  return Math.max(11, Math.min(20, Math.round(fontSize * 0.8)))
}

interface TaskGlassCheckboxProps {
  checked: boolean
  disabled: boolean
  ariaLabel: string
  box: number
  color: string
  onChange: (checked: boolean) => void
}

function TaskGlassCheckbox({
  checked,
  disabled,
  ariaLabel,
  box,
  color,
  onChange,
}: TaskGlassCheckboxProps) {
  const [on, setOn] = useSyncedState(checked, onChange)
  const pressedRef = useRef(false)
  const canvas = useGlassCap({
    box,
    radius: 30,
    on,
    pressed: () => pressedRef.current,
    swell: 1.15,
    color,
    drawMark(ctx, progress, cx, cy, b) {
      if (progress <= 0.02) return
      const pts = [
        [-0.27, 0.02],
        [-0.08, 0.2],
        [0.29, -0.2],
      ].map(([px, py]) => [cx + px * b, cy + py * b])
      const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
      const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
      ctx.save()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = Math.max(1.5, b * 0.145)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.setLineDash([l1 + l2, l1 + l2])
      ctx.lineDashOffset = (l1 + l2) * (1 - progress)
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      ctx.lineTo(pts[1][0], pts[1][1])
      ctx.lineTo(pts[2][0], pts[2][1])
      ctx.stroke()
      ctx.restore()
    },
  })

  return createElement(
    CheckboxControl,
    {
      checked: on,
      onCheckedChange: (next: boolean | 'indeterminate') => setOn(next === true),
      disabled,
      'aria-label': ariaLabel,
      onPointerDown: () => {
        pressedRef.current = true
      },
      onPointerUp: () => {
        pressedRef.current = false
      },
      onPointerLeave: () => {
        pressedRef.current = false
      },
      onPointerCancel: () => {
        pressedRef.current = false
      },
      className: `relative block shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`,
      style: { width: box, height: box, borderRadius: box * 0.3 },
    },
    canvas,
  )
}

// 所有正文复选框共用根节点的主题和字号。最后一个控件离开时释放监听。
const renders = new Set<() => void>()
let observer: MutationObserver | undefined
let color: string
let box: number

function subscribeAppearance(render: () => void) {
  if (!observer) {
    color = getAccentColor()
    box = getTaskBoxSize()
    observer = new MutationObserver(() => {
      const nextColor = getAccentColor()
      const nextBox = getTaskBoxSize()
      if (color === nextColor && box === nextBox) return
      color = nextColor
      box = nextBox
      for (const refresh of renders) refresh()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    })
  }
  renders.add(render)
  return () => {
    renders.delete(render)
    if (renders.size) return
    observer?.disconnect()
    observer = undefined
  }
}

/**
 * 在非 Vue DOM 宿主（如 ProseMirror Decoration Widget）中挂载液态玻璃 Checkbox。
 * 通过动态 import 懒加载，仅在液态玻璃界面样式开启时才会加载 React 与 WebGL 控件代码。
 */
export function mountGlassCheckbox(
  container: HTMLElement,
  initial: GlassCheckboxOptions,
): GlassCheckboxInstance {
  const root: Root = createRoot(container)
  let current = initial
  let unmounted = false
  const onChange = (next: boolean) => current.onChange(next)
  const render = () => {
    if (unmounted) return
    root.render(
      createElement(TaskGlassCheckbox, {
        checked: current.checked,
        disabled: current.disabled,
        ariaLabel: current.ariaLabel,
        box,
        color,
        onChange,
      }),
    )
  }

  const unsubscribe = subscribeAppearance(render)
  render()

  return {
    update(next) {
      current = next
      render()
    },
    unmount() {
      if (unmounted) return
      unmounted = true
      unsubscribe()
      root.unmount()
    },
  }
}
