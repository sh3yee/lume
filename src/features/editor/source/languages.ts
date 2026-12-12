import { LanguageDescription } from '@codemirror/language'

export const codeLanguages = [
  LanguageDescription.of({
    name: 'JavaScript',
    alias: ['javascript', 'js', 'jsx'],
    extensions: ['js', 'jsx', 'mjs', 'cjs'],
    load: async () => (await import('@codemirror/lang-javascript')).javascript({ jsx: true }),
  }),
  LanguageDescription.of({
    name: 'TypeScript',
    alias: ['typescript', 'ts', 'tsx'],
    extensions: ['ts', 'tsx', 'mts', 'cts'],
    load: async () =>
      (await import('@codemirror/lang-javascript')).javascript({ jsx: true, typescript: true }),
  }),
  LanguageDescription.of({
    name: 'HTML',
    alias: ['html', 'htm'],
    extensions: ['html', 'htm'],
    load: async () => (await import('@codemirror/lang-html')).html(),
  }),
  LanguageDescription.of({
    name: 'CSS',
    alias: ['css'],
    extensions: ['css'],
    load: async () => (await import('@codemirror/lang-css')).css(),
  }),
  LanguageDescription.of({
    name: 'JSON',
    alias: ['json', 'jsonc'],
    extensions: ['json', 'jsonc'],
    load: async () => (await import('@codemirror/lang-json')).json(),
  }),
  LanguageDescription.of({
    name: 'Markdown',
    alias: ['markdown', 'md'],
    extensions: ['md', 'markdown'],
    load: async () => (await import('@codemirror/lang-markdown')).markdown(),
  }),
  LanguageDescription.of({
    name: 'Python',
    alias: ['python', 'py'],
    extensions: ['py'],
    load: async () => (await import('@codemirror/lang-python')).python(),
  }),
  LanguageDescription.of({
    name: 'Rust',
    alias: ['rust', 'rs'],
    extensions: ['rs'],
    load: async () => (await import('@codemirror/lang-rust')).rust(),
  }),
  LanguageDescription.of({
    name: 'Java',
    alias: ['java'],
    extensions: ['java'],
    load: async () => (await import('@codemirror/lang-java')).java(),
  }),
  LanguageDescription.of({
    name: 'C++',
    alias: ['c', 'cpp', 'c++', 'cc', 'cxx'],
    extensions: ['c', 'h', 'cpp', 'hpp', 'cc', 'cxx'],
    load: async () => (await import('@codemirror/lang-cpp')).cpp(),
  }),
  LanguageDescription.of({
    name: 'Go',
    alias: ['go', 'golang'],
    extensions: ['go'],
    load: async () => (await import('@codemirror/lang-go')).go(),
  }),
  LanguageDescription.of({
    name: 'SQL',
    alias: ['sql'],
    extensions: ['sql'],
    load: async () => (await import('@codemirror/lang-sql')).sql(),
  }),
]

// Prefer a known filename. Bound the sample so typing in a large log stays inexpensive.
export function detectLanguage(name: string, content: string) {
  const known = LanguageDescription.matchFilename(codeLanguages, name.toLowerCase())
  if (known) return known.name
  const sample = content.slice(0, 8192).trimStart()
  if (/^(?:#{1,6} |\x60{3}|~{3})/.test(sample)) return 'Markdown'
  if (/^[{[]/.test(sample)) {
    try {
      JSON.parse(sample)
      return 'JSON'
    } catch {
      if (/^\{\s*"[^"\n]+"\s*:/.test(sample)) return 'JSON'
    }
  }
  const signatures: [string, RegExp][] = [
    ['HTML', /^(?:<!doctype html\b|<(?:html|div|section|template|p|body|script|style)\b)/i],
    [
      'Python',
      /^(?:#![^\n]*python|\s*(?:async )?def \w+\([^\n]*\)\s*(?:->[^:]+)?\s*:|from [\w.]+ import \w+)/,
    ],
    ['Rust', /^\s*(?:(?:pub )?(?:async )?fn \w+\(|use [\w]+::)/],
    ['Go', /^(?:package \w+\s*\n|func \w+\([^\n]*\)\s*\{)/],
    ['C++', /^\s*#include\s*[<"]/],
    ['Java', /^\s*(?:public (?:final )?class |import java\.)/],
    [
      'TypeScript',
      /^\s*(?:(?:export )?(?:interface \w+\s*\{|type \w+\s*=)|(?:const|let) \w+\s*:\s*\w+\s*=)/,
    ],
    [
      'JavaScript',
      /^\s*(?:(?:export )?(?:const|let|var) \w+\s*=|(?:async )?function \w+\s*\(|console\.log\()/,
    ],
    ['SQL', /^\s*(?:select\b[\s\S]{1,300}?\bfrom\s+\w|insert into\s+\w|create table\s+\w)/i],
    ['CSS', /^\s*[.#]?[\w-]+\s*\{\s*[\w-]+\s*:/],
  ]
  return signatures.find(([, signature]) => signature.test(sample))?.[0] ?? 'Markdown'
}

export function documentLanguage(doc: {
  name: string
  content: string
  kind?: string
  languageOverride?: string
  detectedLanguage?: string
  editorView?: string
}) {
  if (doc.languageOverride) return doc.languageOverride
  const known = LanguageDescription.matchFilename(codeLanguages, doc.name.toLowerCase())
  if (known) return known.name
  if (doc.detectedLanguage) return doc.detectedLanguage
  if (doc.editorView === 'wysiwyg' || doc.kind === 'placeholder') return 'Markdown'
  return detectLanguage(doc.name, doc.content)
}
