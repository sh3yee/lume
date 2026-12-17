/**
 * useDocumentFileCommands - 文档文件业务命令
 *
 * 组合文件 Service 与 Document Store，不在 Adapter 中修改响应式状态。
 */
import { readDraft, changeDraft } from '@/features/documents/model/notebook'
import { isTauri, PlatformError } from '@/platform/tauri/client'
import { readDroppedMarkdownFile } from '@/platform/tauri/files'
import { useWorkspaceStore } from '@/features/workspace/model/workspaceStore'
import { computed } from 'vue'
import { runWorkspaceWrite } from '@/features/workspace/services/workspaceOperations'
import { useDocument } from '../../documents/model/useDocument.ts'
import { clearDocumentImageStaging } from '@/features/images/services/imageAssetService'
import { replaceMarkdownImageSources } from '@/features/images/services/markdownImageReferences'
import {
  readDroppedDocuments,
  saveDocumentFile,
  selectDocumentFile,
} from '../services/documentFileService'

export function useDocumentFileCommands() {
  const {
    activeDocument,
    newDocument,
    openDocument,
    getReusableDocumentCandidate,
    completeDocumentSave,
    updateDocumentContent,
  } = useDocument()
  const currentFileName = computed(() => activeDocument.value?.name ?? 'new 1')
  const currentFilePath = computed(() => activeDocument.value?.path ?? null)
  const isDirty = computed(() => activeDocument.value?.isDirty ?? false)

  async function openFile() {
    const reusableDocument = getReusableDocumentCandidate()
    const file = await selectDocumentFile()
    if (!file) return
    openDocument(file.content, file.name, file.path, reusableDocument)
  }

  async function openFilesFromPaths(paths: string[]) {
    const reusableDocument = getReusableDocumentCandidate()
    const { files, result } = await readDroppedDocuments(paths)
    // 整批只复用最初的候选；替换后原 ID 失效，后续文件只会追加。
    for (const file of files) openDocument(file.content, file.name, file.path, reusableDocument)
    return result
  }

  const saveFile = (saveAs = false, target = activeDocument.value) =>
    runWorkspaceWrite(() => saveFileNow(saveAs, target))

  async function saveFileNow(saveAs: boolean, document: typeof activeDocument.value) {
    if (!document) return false
    const snapshot = { ...document }
    if (isTauri() && snapshot.path && !saveAs) {
      const conflict = { documentId: snapshot.id, fileName: snapshot.name, path: snapshot.path }
      try {
        const disk = await readDroppedMarkdownFile(snapshot.path)
        if (disk.content !== snapshot.savedContent && disk.content !== snapshot.content) {
          useWorkspaceStore().setExternalConflict({ ...conflict, kind: 'modified' })
          return false
        }
      } catch (error) {
        if (!(error instanceof PlatformError && error.kind === 'NotFound')) throw error
        useWorkspaceStore().setExternalConflict({ ...conflict, kind: 'deleted' })
        return false
      }
    }
    const saved = await saveDocumentFile(snapshot, saveAs)
    if (!saved) return false
    if (document.content !== snapshot.content && saved.imageReplacements.size)
      updateDocumentContent(
        document.id,
        replaceMarkdownImageSources(document.content, saved.imageReplacements),
      )
    completeDocumentSave(document.id, snapshot.content, saved)
    // 并发编辑仍可能引用暂存图片，等后续完整保存成功后再清理。
    if (document.content === saved.content)
      await clearDocumentImageStaging(document.id, saved.imageReplacements, saved.content)
    return true
  }

  // 取消文件选择或写入失败时，原草稿保持归档状态。
  function saveDraftAs(id: string) {
    return runWorkspaceWrite(async () => {
      const draft = await readDraft(id)
      const saved = await saveDocumentFile(draft, true)
      if (!saved) return
      await changeDraft(id)
      await clearDocumentImageStaging(id, saved.imageReplacements, saved.content)
    })
  }

  function saveFileAs() {
    return saveFile(true)
  }

  function newFile() {
    newDocument()
  }

  return {
    currentFileName,
    currentFilePath,
    isDirty,
    openFile,
    openFilesFromPaths,
    saveFile,
    saveFileAs,
    saveDraftAs,
    newFile,
  }
}
