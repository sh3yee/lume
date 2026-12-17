import { computed, ref, watch } from 'vue'
import { t } from '@/app/i18n'
import { archiveOnClose, retainChanges } from '@/app/preferences/sessionPreferences'
import { useDocument } from '@/features/documents/model/useDocument'
import { flushDocumentEdits } from '@/features/documents/model/documentEditorSync'
import { commitNotebook, sessionError } from '@/features/documents/model/notebook'
import { useDocumentFileCommands } from '@/features/files/commands/useDocumentFileCommands'
import { useWorkspaceStore } from '@/features/workspace/model/workspaceStore'
import { runWorkspaceWrite } from '@/features/workspace/services/workspaceOperations'
import { isTauri } from '@/platform/tauri/client'
import { openDocument } from '@/platform/tauri/files'
import { isSameDocumentPath } from '@/features/documents/model/documentPath'

export function useNotebookActions(showMessage: (message: string) => void) {
  const store = useDocument()
  const { documents, pendingCloseDocument, confirmCloseDocument, cancelCloseDocument } = store
  const workspace = useWorkspaceStore()
  const { saveFile } = useDocumentFileCommands()
  const busy = ref(false)
  const automatic = computed(
    () =>
      isTauri() && retainChanges.value && archiveOnClose.value && !pendingCloseDocument.value?.path,
  )
  const conflictDoc = computed(() =>
    documents.value.find((doc) => doc.id === workspace.externalConflict.value?.documentId),
  )
  // 外部事件入队期间，标签可能已由其他操作关闭。
  watch(
    [workspace.externalConflict, conflictDoc],
    ([conflict, doc]) => {
      if (conflict && !doc) workspace.setExternalConflict(null)
    },
    { immediate: true },
  )
  watch(sessionError, (error) => {
    if (error) showMessage(t('会话写入失败，请检查磁盘空间和权限后重试。'))
  })

  async function archive(conflict = false) {
    const doc = conflict ? conflictDoc.value : pendingCloseDocument.value
    if (!doc || busy.value) return
    busy.value = true
    try {
      await runWorkspaceWrite(async () => {
        flushDocumentEdits()
        const before = doc.content
        const ok = await commitNotebook(store.getDocumentSessionSnapshot, [doc.id], () => {
          flushDocumentEdits()
          if (doc.content !== before) {
            void store.persistDocumentSession()
            cancelCloseDocument()
            return
          }
          if (conflict) {
            workspace.setExternalConflict(null)
            if (pendingCloseDocument.value?.id === doc.id) confirmCloseDocument()
            else store.closeDocument(doc.id)
          } else confirmCloseDocument()
        })
        if (!ok) {
          cancelCloseDocument()
          showMessage(t('会话写入失败，请检查磁盘空间和权限后重试。'))
        }
      })
    } finally {
      busy.value = false
    }
  }

  watch([pendingCloseDocument, busy], ([doc, working]) => {
    if (doc && !working && automatic.value) void archive()
  })

  async function save(conflict = false) {
    const doc = conflict ? conflictDoc.value : pendingCloseDocument.value
    if (!doc || busy.value) return
    busy.value = true
    try {
      flushDocumentEdits()
      if (!(await saveFile(conflict, doc))) return
      if (conflict) workspace.setExternalConflict(null)
      else if (!doc.isDirty) confirmCloseDocument()
      await store.persistDocumentSession()
    } catch (error) {
      showMessage(t('保存失败：{0}', String(error)))
    } finally {
      busy.value = false
    }
  }

  async function relocate() {
    const doc = conflictDoc.value
    if (!doc || busy.value) return
    busy.value = true
    try {
      const file = await openDocument()
      if (!file) return
      if (
        documents.value.some((other) => other !== doc && isSameDocumentPath(other.path, file.path))
      ) {
        showMessage(t('目标文件已打开'))
        return
      }
      store.updateDocumentMetadata(doc.id, { path: file.path, name: file.name })
      if (file.content === doc.content) {
        store.updateDocumentMetadata(doc.id, { isDirty: false })
        workspace.setExternalConflict(null)
      } else {
        doc.isDirty = true
        delete doc.savedContent
        workspace.setExternalConflict({
          documentId: doc.id,
          fileName: file.name,
          path: file.path,
          kind: 'modified',
        })
      }
    } catch (error) {
      showMessage(t('读取外部版本失败：{0}', String(error)))
    } finally {
      busy.value = false
    }
  }

  return { busy, automatic, archive, save, relocate, conflictDoc }
}
