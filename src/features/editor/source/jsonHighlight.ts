import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

export const jsonHighlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--lume-code-definition)' },
  { tag: tags.string, color: 'var(--lume-code-string)' },
  { tag: tags.number, color: 'var(--lume-code-number)' },
  { tag: [tags.bool, tags.null], color: 'var(--lume-code-keyword)' },
])
