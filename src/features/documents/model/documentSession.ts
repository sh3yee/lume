import { toRaw } from 'vue'
import type { DocumentKind, DocumentSession, OpenDocument } from './documentTypes'

const SESSION_STORAGE_KEY = 'lume-document-session'
const VIEW_STORAGE_KEY = 'lume-document-view'
let savedRevision: string | undefined
const DOCUMENT_KINDS: DocumentKind[] = ['placeholder', 'welcome', 'release-notes', 'draft', 'file']

function isOpenDocument(document: unknown): document is OpenDocument {
  if (!document || typeof document !== 'object') return false
  const value = document as Partial<OpenDocument>
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (typeof value.path === 'string' || value.path === null) &&
    typeof value.content === 'string' &&
    (value.savedContent === undefined || typeof value.savedContent === 'string') &&
    typeof value.isDirty === 'boolean' &&
    typeof value.cursor?.line === 'number' &&
    typeof value.cursor?.column === 'number'
  )
}

/** 校验从持久化存储读取的文档会话。 */
export function parseDocumentSession(value: unknown): DocumentSession | null {
  if (!value || typeof value !== 'object') return null
  const session = value as Partial<DocumentSession>
  if (
    session.version !== 1 ||
    !Array.isArray(session.documents) ||
    session.documents.length === 0
  ) {
    return null
  }

  const documents = session.documents.filter(isOpenDocument).map<OpenDocument>((document) => ({
    ...document,
    kind:
      document.kind === undefined || DOCUMENT_KINDS.includes(document.kind)
        ? document.kind
        : 'file',
  }))
  if (documents.length === 0) return null
  const activeDocumentId =
    typeof session.activeDocumentId === 'string' &&
    documents.some((document) => document.id === session.activeDocumentId)
      ? session.activeDocumentId
      : documents[0].id

  return { version: 1, activeDocumentId, documents }
}

// 位置数据只对同一次完整快照有效，损坏或过期时仍使用正文中的位置。
function restoreView(session: DocumentSession, revision: unknown) {
  if (typeof revision !== 'string') return
  try {
    const raw = localStorage.getItem(VIEW_STORAGE_KEY)
    if (!raw) return
    const view = JSON.parse(raw)
    if (view?.revision !== revision || !Array.isArray(view.positions)) return
    if (session.documents.some((doc) => doc.id === view.activeDocumentId)) {
      session.activeDocumentId = view.activeDocumentId
    }
    session.documents.forEach((doc, index) => {
      const position = view.positions[index]
      if (position?.id !== doc.id) return
      const { line, column, richScrollTop } = position
      if (Number.isSafeInteger(line) && line > 0 && Number.isSafeInteger(column) && column > 0) {
        doc.cursor = { line, column }
      }
      if (Number.isFinite(richScrollTop) && richScrollTop >= 0) doc.richScrollTop = richScrollTop
    })
  } catch {
    // 独立的视图缓存不能影响草稿恢复。
  }
}

/** 从本地暂存区恢复上次关闭时的编辑会话。 */
export function restoreDocumentSession(strict = false): DocumentSession | null {
  try {
    const serializedSession = localStorage.getItem(SESSION_STORAGE_KEY)
    if (!serializedSession) return null
    const raw = JSON.parse(serializedSession)
    const session = parseDocumentSession(raw)
    if (
      strict &&
      (!session ||
        session.documents.length !== raw.documents.length ||
        new Set(session.documents.map((doc) => doc.id)).size !== session.documents.length)
    )
      throw new Error(SESSION_STORAGE_KEY)
    if (session) restoreView(session, raw.revision)
    return session
  } catch (error) {
    if (strict) throw error
    console.warn('恢复编辑会话失败，将使用默认文档:', error)
    return null
  }
}

export function clearLegacySession() {
  localStorage.removeItem(SESSION_STORAGE_KEY)
  localStorage.removeItem(VIEW_STORAGE_KEY)
}

/** 将编辑会话写入本地暂存区。 */
export function saveDocumentSession(session: DocumentSession, viewOnly = false) {
  if (viewOnly && savedRevision) {
    try {
      const positions = session.documents.map(({ id, cursor, richScrollTop }) => ({
        id,
        ...cursor,
        richScrollTop,
      }))
      localStorage.setItem(
        VIEW_STORAGE_KEY,
        JSON.stringify({
          revision: savedRevision,
          activeDocumentId: session.activeDocumentId,
          positions,
        }),
      )
      return true
    } catch {
      // 暂存空间不足时释放位置缓存，优先保存正文。
    }
  }
  savedRevision = undefined
  try {
    // v1 会话已支持用正文恢复未修改文档的基准。仅省略完全相同的副本，
    // 保留未保存修改的磁盘基准，不更改编辑中的响应式对象。
    const documents = toRaw(session.documents).map((item) => {
      const doc = toRaw(item)
      return !doc.isDirty && doc.savedContent === doc.content
        ? { ...doc, savedContent: undefined }
        : doc
    })
    const revision = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const serialized = JSON.stringify({ ...session, documents, revision })
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, serialized)
    } catch (error) {
      if (!localStorage.getItem(VIEW_STORAGE_KEY)) throw error
      localStorage.removeItem(VIEW_STORAGE_KEY)
      localStorage.setItem(SESSION_STORAGE_KEY, serialized)
    }
    savedRevision = revision
    return true
  } catch (error) {
    console.error('暂存编辑会话失败:', error)
    return false
  }
}
