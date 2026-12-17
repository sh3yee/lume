import { ref, watch } from 'vue'
import { readPreference, savePreference } from './preferenceStorage'

function preference(key: string) {
  const enabled = ref(readPreference(key) !== 'false')
  watch(enabled, (value) => savePreference(key, String(value)))
  return enabled
}

export const restoreTabs = preference('lume-restore-tabs')
export const retainChanges = preference('lume-retain-changes')
export const archiveOnClose = preference('lume-archive-on-close')
export const showDraftsRequest = ref(0)
export const draftsExpanded = ref(false)
