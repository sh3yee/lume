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
  persistDocumentSession: (viewOnly?: boolean) => Promise<boolean>,
) {
  let sessionPersistTimer: ReturnType<typeof setTimeout> | null = null

  let pendingSince = 0
  let needsFullSave = true

  /** 合并连续输入，频繁移动光标也不让未保存内容无限期推迟。 */
  function scheduleSessionPersist() {
    const now = performance.now()
    if (sessionPersistTimer !== null) clearTimeout(sessionPersistTimer)
    else pendingSince = now
    const delay = Math.min(500, Math.max(0, 3000 - (now - pendingSince)))
    sessionPersistTimer = setTimeout(() => {
      sessionPersistTimer = null
      flushDocumentEdits()
      void persistDocumentSession(!needsFullSave)
      needsFullSave = false
    }, delay)
  }

  /** 关闭应用前同步暂存，确保最后一次输入也能恢复。 */
  function flushDocumentSession() {
    if (sessionPersistTimer) clearTimeout(sessionPersistTimer)
    sessionPersistTimer = null
    flushDocumentEdits()
    needsFullSave = false
    return persistDocumentSession()
  }

  // 只订阅发生变化的文档。光标和滚动更新不会为每个后台标签创建字段数组。
  const subscriptions = new Map<OpenDocument, () => void>()
  const stopDocuments = watch(
    () => documents.value.slice(),
    (current, prior) => {
      const open = new Set(current)
      for (const [doc, stop] of subscriptions) {
        if (!open.has(doc)) {
          stop()
          subscriptions.delete(doc)
        }
      }
      for (const doc of current) {
        if (subscriptions.has(doc)) continue
        const stopContent = watch(
          () => [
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
            doc.originalPath,
            doc.draftTitle,
          ],
          () => {
            needsFullSave = true
            scheduleSessionPersist()
          },
        )
        const stopPosition = watch(
          () => [
            doc.cursor.line,
            doc.cursor.column,
            doc.richScrollTop,
            doc.sourceSelection,
            doc.sourceScroll,
            doc.richSelection,
          ],
          scheduleSessionPersist,
        )
        subscriptions.set(doc, () => {
          stopContent()
          stopPosition()
        })
      }
      if (prior) {
        needsFullSave = true
        scheduleSessionPersist()
      }
    },
    { immediate: true },
  )

  function flushBeforeUnload() {
    void flushDocumentSession()
  }

  watch(activeDocumentId, flushBeforeUnload, { flush: 'post' })
  window.addEventListener('blur', flushBeforeUnload)
  window.addEventListener('beforeunload', flushBeforeUnload)

  onBeforeUnmount(() => {
    stopDocuments()
    subscriptions.forEach((stop) => stop())
    subscriptions.clear()
    window.removeEventListener('blur', flushBeforeUnload)
    window.removeEventListener('beforeunload', flushBeforeUnload)
    flushBeforeUnload()
  })

  return { flushDocumentSession }
}
