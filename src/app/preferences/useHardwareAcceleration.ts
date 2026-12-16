import { onMounted, ref } from 'vue'
import { invokeCommand, isTauri } from '@/platform/tauri/client'

const enabled = ref<boolean | null>(null)
const saving = ref(false)
const failed = ref(false)

export function useHardwareAcceleration() {
  onMounted(async () => {
    if (!isTauri() || enabled.value !== null || saving.value) return
    saving.value = true
    try {
      enabled.value = await invokeCommand<boolean | null>('lume_hardware_acceleration')
      failed.value = false
    } catch {
      failed.value = true
    } finally {
      saving.value = false
    }
  })

  async function setEnabled(value: boolean) {
    if (saving.value || enabled.value === null) return
    saving.value = true
    failed.value = false
    try {
      await invokeCommand('lume_set_hardware_acceleration', { enabled: value })
      enabled.value = value
    } catch {
      failed.value = true
    } finally {
      saving.value = false
    }
  }

  return { enabled, saving, failed, setEnabled }
}
