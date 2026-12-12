import extensions from './text-extensions.txt?raw'

export const textExtensions = extensions.trim().split(/\s+/)

export function isTextPath(path: string) {
  return textExtensions.includes(path.split('.').at(-1)?.toLowerCase() ?? '')
}
