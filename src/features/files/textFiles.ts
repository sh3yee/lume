import extensions from './text-extensions.txt?raw'
import names from './text-names.txt?raw'
const textNames = names.toLowerCase().trim().split(/\s+/)
export const textExtensions = extensions.trim().split(/\s+/)

export function isTextPath(path: string) {
  const name = path.split(/[\\/]/).at(-1)?.toLowerCase() ?? ''
  return (
    textNames.includes(name) ||
    (name.lastIndexOf('.') > 0 && textExtensions.includes(name.split('.').at(-1) ?? ''))
  )
}

export const isMarkdownPath = (path: string) => /\.(md|markdown)$/i.test(path)
