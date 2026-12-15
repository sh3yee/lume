// 文件名映射与高亮扩展的加载互相独立。
export const languageExtensions = {
  Vue: ['vue'],
  YAML: ['yaml', 'yml'],
  XML: ['xml'],
  SCSS: ['scss'],
  TOML: ['toml'],
  Shell: ['sh', 'bash', 'zsh'],
  PowerShell: ['ps1', 'psm1'],
  Dockerfile: [],
  JavaScript: ['js', 'jsx', 'mjs', 'cjs'],
  TypeScript: ['ts', 'tsx', 'mts', 'cts'],
  HTML: ['html', 'htm'],
  CSS: ['css'],
  JSON: ['json', 'jsonc'],
  Markdown: ['md', 'markdown'],
  Python: ['py'],
  Rust: ['rs'],
  Java: ['java'],
  'C++': ['c', 'h', 'cpp', 'hpp', 'cc', 'cxx'],
  Go: ['go'],
  SQL: ['sql'],
}

const byExtension = new Map<string, string>()
for (const [language, extensions] of Object.entries(languageExtensions)) {
  for (const extension of extensions) byExtension.set(extension, language)
}

export function fileLanguage(name: string) {
  const lower = name.toLowerCase()
  if (lower === 'dockerfile') return 'Dockerfile'
  const dot = lower.lastIndexOf('.')
  return dot > 0 ? (byExtension.get(lower.slice(dot + 1)) ?? 'Text') : 'Text'
}

export function suggestedFileName(name: string, language: string) {
  if (name.includes('.')) return name
  if (language === 'Dockerfile') return 'Dockerfile'
  const extensions = Object.entries(languageExtensions).find(([key]) => key === language)?.[1]
  return name + '.' + (extensions?.[0] ?? 'txt')
}
