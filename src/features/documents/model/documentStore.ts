/**
 * documentStore - 文档内存状态
 *
 * 管理打开文档、活动标签、内容、光标和关闭流程；文件 IO 与会话存储由外部模块负责。
 */
import { isLargeText } from './textFormat'
import { refreshFileMode } from './documentMode'
import { computed, ref } from 'vue'
import { calculateDocumentStats } from './documentStats'
import { flushDocumentEdits } from './documentEditorSync'
import { isSameDocumentPath } from './documentPath'
import type {
  CursorPosition,
  DocumentDropPosition,
  DocumentKind,
  DocumentReuseCandidate,
  DocumentSession,
  DocumentStats,
  OpenDocument,
  StartupDocument,
} from './documentTypes'

export const WELCOME_DOCUMENT_NAME = '欢迎使用 Lume.md'
const OLD_WELCOME_CONTENT = `# 欢迎使用 Lume

Lume 是一款面向个人创作与本地知识管理的桌面 Markdown 编辑器。

## 功能特性

- ✏️ **实时编辑** — 左侧编辑，右侧即时预览
- 📝 **Markdown 渲染** — 支持完整 Markdown 语法
- 🎨 **双主题** — 亮色 / 暗色一键切换
- 📁 **本地知识管理** — 基于文件系统的工作区

## 快速开始

直接在左侧编辑区输入 Markdown 内容，右侧预览区会实时渲染。

> 提示：试试修改这段文字，看看右侧预览的变化！

### 代码示例

\`\`\`typescript
function greet(name: string): string {
  return \`Hello, \${name}!\`
}

console.log(greet('Lume'))
\`\`\`

### 列表示例

1. 有序列表项一
2. 有序列表项二
3. 有序列表项三

- 无序列表项 A
- 无序列表项 B
- 无序列表项 C

---

开始你的创作之旅吧！
`

export const WELCOME_DOCUMENT_CONTENT = OLD_WELCOME_CONTENT.replace(
  '左侧编辑，右侧即时预览',
  '在所见即所得和源码视图间切换',
)
  .replace(
    '直接在左侧编辑区输入 Markdown 内容，右侧预览区会实时渲染。',
    '直接输入 Markdown，或在状态栏选择代码语言。',
  )
  .replace('试试修改这段文字，看看右侧预览的变化！', '试试修改这段文字，或切换到源码视图。')

// 只匹配旧版编辑器写回内置欢迎页的确定格式，不规整用户草稿。
const NORMALIZED_WELCOME_CONTENT = OLD_WELCOME_CONTENT.replace(/^- /gm, '* ').replace(
  /\n---\n/,
  '\n***\n',
)
const LEGACY_NORMALIZED_WELCOME_CONTENT = NORMALIZED_WELCOME_CONTENT.replace(
  /^(\* .+)\n(?=\* )/gm,
  '$1\n\n',
)

let documentSequence = 0
const UNTITLED_NAME_PATTERN = /^new (\d+)$/i
const LEGACY_UNTITLED_NAMES = new Set(['未命名文档', 'Untitled document'])

function nextUntitledDocumentName(existingDocuments: readonly OpenDocument[] = []) {
  const usedNumbers = new Set<number>()
  for (const document of existingDocuments) {
    const match = document.name.match(UNTITLED_NAME_PATTERN)
    if (match) usedNumbers.add(Number(match[1]))
  }
  let index = 1
  while (usedNumbers.has(index)) index += 1
  return `new ${index}`
}

function createDocumentRecord(
  kind: DocumentKind,
  content = '',
  name?: string,
  path: string | null = null,
  existingDocuments: readonly OpenDocument[] = [],
): OpenDocument {
  documentSequence += 1
  return {
    id: `document-${documentSequence}`,
    kind,
    name: name ?? nextUntitledDocumentName(existingDocuments),
    path,
    content,
    savedContent: content,
    isDirty: false,
    cursor: { line: 1, column: 1 },
  }
}

const documents = ref<OpenDocument[]>([createDocumentRecord('placeholder')])
const activeDocumentId = ref(documents.value[0].id)
const pendingCloseDocument = ref<OpenDocument | null>(null)
const pendingCloseDocumentIds: string[] = []
const legacyWelcomeDocuments = new Map<string, string>()
const documentEditRevisions = new Map<string, number>()
let closeQueueCompletion: ((completed: boolean) => void) | null = null
let sessionHydrated = false

function syncDocumentSequence() {
  documentSequence = documents.value.reduce((maximum, document) => {
    const sequence = Number(document.id.match(/^document-(\d+)$/)?.[1] ?? 0)
    return Math.max(maximum, sequence)
  }, documentSequence)
}

/** 使用外部 Repository 恢复的快照初始化 Store，仅首次调用生效。 */
function hydrateDocumentSession(session: DocumentSession | null) {
  if (sessionHydrated) return
  sessionHydrated = true
  if (!session) return
  documents.value = session.documents
  syncDocumentSequence()
  for (const document of documents.value) {
    const legacyDocument = document.kind === undefined
    if (
      document.path === null &&
      document.name === WELCOME_DOCUMENT_NAME &&
      (legacyDocument || document.kind === 'welcome')
    ) {
      // 仅记录待核对的旧内容，精确匹配内置欢迎页后才修复。
      legacyWelcomeDocuments.set(document.id, document.content)
    }
    if (document.path !== null) {
      document.kind = 'file'
    } else if (legacyDocument) {
      if (
        document.name === WELCOME_DOCUMENT_NAME &&
        (document.content === WELCOME_DOCUMENT_CONTENT ||
          document.savedContent === WELCOME_DOCUMENT_CONTENT)
      ) {
        document.kind = 'welcome'
      } else if (
        !document.isDirty &&
        document.content === '' &&
        (document.savedContent === undefined || document.savedContent === '') &&
        (LEGACY_UNTITLED_NAMES.has(document.name) || UNTITLED_NAME_PATTERN.test(document.name))
      ) {
        document.kind = 'draft'
      }
    }
    if (document.path === null && LEGACY_UNTITLED_NAMES.has(document.name)) {
      document.name = nextUntitledDocumentName(documents.value)
    }
    if (document.savedContent === undefined) {
      if (!document.isDirty) {
        document.savedContent = document.content
      } else if (
        document.path === null &&
        document.name === WELCOME_DOCUMENT_NAME &&
        (legacyDocument || document.kind === 'welcome')
      ) {
        // 旧欢迎页可恢复内置基准，未知草稿继续保留未保存状态。
        document.savedContent = WELCOME_DOCUMENT_CONTENT
      }
    }
    if (document.savedContent !== undefined) {
      document.isDirty = document.content !== document.savedContent
    }
    // 会话恢复不依赖编辑器模式，双击文件时也能立即复用未编辑欢迎页。
    restoreWelcomeDocumentBaseline(document.id, OLD_WELCOME_CONTENT)
    restoreWelcomeDocumentBaseline(document.id, NORMALIZED_WELCOME_CONTENT)
    restoreWelcomeDocumentBaseline(document.id, LEGACY_NORMALIZED_WELCOME_CONTENT)
  }
  // 启动介绍只展示一次；真正编辑过的内容仍按普通草稿恢复。
  documents.value = documents.value.filter((document) => {
    if (document.path !== null || document.isDirty || document.content !== document.savedContent)
      return true
    if (
      (document.kind === 'welcome' && document.content === WELCOME_DOCUMENT_CONTENT) ||
      document.kind === 'release-notes'
    ) {
      legacyWelcomeDocuments.delete(document.id)
      return false
    }
    return true
  })
  if (documents.value.length === 0) documents.value.push(createDocumentRecord('placeholder'))
  activeDocumentId.value = documents.value.some(
    (document) => document.id === session.activeDocumentId,
  )
    ? session.activeDocumentId
    : documents.value[0].id
}

/** 仅修复内置欢迎页的格式化写回，不清除真正编辑过的内容或保存基准。 */
function restoreWelcomeDocumentBaseline(id: string, normalizedWelcomeContent: string) {
  const document = documents.value.find((item) => item.id === id)
  if (
    !document ||
    document.path !== null ||
    document.kind === 'file' ||
    document.name !== WELCOME_DOCUMENT_NAME
  )
    return false
  if (legacyWelcomeDocuments.get(id) !== document.content) return false
  if (
    document.content !== WELCOME_DOCUMENT_CONTENT &&
    document.content !== normalizedWelcomeContent
  )
    return false

  if (
    document.savedContent !== undefined &&
    document.savedContent !== WELCOME_DOCUMENT_CONTENT &&
    document.savedContent !== normalizedWelcomeContent
  )
    return false
  legacyWelcomeDocuments.delete(id)
  if (
    document.content === WELCOME_DOCUMENT_CONTENT &&
    document.savedContent === WELCOME_DOCUMENT_CONTENT &&
    !document.isDirty &&
    document.kind === 'welcome'
  )
    return false

  document.content = WELCOME_DOCUMENT_CONTENT
  document.savedContent = WELCOME_DOCUMENT_CONTENT
  document.isDirty = false
  document.kind = 'welcome'
  return true
}

const activeDocument = computed(
  () =>
    documents.value.find((document) => document.id === activeDocumentId.value) ??
    documents.value[0],
)

const content = computed<string>({
  get: () => activeDocument.value?.content ?? '',
  set: (text) => {
    if (!activeDocument.value || activeDocument.value.content === text) return
    updateDocumentContent(activeDocument.value.id, text)
  },
})

const cursor = computed<CursorPosition>(
  () => activeDocument.value?.cursor ?? { line: 1, column: 1 },
)
const stats = computed<DocumentStats>(() => calculateDocumentStats(content.value))

function updateCursor(line: number, column: number) {
  const doc = activeDocument.value
  if (doc && (doc.cursor.line !== line || doc.cursor.column !== column)) doc.cursor = { line, column }
}

function updateDocumentCursor(id: string, line: number, column: number) {
  const document = documents.value.find((item) => item.id === id)
  if (document && (document.cursor.line !== line || document.cursor.column !== column)) {
    document.cursor = { line, column }
  }
}

function updateDocumentContent(id: string, text: string, markDirty = true) {
  const document = documents.value.find((item) => item.id === id)
  if (!document || document.content === text) return false
  if (markDirty) markDocumentEdited(id)
  // 缩小大文件时保留源码视图和撤销历史。
  if (isLargeText(document.content)) document.editorView = 'source'
  document.content = text
  // 清空后允许下一段代码重新识别，保留源码编辑器以便撤销。
  if (!text && document.kind === 'draft' && document.detectedLanguage) {
    delete document.detectedLanguage
    document.editorView = 'source'
  }
  if (markDirty) document.isDirty = text !== document.savedContent
  return true
}

/** 编辑版本独立于保存状态，读取期间输入后再撤销也不能覆盖原标签。 */
const markDocumentEdited = (id: string) => {
  const document = documents.value.find((item) => item.id === id)
  if (!document) return
  documentEditRevisions.set(id, (documentEditRevisions.get(id) ?? 0) + 1)
  legacyWelcomeDocuments.delete(id)
  if (['welcome', 'release-notes', 'placeholder'].includes(document.kind ?? ''))
    document.kind = 'draft'
}

function setContent(text: string, markDirty = true) {
  if (!activeDocument.value) return
  updateDocumentContent(activeDocument.value.id, text, markDirty)
}

function newDocument() {
  const document = createDocumentRecord('draft', '', undefined, null, documents.value)
  document.editorView = 'wysiwyg'
  documents.value.push(document)
  activeDocumentId.value = document.id
  return document
}

const canReuseDocument = (document: OpenDocument | undefined) => {
  if (
    !document ||
    document.path !== null ||
    document.isDirty ||
    document.content !== document.savedContent ||
    pendingCloseDocument.value?.id === document.id ||
    pendingCloseDocumentIds.includes(document.id)
  )
    return false

  if (document.kind === 'welcome') return document.content === WELCOME_DOCUMENT_CONTENT
  if (document.kind === 'release-notes') return true
  return (document.kind === 'placeholder' || document.kind === 'draft') && document.content === ''
}

const openStartupDocument = (page: StartupDocument) => {
  const document = createDocumentRecord(page.kind, page.content, page.name)
  const placeholderIndex = documents.value.findIndex(
    (item) => item.kind === 'placeholder' && canReuseDocument(item),
  )
  if (placeholderIndex >= 0) documents.value.splice(placeholderIndex, 1, document)
  else documents.value.unshift(document)
  activeDocumentId.value = document.id
}

const getReusableDocumentCandidate = (): DocumentReuseCandidate | null => {
  flushDocumentEdits()
  const document = activeDocument.value
  if (!document) return null
  return { id: document.id, revision: documentEditRevisions.get(document.id) ?? 0 }
}

function openDocument(
  text: string,
  name: string,
  path: string | null,
  reusableDocument: DocumentReuseCandidate | null = getReusableDocumentCandidate(),
) {
  flushDocumentEdits()
  const existing = documents.value.find((document) => isSameDocumentPath(document.path, path))
  if (existing) {
    activeDocumentId.value = existing.id
    return existing
  }

  const document = createDocumentRecord('file', text, name, path)
  const reusableIndex = documents.value.findIndex(
    (item) =>
      item.id === reusableDocument?.id &&
      (documentEditRevisions.get(item.id) ?? 0) === reusableDocument.revision &&
      canReuseDocument(item),
  )
  if (reusableIndex >= 0) {
    const replacedId = documents.value[reusableIndex].id
    legacyWelcomeDocuments.delete(replacedId)
    documentEditRevisions.delete(replacedId)
    documents.value.splice(reusableIndex, 1, document)
  } else {
    documents.value.push(document)
  }
  activeDocumentId.value = document.id
  return document
}

function activateDocument(id: string) {
  if (documents.value.some((document) => document.id === id)) activeDocumentId.value = id
}

function moveDocument(sourceId: string, targetId: string, position: DocumentDropPosition) {
  if (sourceId === targetId) return false
  const sourceIndex = documents.value.findIndex((document) => document.id === sourceId)
  if (sourceIndex < 0 || !documents.value.some((document) => document.id === targetId)) return false

  const [sourceDocument] = documents.value.splice(sourceIndex, 1)
  const targetIndex = documents.value.findIndex((document) => document.id === targetId)
  documents.value.splice(position === 'after' ? targetIndex + 1 : targetIndex, 0, sourceDocument)
  return true
}

function closeDocument(id: string) {
  const index = documents.value.findIndex((document) => document.id === id)
  if (index < 0) return
  const wasActive = activeDocumentId.value === id
  legacyWelcomeDocuments.delete(id)
  documentEditRevisions.delete(id)
  documents.value.splice(index, 1)

  if (documents.value.length === 0) {
    const document = createDocumentRecord('placeholder')
    documents.value.push(document)
    activeDocumentId.value = document.id
  } else if (wasActive) {
    activeDocumentId.value = documents.value[Math.min(index, documents.value.length - 1)].id
  }
}

function finishCloseQueue(completed: boolean) {
  const completion = closeQueueCompletion
  closeQueueCompletion = null
  completion?.(completed)
}

function processCloseDocumentQueue() {
  while (pendingCloseDocumentIds.length > 0) {
    const id = pendingCloseDocumentIds.shift()!
    const document = documents.value.find((item) => item.id === id)
    if (!document) continue
    if (document.isDirty) {
      pendingCloseDocument.value = document
      return false
    }
    closeDocument(id)
  }

  finishCloseQueue(true)
  return true
}

function requestCloseDocuments(ids: string[], onComplete?: (completed: boolean) => void) {
  if (pendingCloseDocument.value) return false
  flushDocumentEdits()
  if (onComplete) closeQueueCompletion = onComplete

  const existingIds = new Set(documents.value.map((document) => document.id))
  const queuedIds = new Set(pendingCloseDocumentIds)
  for (const id of ids) {
    if (existingIds.has(id) && !queuedIds.has(id)) {
      pendingCloseDocumentIds.push(id)
      queuedIds.add(id)
    }
  }
  return processCloseDocumentQueue()
}

function requestCloseDocument(id: string) {
  return requestCloseDocuments([id])
}

function confirmCloseDocument() {
  const document = pendingCloseDocument.value
  if (!document) return
  pendingCloseDocument.value = null
  closeDocument(document.id)
  processCloseDocumentQueue()
}

function cancelCloseDocument() {
  pendingCloseDocument.value = null
  pendingCloseDocumentIds.length = 0
  finishCloseQueue(false)
}

function updateActiveDocument(metadata: Partial<Pick<OpenDocument, 'name' | 'path' | 'isDirty'>>) {
  if (activeDocument.value) updateDocumentMetadata(activeDocument.value.id, metadata)
}

function updateDocumentMetadata(
  id: string,
  metadata: Partial<Pick<OpenDocument, 'name' | 'path' | 'isDirty'>>,
) {
  const document = documents.value.find((item) => item.id === id)
  if (!document) return false
  if (metadata.name) refreshFileMode(document, metadata.name)
  Object.assign(document, metadata)
  if (document.path !== null) document.kind = 'file'
  if (metadata.isDirty === false) document.savedContent = document.content
  return true
}

/** 保存只确认提交的快照，不能清除等待 IO 时产生的新编辑。 */
const completeDocumentSave = (
  id: string,
  sourceContent: string,
  saved: { content: string; name: string; path: string | null },
) => {
  const document = documents.value.find((item) => item.id === id)
  if (!document) return
  if (document.content === sourceContent) document.content = saved.content
  refreshFileMode(document, saved.name)
  document.name = saved.name
  document.path = saved.path
  document.kind = 'file'
  document.savedContent = saved.content
  document.isDirty = document.content !== saved.content
}

/** 获取可由外部 Repository 持久化的文档会话快照。 */
function getDocumentSessionSnapshot(): DocumentSession {
  return {
    version: 1,
    activeDocumentId: activeDocumentId.value,
    documents: documents.value,
  }
}

export function useDocumentStore() {
  return {
    documents,
    activeDocumentId,
    activeDocument,
    pendingCloseDocument,
    content,
    cursor,
    stats,
    updateCursor,
    updateDocumentCursor,
    updateDocumentContent,
    markDocumentEdited,
    setContent,
    newDocument,
    openStartupDocument,
    getReusableDocumentCandidate,
    openDocument,
    activateDocument,
    moveDocument,
    closeDocument,
    requestCloseDocument,
    requestCloseDocuments,
    confirmCloseDocument,
    cancelCloseDocument,
    updateActiveDocument,
    updateDocumentMetadata,
    completeDocumentSave,
    hydrateDocumentSession,
    restoreWelcomeDocumentBaseline,
    getDocumentSessionSnapshot,
  }
}

export type { CursorPosition, DocumentDropPosition, DocumentKind, DocumentStats, OpenDocument }
