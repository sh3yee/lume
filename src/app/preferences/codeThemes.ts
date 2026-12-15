/**
 * 代码语法高亮主题目录与 CSS Token 生成器
 *
 * 为 Markdown 代码块、代码编辑模式、预览及导出提供统一的深浅配对配色体系。
 */
import type { BundledTheme } from 'shiki'
import type { MessageKey } from '@/app/i18n'

export type CodeThemeId =
  | 'one-pro'
  | 'xcode'
  | 'catppuccin'
  | 'tokyo-night'
  | 'vitesse'
  | 'github'
  | 'rose-pine'
  | 'nord'
  | 'dracula'
  | 'gruvbox'

export interface CodeThemePalette {
  bg: string
  headerBg: string
  border: string
  gutter: string
  activeLine: string
  selection: string
  caret: string
  text: string
  comment: string
  keyword: string
  string: string
  number: string
  function: string
  type: string
  variable: string
  property: string
  tag: string
  operator: string
  punctuation: string
  invalid: string
  toolInk: string
  toolInkHover: string
  toolBg: string
  toolBgHover: string
  toolBorder: string
}

export interface CodeThemePreset {
  id: CodeThemeId
  name: string
  tagline: MessageKey
  shiki: {
    light: BundledTheme
    dark: BundledTheme
  }
  light: CodeThemePalette
  dark: CodeThemePalette
}

const LIGHT_SURFACE_CHROME = {
  bg: '#f7f7f9',
  headerBg: '#f0f0f3',
  border: 'rgb(0 0 0 / 8%)',
  gutter: '#8e8e93',
  activeLine: 'rgb(0 0 0 / 3.5%)',
  selection: 'rgb(0 122 255 / 16%)',
  caret: '#007aff',
  toolInk: 'rgb(29 29 31 / 66%)',
  toolInkHover: '#1d1d1f',
  toolBg: 'rgb(255 255 255 / 72%)',
  toolBgHover: 'rgb(255 255 255 / 95%)',
  toolBorder: 'rgb(0 0 0 / 8%)',
} as const

const DARK_SURFACE_CHROME = {
  bg: '#1b1c20',
  headerBg: '#15161a',
  border: 'rgb(255 255 255 / 9%)',
  gutter: '#6e6e73',
  activeLine: 'rgb(255 255 255 / 4.5%)',
  selection: 'rgb(10 132 255 / 24%)',
  caret: '#0a84ff',
  toolInk: 'rgb(235 235 245 / 72%)',
  toolInkHover: '#f5f5f7',
  toolBg: 'rgb(255 255 255 / 8%)',
  toolBgHover: 'rgb(255 255 255 / 15%)',
  toolBorder: 'rgb(255 255 255 / 12%)',
} as const

export const DEFAULT_CODE_THEME_ID: CodeThemeId = 'one-pro'

export const CODE_THEME_PRESETS: readonly CodeThemePreset[] = [
  {
    id: 'one-pro',
    name: 'One Pro',
    tagline: '经典平衡',
    shiki: { light: 'one-light', dark: 'one-dark-pro' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#383a42',
      comment: '#9b9da4',
      keyword: '#a626a4',
      string: '#50a14f',
      number: '#986801',
      function: '#4078f2',
      type: '#c18401',
      variable: '#e45649',
      property: '#d84b3e',
      tag: '#e45649',
      operator: '#0184bc',
      punctuation: '#696c77',
      invalid: '#ca1243',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#abb2bf',
      comment: '#7f848e',
      keyword: '#c678dd',
      string: '#98c379',
      number: '#d19a66',
      function: '#61afef',
      type: '#e5c07b',
      variable: '#e06c75',
      property: '#e06c75',
      tag: '#e06c75',
      operator: '#56b6c2',
      punctuation: '#848b98',
      invalid: '#f44747',
    },
  },
  {
    id: 'xcode',
    name: 'Apple Xcode',
    tagline: '苹果原生',
    shiki: { light: 'snazzy-light', dark: 'dark-plus' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#1d1d1f',
      comment: '#5d6c79',
      keyword: '#9b2393',
      string: '#c41a16',
      number: '#1c00cf',
      function: '#326d74',
      type: '#0b4f79',
      variable: '#272ad8',
      property: '#6c36a9',
      tag: '#9b2393',
      operator: '#515155',
      punctuation: '#6e6e73',
      invalid: '#d70015',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#f5f5f7',
      comment: '#6c7986',
      keyword: '#fc5fa3',
      string: '#fc6a5d',
      number: '#d0bf69',
      function: '#67b7a4',
      type: '#5dd8ff',
      variable: '#a167e6',
      property: '#9ef1dd',
      tag: '#fc5fa3',
      operator: '#c5c5cc',
      punctuation: '#9898a0',
      invalid: '#ff453a',
    },
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    tagline: '柔和粉彩',
    shiki: { light: 'catppuccin-latte', dark: 'catppuccin-mocha' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#4c4f69',
      comment: '#7c7f93',
      keyword: '#8839ef',
      string: '#40a02b',
      number: '#fe640b',
      function: '#1e66f5',
      type: '#df8e1d',
      variable: '#d20f39',
      property: '#179299',
      tag: '#e64553',
      operator: '#04a5e5',
      punctuation: '#6c6f85',
      invalid: '#d20f39',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#cdd6f4',
      comment: '#7f849c',
      keyword: '#cba6f7',
      string: '#a6e3a1',
      number: '#fab387',
      function: '#89b4fa',
      type: '#f9e2af',
      variable: '#f38ba8',
      property: '#94e2d5',
      tag: '#eba0ac',
      operator: '#89dceb',
      punctuation: '#9399b2',
      invalid: '#f38ba8',
    },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    tagline: '现代霓虹',
    shiki: { light: 'catppuccin-latte', dark: 'tokyo-night' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#343b58',
      comment: '#848cb5',
      keyword: '#9854f1',
      string: '#587539',
      number: '#b15c00',
      function: '#2e7de9',
      type: '#188092',
      variable: '#8c4351',
      property: '#007197',
      tag: '#f52a65',
      operator: '#006a83',
      punctuation: '#6172b0',
      invalid: '#c64343',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#c0caf5',
      comment: '#6873a2',
      keyword: '#bb9af7',
      string: '#9ece6a',
      number: '#ff9e64',
      function: '#7aa2f7',
      type: '#2ac3de',
      variable: '#e0af68',
      property: '#73daca',
      tag: '#f7768e',
      operator: '#89ddff',
      punctuation: '#89ddff',
      invalid: '#db4b4b',
    },
  },
  {
    id: 'vitesse',
    name: 'Vitesse',
    tagline: '极简清透',
    shiki: { light: 'vitesse-light', dark: 'vitesse-dark' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#393a34',
      comment: '#919e91',
      keyword: '#1e754f',
      string: '#b56959',
      number: '#2f798a',
      function: '#59873a',
      type: '#2e8f82',
      variable: '#b07d48',
      property: '#998418',
      tag: '#1e754f',
      operator: '#ab5959',
      punctuation: '#7e7f7a',
      invalid: '#ab5959',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#dbd7ca',
      comment: '#758575',
      keyword: '#4d9375',
      string: '#c98a7d',
      number: '#4c9a91',
      function: '#80a665',
      type: '#5da994',
      variable: '#bd976a',
      property: '#b8a965',
      tag: '#4d9375',
      operator: '#cb7676',
      punctuation: '#858585',
      invalid: '#cb7676',
    },
  },
  {
    id: 'github',
    name: 'GitHub',
    tagline: '清晰高对比',
    shiki: { light: 'github-light-default', dark: 'github-dark-default' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#1f2328',
      comment: '#6e7781',
      keyword: '#cf222e',
      string: '#0a3069',
      number: '#0550ae',
      function: '#8250df',
      type: '#953800',
      variable: '#953800',
      property: '#0550ae',
      tag: '#116329',
      operator: '#cf222e',
      punctuation: '#57606a',
      invalid: '#a40e26',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#e6edf3',
      comment: '#8b949e',
      keyword: '#ff7b72',
      string: '#a5d6ff',
      number: '#79c0ff',
      function: '#d2a8ff',
      type: '#ffa657',
      variable: '#ffa657',
      property: '#79c0ff',
      tag: '#7ee787',
      operator: '#ff7b72',
      punctuation: '#8b949e',
      invalid: '#ffa198',
    },
  },
  {
    id: 'rose-pine',
    name: 'Rosé Pine',
    tagline: '暖调纸墨',
    shiki: { light: 'rose-pine-dawn', dark: 'rose-pine' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#575279',
      comment: '#9893a5',
      keyword: '#286983',
      string: '#c77c14',
      number: '#b4637a',
      function: '#c46461',
      type: '#46838e',
      variable: '#575279',
      property: '#907aa9',
      tag: '#b4637a',
      operator: '#797593',
      punctuation: '#797593',
      invalid: '#b4637a',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#e0def4',
      comment: '#908caa',
      keyword: '#3e8fb0',
      string: '#f6c177',
      number: '#eb6f92',
      function: '#ebbcba',
      type: '#9ccfd8',
      variable: '#e0def4',
      property: '#c4a7e7',
      tag: '#eb6f92',
      operator: '#908caa',
      punctuation: '#908caa',
      invalid: '#eb6f92',
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    tagline: '北欧冷蓝',
    shiki: { light: 'min-light', dark: 'nord' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#2e3440',
      comment: '#7b88a1',
      keyword: '#5e81ac',
      string: '#608b4e',
      number: '#9b6093',
      function: '#4c749e',
      type: '#3c838a',
      variable: '#3b4252',
      property: '#54779c',
      tag: '#b8525d',
      operator: '#5e81ac',
      punctuation: '#6c7890',
      invalid: '#bf616a',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#d8dee9',
      comment: '#76839b',
      keyword: '#81a1c1',
      string: '#a3be8c',
      number: '#b48ead',
      function: '#88c0d0',
      type: '#8fbcbb',
      variable: '#d8dee9',
      property: '#88c0d0',
      tag: '#81a1c1',
      operator: '#81a1c1',
      punctuation: '#9aa5ba',
      invalid: '#bf616a',
    },
  },
  {
    id: 'dracula',
    name: 'Dracula',
    tagline: '鲜明高对比',
    shiki: { light: 'one-light', dark: 'dracula' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#1f1f1f',
      comment: '#6c664b',
      keyword: '#a3144d',
      string: '#14710a',
      number: '#644ac9',
      function: '#036a96',
      type: '#846e15',
      variable: '#a34d14',
      property: '#644ac9',
      tag: '#a3144d',
      operator: '#a3144d',
      punctuation: '#5e5d6b',
      invalid: '#cb3a2a',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#f8f8f2',
      comment: '#7888ba',
      keyword: '#ff79c6',
      string: '#f1fa8c',
      number: '#bd93f9',
      function: '#50fa7b',
      type: '#8be9fd',
      variable: '#ffb86c',
      property: '#8be9fd',
      tag: '#ff79c6',
      operator: '#ff79c6',
      punctuation: '#a2a8c3',
      invalid: '#ff5555',
    },
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox',
    tagline: '复古暖纸',
    shiki: { light: 'gruvbox-light-medium', dark: 'gruvbox-dark-medium' },
    light: {
      ...LIGHT_SURFACE_CHROME,
      text: '#3c3836',
      comment: '#928374',
      keyword: '#9d0006',
      string: '#79740e',
      number: '#8f3f71',
      function: '#427b58',
      type: '#b57614',
      variable: '#076678',
      property: '#af3a03',
      tag: '#9d0006',
      operator: '#af3a03',
      punctuation: '#7c6f64',
      invalid: '#cc241d',
    },
    dark: {
      ...DARK_SURFACE_CHROME,
      text: '#ebdbb2',
      comment: '#928374',
      keyword: '#fb4934',
      string: '#b8bb26',
      number: '#d3869b',
      function: '#8ec07c',
      type: '#fabd2f',
      variable: '#83a598',
      property: '#fe8019',
      tag: '#fb4934',
      operator: '#fe8019',
      punctuation: '#a89984',
      invalid: '#fb4934',
    },
  },
] as const

const themeMap = new Map<string, CodeThemePreset>(
  CODE_THEME_PRESETS.map((preset) => [preset.id, preset]),
)

export function isCodeThemeId(value: unknown): value is CodeThemeId {
  return typeof value === 'string' && themeMap.has(value)
}

export function getCodeThemePreset(id: CodeThemeId): CodeThemePreset {
  return themeMap.get(id) ?? CODE_THEME_PRESETS[0]
}

function serializePaletteVars(palette: CodeThemePalette): string {
  return [
    `--lume-code-block-bg: ${palette.bg};`,
    `--lume-code-header-bg: ${palette.headerBg};`,
    `--lume-code-block-border: ${palette.border};`,
    `--lume-code-gutter: ${palette.gutter};`,
    `--lume-code-active-line: ${palette.activeLine};`,
    `--lume-code-selection: ${palette.selection};`,
    `--lume-code-caret: ${palette.caret};`,
    `--lume-code-text: ${palette.text};`,
    `--lume-code-comment: ${palette.comment};`,
    `--lume-code-keyword: ${palette.keyword};`,
    `--lume-code-string: ${palette.string};`,
    `--lume-code-number: ${palette.number};`,
    `--lume-code-definition: ${palette.function};`,
    `--lume-code-type: ${palette.type};`,
    `--lume-code-variable: ${palette.variable};`,
    `--lume-code-property: ${palette.property};`,
    `--lume-code-tag: ${palette.tag};`,
    `--lume-code-operator: ${palette.operator};`,
    `--lume-code-punctuation: ${palette.punctuation};`,
    `--lume-code-invalid: ${palette.invalid};`,
    `--lume-code-tool-ink: ${palette.toolInk};`,
    `--lume-code-tool-ink-hover: ${palette.toolInkHover};`,
    `--lume-code-tool-bg: ${palette.toolBg};`,
    `--lume-code-tool-bg-hover: ${palette.toolBgHover};`,
    `--lume-code-tool-border: ${palette.toolBorder};`,
  ].join('\n  ')
}

/** 生成当前代码高亮主题的完整 CSS 变量规则（含浅色、深色及浅色下深色代码块覆盖）。 */
export function buildCodeThemeCss(themeId: CodeThemeId): string {
  const preset = getCodeThemePreset(themeId)
  const lightVars = serializePaletteVars(preset.light)
  const darkVars = serializePaletteVars(preset.dark)

  return [
    `:root {\n  ${lightVars}\n}`,
    `:root[data-theme='dark'] {\n  ${darkVars}\n}`,
    `:root[data-theme='light'][data-code-block-dark='true'] :is(.lume-markdown-content pre, .lume-markdown-content .milkdown-code-block, .lume-code-preview) {\n  ${darkVars}\n}`,
  ].join('\n')
}

const STYLE_ELEMENT_ID = 'lume-code-theme-vars'

/** 将当前代码高亮主题与深色代码块偏好同步至文档根节点。 */
export function applyCodeThemeToDocument(themeId: CodeThemeId, darkCodeBlocks: boolean) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.codeTheme = themeId
  root.dataset.codeBlockDark = darkCodeBlocks ? 'true' : 'false'

  let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = STYLE_ELEMENT_ID
    document.head.appendChild(styleEl)
  }
  const css = buildCodeThemeCss(themeId)
  if (styleEl.textContent !== css) styleEl.textContent = css
}
