import { reactive, watch } from 'vue'
import {
  applyCodeThemeToDocument,
  DEFAULT_CODE_THEME_ID,
  isCodeThemeId,
  type CodeThemeId,
} from './codeThemes'
import { isFontPreference, type FontPreference } from './fontFamily'
import { readPreference, savePreference } from './preferenceStorage'

const key = 'lume-code-settings'

export interface CodePreferences {
  theme: CodeThemeId
  darkCodeBlocks: boolean
  font: FontPreference
  fontSize: number
  lineNumbers: boolean
  width: number
  tabs: boolean
  wrap: boolean
  whitespace: boolean
  activeLine: boolean
  brackets: boolean
  autoClose: boolean
}

const defaults: CodePreferences = {
  theme: DEFAULT_CODE_THEME_ID,
  darkCodeBlocks: false,
  font: 'mono',
  fontSize: 0,
  lineNumbers: true,
  width: 2,
  tabs: false,
  wrap: false,
  whitespace: false,
  activeLine: true,
  brackets: true,
  autoClose: true,
}

export const codePreferences = reactive<CodePreferences>({ ...defaults })

try {
  const saved = JSON.parse(readPreference(key) ?? '{}') as Record<string, unknown>
  if (isCodeThemeId(saved.theme)) codePreferences.theme = saved.theme
  if (isFontPreference(saved.font)) codePreferences.font = saved.font
  if (
    typeof saved.fontSize === 'number' &&
    Number.isInteger(saved.fontSize) &&
    (saved.fontSize === 0 || (saved.fontSize >= 11 && saved.fontSize <= 24))
  ) {
    codePreferences.fontSize = saved.fontSize
  }
  if (typeof saved.width === 'number' && [2, 4, 8].includes(saved.width)) {
    codePreferences.width = saved.width
  }
  for (const name of [
    'darkCodeBlocks',
    'lineNumbers',
    'tabs',
    'wrap',
    'whitespace',
    'activeLine',
    'brackets',
    'autoClose',
  ] as const) {
    if (typeof saved[name] === 'boolean') codePreferences[name] = saved[name]
  }
} catch {
  /* 无效的偏好不影响打开文件。 */
}

export function resetCodePreferences() {
  Object.assign(codePreferences, defaults)
}

watch(
  () => [codePreferences.theme, codePreferences.darkCodeBlocks] as const,
  ([theme, darkCodeBlocks]) => {
    applyCodeThemeToDocument(theme, darkCodeBlocks)
  },
  { immediate: true, flush: 'sync' },
)

watch(codePreferences, (value) => savePreference(key, JSON.stringify(value)))
