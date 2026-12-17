/**
 * useDocument - 文档领域入口
 *
 * 组合纯内存 Store 与会话 Repository，对现有组件提供稳定接口。
 */
import { restoreDocumentSession, saveDocumentSession } from './documentSession'
import { useDocumentStore } from './documentStore'
import { getStartupDocument } from './startupDocument'

import { isTauri, PlatformError } from '@/platform/tauri/client'
import { readDroppedMarkdownFile } from '@/platform/tauri/files'
import { restoreTabs } from '@/app/preferences/sessionPreferences'
import { useWorkspaceStore } from '@/features/workspace/model/workspaceStore'
import { commitNotebook, draftsRevision, readDraft, restoreNotebook } from './notebook'
import { flushDocumentEdits } from './documentEditorSync'
import type { OpenDocument } from './documentTypes'

const documentStore = useDocumentStore()

async function reconcile(doc: OpenDocument, blank: boolean) {
  if (!doc.path) return
  const info = { documentId: doc.id, fileName: doc.name, path: doc.path }
  const workspace = useWorkspaceStore()
  try {
    const disk = await readDroppedMarkdownFile(doc.path)
    if (!doc.isDirty || doc.content === disk.content) {
      if (doc.content !== disk.content) {
        delete doc.lineEnding
        delete doc.sourceSelection
        delete doc.richSelection
      }
      doc.savedContent = doc.content = disk.content
      doc.isDirty = false
    } else if (!blank && disk.content !== doc.savedContent) {
      workspace.setExternalConflict({ ...info, kind: 'modified' })
    }
  } catch (error) {
    doc.isDirty = true
    delete doc.savedContent
    if (!blank)
      workspace.setExternalConflict({
        ...info,
        kind: error instanceof PlatformError && error.kind === 'NotFound' ? 'deleted' : 'modified',
      })
  }
}

export async function initializeDocumentSession() {
  const desktop = isTauri()
  const session = desktop ? await restoreNotebook() : restoreDocumentSession()
  const blank = desktop && !restoreTabs.value
  if (desktop && session) {
    // 限制同时在 IPC 中传输的文件数，避免大文件并发恢复的内存峰值。
    const files = session.documents.filter((doc) => doc.path)
    for (let i = 0; i < files.length; i += 2)
      await Promise.all(files.slice(i, i + 2).map((doc) => reconcile(doc, blank)))
    if (blank) {
      const drafts = session.documents.filter(
        (doc) => doc.isDirty || (!doc.path && doc.content && doc.kind === 'draft'),
      )
      const ids = drafts.map((doc) => doc.id)
      if (!(await commitNotebook(() => ({ ...session, documents: drafts }), ids)))
        throw new Error('notebook: archive')
    }
  }
  documentStore.hydrateDocumentSession(blank ? null : session)
  const startupDocument = getStartupDocument(session !== null)
  if (startupDocument && !blank) documentStore.openStartupDocument(startupDocument)
}

function persistDocumentSession(viewOnly = false) {
  return isTauri()
    ? commitNotebook(documentStore.getDocumentSessionSnapshot, [], undefined, viewOnly)
    : Promise.resolve(saveDocumentSession(documentStore.getDocumentSessionSnapshot(), viewOnly))
}

async function reopenDraft(id: string) {
  const doc = await readDraft(id)
  const { documents, activeDocumentId } = documentStore
  if (documents.value.some((item) => item.id === id)) return false
  flushDocumentEdits()
  const placeholder =
    documents.value.length === 1 &&
    documents.value[0].kind === 'placeholder' &&
    !documents.value[0].content
  documents.value.push(doc)
  activeDocumentId.value = doc.id
  if (placeholder) documentStore.closeDocument(documents.value[0].id)
  const ok = await persistDocumentSession()
  if (ok) draftsRevision.value++
  return ok
}

const documentModel = {
  ...documentStore,
  persistDocumentSession,
  reopenDraft,
}

export function useDocument(): typeof documentModel {
  return documentModel
}

export type {
  CursorPosition,
  DocumentDropPosition,
  DocumentStats,
  OpenDocument,
} from './documentTypes'
