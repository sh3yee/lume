import type { DocumentStats } from './documentTypes'

/** 计算 Markdown 文档的字符、字数、行数和预计阅读时长。 */
export function calculateDocumentStats(text: string): DocumentStats {
  const chars = text.length
  // 一次扫描，避免为每行、每个中文字符和英文单词分配匹配数组。
  let lines = 1
  let cjkChars = 0
  let englishWords = 0
  let inWord = false
  for (let i = 0; i < chars; i++) {
    const code = text.charCodeAt(i)
    if (code === 10) lines++
    if ((code >= 0x3400 && code <= 0x4dbf) || (code >= 0x4e00 && code <= 0x9fff)) cjkChars++
    const word =
      (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
    if (word && !inWord) englishWords++
    inWord = word
  }
  const words = cjkChars + englishWords
  const readingTime = Math.max(1, Math.ceil(cjkChars / 300 + englishWords / 200))

  return { chars, words, lines, readingTime }
}
