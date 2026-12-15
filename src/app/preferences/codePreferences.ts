import { reactive, watch } from 'vue'
import { readPreference, savePreference } from './preferenceStorage'
const key = 'lume-code-settings'
const defaults = {
  width: 2,
  tabs: false,
  wrap: false,
  whitespace: false,
  activeLine: true,
  brackets: true,
  autoClose: true,
}
export const codePreferences = reactive({ ...defaults })
try {
  const saved = JSON.parse(readPreference(key) ?? '{}')
  for (const name of Object.keys(defaults) as (keyof typeof defaults)[]) {
    if (name === 'width') {
      if ([2, 4, 8].includes(saved.width)) codePreferences.width = saved.width
    } else if (typeof saved[name] === 'boolean') codePreferences[name] = saved[name]
  }
} catch {
  /* 无效的偏好不影响打开文件。 */
}
watch(codePreferences, (value) => savePreference(key, JSON.stringify(value)))
