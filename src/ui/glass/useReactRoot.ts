import { onBeforeUnmount, onMounted, useTemplateRef, watchEffect } from 'vue'
import { createRoot, type Root } from 'react-dom/client'
import type { ReactElement } from 'react'

/** Vue owns the host and all persisted state. React owns only the host's children. */
export function useReactRoot(render: () => ReactElement) {
  const host = useTemplateRef<HTMLElement>('host')
  let root: Root | undefined
  onMounted(() => {
    if (!host.value) return
    root = createRoot(host.value)
    watchEffect(() => root?.render(render()), { flush: 'post' })
  })
  onBeforeUnmount(() => {
    root?.unmount()
    root = undefined
  })
  return host
}
