/**
 * useDocument - 文档领域入口
 *
 * 组合纯内存 Store 与会话 Repository，对现有组件提供稳定接口。
 */
import { restoreDocumentSession, saveDocumentSession } from './documentSession'
import { useDocumentStore } from './documentStore'
import { getStartupDocument } from './startupDocument'

const documentStore = useDocumentStore()
const session = restoreDocumentSession()
documentStore.hydrateDocumentSession(session)
const startupDocument = getStartupDocument(session !== null)
if (startupDocument) documentStore.openStartupDocument(startupDocument)

function persistDocumentSession(viewOnly = false) {
  return saveDocumentSession(documentStore.getDocumentSessionSnapshot(), viewOnly)
}

const documentModel = {
  ...documentStore,
  persistDocumentSession,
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
