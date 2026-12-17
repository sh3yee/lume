import { ref, toRaw } from 'vue'
import { invokeCommand } from '@/platform/tauri/client'
import { clearLegacySession, parseDocumentSession, restoreDocumentSession } from './documentSession'
import type { DocumentSession, OpenDocument } from './documentTypes'
import { documentLanguage } from './documentMode'

export interface DraftSummary {
  id: string
  title: string
  updated: number
}
interface Row {
  meta: string
  content: string
  baseline: string | null
  title: string
  updated: number
}
interface Snapshot {
  meta: string
  content: string
  baseline?: string
  updated: number
}
const command = <T>(operation: Record<string, unknown>) =>
  invokeCommand<T>('lume_notebook', { operation })
export const draftsRevision = ref(0)
export const sessionError = ref('')
let previous = new Map<string, Snapshot>()
let lastView = ''
let tail = Promise.resolve()

function position({
  id,
  cursor,
  richScrollTop,
  sourceSelection,
  sourceScroll,
  richSelection,
}: OpenDocument) {
  return { id, cursor, richScrollTop, sourceSelection, sourceScroll, richSelection }
}

function decode(row: Row): OpenDocument {
  const meta = JSON.parse(row.meta)
  return {
    ...meta,
    content: row.content,
    savedContent: row.baseline ?? (meta.isDirty ? undefined : row.content),
  }
}

function titleOf(doc: OpenDocument) {
  return (
    doc.draftTitle ||
    doc.content
      .slice(0, 120)
      .split(/[\r\n]/, 1)[0]
      .replace(/^#+\s*/, '')
      .trim()
      .slice(0, 64)
      .replace(/[\uD800-\uDBFF]$/, '') ||
    doc.name
  )
}

// 仅缓存上次已提交的引用。位置独立于正文，连续输入时不重复发送磁盘基准。
async function commit(session: DocumentSession, archive: string[], viewOnly = false) {
  const docs = toRaw(session.documents)
  if (
    viewOnly &&
    !archive.length &&
    !sessionError.value &&
    previous.size === docs.length &&
    docs.every((item) => previous.get(item.id)?.content === item.content)
  ) {
    const view = JSON.stringify({
      activeDocumentId: session.activeDocumentId,
      positions: docs.map(position),
    })
    if (view === lastView) return
    await command({ type: 'commit', entries: [], removed: [], archive, view })
    lastView = view
    return
  }
  const next = new Map<string, Snapshot>()
  const entries = []
  const positions = []
  const archived = new Set(archive)
  for (const item of toRaw(session.documents)) {
    const doc = toRaw(item)
    const old = previous.get(doc.id)
    const closing = archived.has(doc.id)
    const { content, savedContent, ...metadata } = doc
    const meta = JSON.stringify(
      closing
        ? metadata
        : {
            ...metadata,
            cursor: undefined,
            richScrollTop: undefined,
            sourceSelection: undefined,
            sourceScroll: undefined,
            richSelection: undefined,
          },
    )
    const baseline = savedContent === content ? undefined : savedContent
    const updated = old && old.content === content ? old.updated : Date.now()
    if (
      !old ||
      old.content !== content ||
      old.baseline !== baseline ||
      old.meta !== meta ||
      closing
    ) {
      const reuse = !!old && old.baseline === baseline
      const fromContent = !!old && baseline === old.content
      entries.push({
        id: doc.id,
        meta,
        content: old?.content === content ? undefined : content,
        baseline: reuse || fromContent ? undefined : baseline,
        reuse,
        from_content: fromContent,
        title: titleOf(doc),
        updated,
      })
    }
    if (!closing) {
      next.set(doc.id, { meta, content, baseline, updated })
      positions.push(position(doc))
    }
  }
  const removed = [...previous.keys()].filter((id) => !next.has(id) && !archived.has(id))
  const activeDocumentId = next.has(session.activeDocumentId)
    ? session.activeDocumentId
    : positions[0]?.id
  const view = JSON.stringify({ activeDocumentId, positions })
  if (!entries.length && !removed.length && !archive.length && view === lastView) return
  await command({ type: 'commit', entries, removed, archive, view })
  previous = next
  lastView = view
  if (archive.length) draftsRevision.value++
}

// 队列轮到本次写入时再取快照，慢磁盘不会积压多份正文。
export function commitNotebook(
  snapshot: () => DocumentSession,
  archive: string[] = [],
  after?: () => void,
  viewOnly = false,
) {
  const write = tail.then(async () => {
    await commit(snapshot(), archive, viewOnly)
    sessionError.value = ''
    after?.()
  })
  tail = write.catch((error) => {
    sessionError.value = String(error)
  })
  return write.then(
    () => true,
    () => false,
  )
}

async function load() {
  const { view, entries } = await command<{ view: string | null; entries: Row[] }>({ type: 'load' })
  if (!view) {
    if (entries.length) throw new Error('notebook: missing session')
    return undefined
  }
  const { activeDocumentId, positions } = JSON.parse(view)
  const records = new Map(
    entries.map((row) => {
      const doc = decode(row)
      return [doc.id, { doc, row }]
    }),
  )
  const documents = positions.map((pos: ReturnType<typeof position>) => {
    const record = records.get(pos.id)
    if (!record) throw new Error('notebook: missing document')
    records.delete(pos.id)
    const { meta, content, baseline, updated } = record.row
    previous.set(pos.id, { meta, content, baseline: baseline ?? undefined, updated })
    return { ...record.doc, ...pos }
  })
  const session = parseDocumentSession({ version: 1, activeDocumentId, documents })
  if (records.size || (session?.documents.length ?? 0) !== documents.length)
    throw new Error('notebook: invalid session')
  lastView = view
  return session
}

export async function restoreNotebook() {
  const stored = await load()
  if (stored !== undefined) return stored
  const legacy = restoreDocumentSession(true)
  if (!legacy) return null
  await commit(legacy, [])
  const verified = await load()
  if (
    !verified ||
    verified.documents.length !== legacy.documents.length ||
    legacy.documents.some((doc, i) => {
      const restored = verified.documents[i]
      return (
        doc.id !== restored.id ||
        doc.content !== restored.content ||
        (doc.savedContent !== undefined && doc.savedContent !== restored.savedContent)
      )
    })
  )
    throw new Error('notebook: migration')
  clearLegacySession()
  return verified
}

export const listDrafts = (query: string, offset: number) =>
  command<DraftSummary[]>({ type: 'list', query, offset })
export async function changeDraft(id: string, title?: string) {
  await command({ type: title === undefined ? 'delete' : 'rename', id, title })
  draftsRevision.value++
}

// 从文件保留的草稿独立于原文件，重新打开时不会触发工作区自动写回。
export async function readDraft(id: string) {
  const row = await command<Row>({ type: 'read', id })
  const doc = decode(row)
  if (doc.id !== id || !parseDocumentSession({ version: 1, documents: [doc] }))
    throw new Error('notebook: invalid draft')
  if (doc.path) {
    doc.originalPath = doc.path
    doc.languageOverride = documentLanguage(doc)
  }
  doc.path = null
  doc.kind = 'draft'
  doc.name = doc.draftTitle = row.title
  doc.savedContent = doc.content ? '' : undefined
  doc.isDirty = true
  return doc
}
