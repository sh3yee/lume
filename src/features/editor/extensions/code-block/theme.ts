import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { codePreferences } from '@/app/preferences/codePreferences'
import { getCodeThemePreset } from '@/app/preferences/codeThemes'

/**
 * 全语义语法高亮样式，所有颜色均通过 `--lume-code-*` CSS 变量驱动，
 * 切换高亮主题或深浅外观时零重建、保留编辑与选区状态。
 */
export const codeBlockHighlightStyle = HighlightStyle.define([
  {
    tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment],
    color: 'var(--lume-code-comment)',
    fontStyle: 'italic',
  },
  {
    tag: [
      tags.keyword,
      tags.controlKeyword,
      tags.definitionKeyword,
      tags.moduleKeyword,
      tags.modifier,
      tags.operatorKeyword,
    ],
    color: 'var(--lume-code-keyword)',
  },
  {
    tag: [tags.string, tags.docString, tags.character, tags.attributeValue, tags.inserted],
    color: 'var(--lume-code-string)',
  },
  {
    tag: [
      tags.number,
      tags.integer,
      tags.float,
      tags.bool,
      tags.null,
      tags.atom,
      tags.unit,
      tags.constant(tags.variableName),
      tags.constant(tags.name),
    ],
    color: 'var(--lume-code-number)',
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.function(tags.definition(tags.variableName)),
      tags.function(tags.definition(tags.propertyName)),
      tags.definition(tags.function(tags.variableName)),
      tags.macroName,
      tags.labelName,
    ],
    color: 'var(--lume-code-definition)',
  },
  {
    tag: [
      tags.typeName,
      tags.className,
      tags.namespace,
      tags.standard(tags.typeName),
      tags.definition(tags.typeName),
      tags.definition(tags.className),
      tags.annotation,
      tags.meta,
      tags.documentMeta,
      tags.processingInstruction,
    ],
    color: 'var(--lume-code-type)',
  },
  {
    tag: [tags.propertyName, tags.definition(tags.propertyName), tags.attributeName],
    color: 'var(--lume-code-property)',
  },
  {
    tag: [
      tags.tagName,
      tags.heading,
      tags.heading1,
      tags.heading2,
      tags.heading3,
      tags.heading4,
      tags.heading5,
      tags.heading6,
      tags.deleted,
    ],
    color: 'var(--lume-code-tag)',
  },
  {
    tag: [tags.definition(tags.variableName), tags.special(tags.variableName), tags.self],
    color: 'var(--lume-code-variable)',
  },
  {
    tag: [tags.variableName, tags.name],
    color: 'var(--lume-code-text)',
  },
  {
    tag: [
      tags.operator,
      tags.derefOperator,
      tags.arithmeticOperator,
      tags.logicOperator,
      tags.bitwiseOperator,
      tags.compareOperator,
      tags.updateOperator,
      tags.definitionOperator,
      tags.typeOperator,
      tags.controlOperator,
      tags.regexp,
      tags.escape,
      tags.special(tags.string),
    ],
    color: 'var(--lume-code-operator)',
  },
  {
    tag: [
      tags.punctuation,
      tags.separator,
      tags.bracket,
      tags.angleBracket,
      tags.squareBracket,
      tags.paren,
      tags.brace,
    ],
    color: 'var(--lume-code-punctuation)',
  },
  {
    tag: tags.link,
    color: 'var(--lume-code-definition)',
    textDecoration: 'underline',
  },
  {
    tag: tags.emphasis,
    fontStyle: 'italic',
  },
  {
    tag: tags.strong,
    fontWeight: '600',
  },
  {
    tag: tags.strikethrough,
    textDecoration: 'line-through',
  },
  {
    tag: tags.invalid,
    color: 'var(--lume-code-invalid)',
  },
])

export function getCodeBlockPreviewThemes() {
  return getCodeThemePreset(codePreferences.theme).shiki
}
