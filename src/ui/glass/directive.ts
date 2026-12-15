import { ref, watch, type ObjectDirective } from 'vue'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { createLiquidGlass } from './liquidGlass'

const instances = new WeakMap<
  HTMLElement,
  { update: (enabled: boolean) => void; stop: () => void }
>()

export const vLiquidGlass: ObjectDirective<HTMLElement, boolean | undefined> = {
  mounted(element, binding) {
    const active = ref(binding.value !== false)
    const stop = watch(
      () => glassEnabled.value && active.value,
      (enabled, _, onCleanup) => {
        if (enabled) onCleanup(createLiquidGlass(element))
      },
      { immediate: true, flush: 'post' },
    )
    instances.set(element, {
      update: (enabled) => {
        active.value = enabled
      },
      stop,
    })
  },
  updated(element, binding) {
    instances.get(element)?.update(binding.value !== false)
  },
  beforeUnmount(element) {
    instances.get(element)?.stop()
    instances.delete(element)
  },
}
