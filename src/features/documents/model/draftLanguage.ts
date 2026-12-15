// 仅检测未命名草稿和剪贴板内容，限制样本长度以避免逐键扫描全文。
export function detectDraftLanguage(content: string) {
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
