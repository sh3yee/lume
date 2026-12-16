/**
 * useDocumentSessionPersistence - 文档会话持久化调度
 *
 * 对连续编辑产生的会话写入进行防抖，并在窗口卸载前同步暂存。
 */
import { onBeforeUnmount, watch, type Ref } from 'vue'
import { flushDocumentEdits } from '@/features/documents/model/documentEditorSync'
import type { OpenDocument } from '@composables/useDocument'

export function useDocumentSessionPersistence(
  documents: Ref<OpenDocument[]>,
  activeDocumentId: Ref<string>,
  persistDocumentSession: (viewOnly?: boolean) => boolean,
) {
  let sessionPersistTimer: ReturnType<typeof setTimeout> | null = null

  let pendingSince = 0
  let needsFullSave = true

  /** 合并连续输入，频繁移动光标也不让未保存内容无限期推迟。 */
  function scheduleSessionPersist() {
    const now = performance.now()
    if (sessionPersistTimer !== null) clearTimeout(sessionPersistTimer)
    else pendingSince = now
    const delay = Math.min(300, Math.max(0, 1200 - (now - pendingSince)))
    sessionPersistTimer = setTimeout(() => {
      sessionPersistTimer = null
      const saved = persistDocumentSession(!needsFullSave)
      needsFullSave = !saved
    }, delay)
  }

  /** 关闭应用前同步暂存，确保最后一次输入也能恢复。 */
  function flushDocumentSession() {
    if (sessionPersistTimer) clearTimeout(sessionPersistTimer)
    sessionPersistTimer = null
    const saved = persistDocumentSession()
    needsFullSave = !saved
    return saved
  }

  // 光标移动不遍历正文属性。任何正文、元数据或标签顺序变化都优先完整保存。
  const stopSessionWatch = watch(
    () =>
      documents.value.map((doc) => [
        doc.id,
        doc.kind,
        doc.name,
        doc.path,
        doc.content,
        doc.savedContent,
        doc.isDirty,
        doc.languageOverride,
        doc.detectedLanguage,
        doc.editorView,
        doc.lineEnding,
      ]),
    () => {
      needsFullSave = true
      scheduleSessionPersist()
    },
  )
  const stopViewWatch = watch(
    [
      activeDocumentId,
      () => documents.value.map((doc) => [doc.cursor.line, doc.cursor.column, doc.richScrollTop]),
    ],
    scheduleSessionPersist,
  )

  function flushBeforeUnload() {
    flushDocumentEdits()
    flushDocumentSession()
  }

  window.addEventListener('beforeunload', flushBeforeUnload)

  onBeforeUnmount(() => {
    stopSessionWatch()
    stopViewWatch()
    window.removeEventListener('beforeunload', flushBeforeUnload)
    flushBeforeUnload()
  })

  return { flushDocumentSession }
}
