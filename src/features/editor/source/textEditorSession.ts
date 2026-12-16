import { historyField } from '@codemirror/commands'
import { foldState } from '@codemirror/language'
import { getSearchQuery, setSearchQuery } from '@codemirror/search'
import { EditorState, StateEffect, type Extension, type Text } from '@codemirror/state'
import type { OpenDocument } from '@/features/documents/model/documentTypes'
import { hasBom, lineEnding, withoutBom } from '@/features/documents/model/textFormat'

// 后台标签只保留交互状态。content 引用文档已有字符串，不保留分行树、解析器和视图监听器。
function snapshot(content: string, state: EditorState, scroll: { top: number; left: number }) {
  return {
    content,
    scroll,
    selection: state.selection,
    history: state.field(historyField),
    folds: state.field(foldState, false),
    query: getSearchQuery(state),
  }
}

const sessions = new WeakMap<OpenDocument, ReturnType<typeof snapshot>>()

export function suspendTextEditor(
  record: OpenDocument,
  syncedContent: string,
  state: EditorState,
  scroll: { top: number; left: number },
) {
  if (record.content === syncedContent) sessions.set(record, snapshot(syncedContent, state, scroll))
}

export function resumeTextEditor(record: OpenDocument, extensions: Extension[], before?: string) {
  const saved = sessions.get(record)
  sessions.delete(record)
  // CodeMirror 可直接拆分 CRLF，不需要先生成一份 LF 全文。
  const doc = before ?? withoutBom(record.content)
  if (!saved || before !== undefined || saved.content !== record.content) {
    return { state: EditorState.create({ doc, extensions }) }
  }

  const init = [historyField.init(() => saved.history)]
  const folds = saved.folds
  if (folds?.size) init.push(foldState.init(() => folds))
  const state = EditorState.create({
    doc,
    selection: saved.selection,
    extensions: [extensions, init],
  })
  // 清除一次性初始化闭包，避免编辑期间持续引用恢复时的全文与旧历史。
  const restored = state.update({
    effects: [StateEffect.reconfigure.of(extensions), setSearchQuery.of(saved.query)],
  }).state
  return { state: restored, scroll: saved.scroll }
}

export function serializeEditorText(text: Text, record: OpenDocument) {
  const ending = lineEnding(record) === '\r\n' ? '\r\n' : '\n'
  const content = text.sliceString(0, text.length, ending)
  return { ending, content: hasBom(record.content) ? '\uFEFF' + content : content } as const
}
