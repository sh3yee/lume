import { languageExtensions } from '@/features/files/fileLanguages'
import { LanguageDescription, LanguageSupport, StreamLanguage } from '@codemirror/language'

function describeLanguage(options: {
  name: keyof typeof languageExtensions
  alias: string[]
  filename?: RegExp
  load: () => Promise<LanguageSupport>
}) {
  return LanguageDescription.of({ ...options, extensions: languageExtensions[options.name] })
}

export const codeLanguages = [
  describeLanguage({
    name: 'Vue',
    alias: ['vue'],
    load: async () => (await import('@codemirror/lang-vue')).vue(),
  }),
  describeLanguage({
    name: 'YAML',
    alias: ['yaml', 'yml'],
    load: async () => (await import('@codemirror/lang-yaml')).yaml(),
  }),
  describeLanguage({
    name: 'XML',
    alias: ['xml'],
    load: async () => (await import('@codemirror/lang-xml')).xml(),
  }),
  describeLanguage({
    name: 'SCSS',
    alias: ['scss'],
    load: async () => (await import('@codemirror/lang-sass')).sass(),
  }),
  describeLanguage({
    name: 'TOML',
    alias: ['toml'],
    load: async () =>
      new LanguageSupport(
        StreamLanguage.define((await import('@codemirror/legacy-modes/mode/toml')).toml),
      ),
  }),
  describeLanguage({
    name: 'Shell',
    alias: ['sh', 'bash', 'zsh'],
    load: async () =>
      new LanguageSupport(
        StreamLanguage.define((await import('@codemirror/legacy-modes/mode/shell')).shell),
      ),
  }),
  describeLanguage({
    name: 'PowerShell',
    alias: ['ps1', 'psm1'],
    load: async () =>
      new LanguageSupport(
        StreamLanguage.define(
          (await import('@codemirror/legacy-modes/mode/powershell')).powerShell,
        ),
      ),
  }),
  describeLanguage({
    name: 'Dockerfile',
    alias: [],
    filename: /^dockerfile$/i,
    load: async () =>
      new LanguageSupport(
        StreamLanguage.define(
          (await import('@codemirror/legacy-modes/mode/dockerfile')).dockerFile,
        ),
      ),
  }),

  describeLanguage({
    name: 'JavaScript',
    alias: ['javascript', 'js', 'jsx'],
    load: async () => (await import('@codemirror/lang-javascript')).javascript({ jsx: true }),
  }),
  describeLanguage({
    name: 'TypeScript',
    alias: ['typescript', 'ts', 'tsx'],
    load: async () =>
      (await import('@codemirror/lang-javascript')).javascript({ jsx: true, typescript: true }),
  }),
  describeLanguage({
    name: 'HTML',
    alias: ['html', 'htm'],
    load: async () => (await import('@codemirror/lang-html')).html(),
  }),
  describeLanguage({
    name: 'CSS',
    alias: ['css'],
    load: async () => (await import('@codemirror/lang-css')).css(),
  }),
  describeLanguage({
    name: 'JSON',
    alias: ['json', 'jsonc'],
    load: async () => (await import('@codemirror/lang-json')).json(),
  }),
  describeLanguage({
    name: 'Markdown',
    alias: ['markdown', 'md'],
    load: async () => (await import('@codemirror/lang-markdown')).markdown(),
  }),
  describeLanguage({
    name: 'Python',
    alias: ['python', 'py'],
    load: async () => (await import('@codemirror/lang-python')).python(),
  }),
  describeLanguage({
    name: 'Rust',
    alias: ['rust', 'rs'],
    load: async () => (await import('@codemirror/lang-rust')).rust(),
  }),
  describeLanguage({
    name: 'Java',
    alias: ['java'],
    load: async () => (await import('@codemirror/lang-java')).java(),
  }),
  describeLanguage({
    name: 'C++',
    alias: ['c', 'cpp', 'c++', 'cc', 'cxx'],
    load: async () => (await import('@codemirror/lang-cpp')).cpp(),
  }),
  describeLanguage({
    name: 'Go',
    alias: ['go', 'golang'],
    load: async () => (await import('@codemirror/lang-go')).go(),
  }),
  describeLanguage({
    name: 'SQL',
    alias: ['sql'],
    load: async () => (await import('@codemirror/lang-sql')).sql(),
  }),
]
