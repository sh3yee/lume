import { computed, ref, watch } from 'vue'
import { readPreference, savePreference } from './preferenceStorage'

type InterfaceStyle = 'standard' | 'glass'
const key = 'lume-interface-style'
export const interfaceStyle = ref<InterfaceStyle>(
  readPreference(key) === 'standard' ? 'standard' : 'glass',
)
export const glassEnabled = computed(() => interfaceStyle.value === 'glass')

export function useInterfaceStyle() {
  watch(
    interfaceStyle,
    (style, previous) => {
      document.documentElement.dataset.interfaceStyle = style
      if (previous !== undefined) savePreference(key, style)
    },
    { immediate: true, flush: 'sync' },
  )
}
