import type { Node } from '@milkdown/kit/prose/model'

export interface DocDiffRanges {
  oldFrom: number
  oldTo: number
  newFrom: number
  newTo: number
}

function expandToTopLevel(doc: Node, from: number, to: number): [number, number] {
  const $from = doc.resolve(from)
  const $to = doc.resolve(to)
  return [$from.depth > 0 ? $from.before(1) : from, $to.depth > 0 ? $to.after(1) : to]
}

const diffCache = new WeakMap<Node, { oldDoc: Node; diff: DocDiffRanges | null }>()

/** 计算两次不可变文档差异覆盖的顶层块范围（含属性与标记变更），同一次事务内多插件共享结果。 */
export function diffTopLevelRanges(oldDoc: Node, newDoc: Node): DocDiffRanges | null {
  if (oldDoc === newDoc) return null
  const cached = diffCache.get(newDoc)
  if (cached && cached.oldDoc === oldDoc) return cached.diff
  const start = oldDoc.content.findDiffStart(newDoc.content)
  let diff: DocDiffRanges | null
  if (start === null) {
    diff = null
  } else {
    const end = oldDoc.content.findDiffEnd(newDoc.content)
    if (!end) {
      diff = { oldFrom: 0, oldTo: oldDoc.content.size, newFrom: 0, newTo: newDoc.content.size }
    } else {
      const overlap = Math.max(0, start - end.a, start - end.b)
      const [oldFrom, oldTo] = expandToTopLevel(oldDoc, start, end.a + overlap)
      const [newFrom, newTo] = expandToTopLevel(newDoc, start, end.b + overlap)
      diff = { oldFrom, oldTo, newFrom, newTo }
    }
  }
  diffCache.set(newDoc, { oldDoc, diff })
  return diff
}

/** 统计指定范围内某类型节点数量；文本块或代码节点不会再嵌套同类型节点。 */
export function countNodeType(
  doc: Node,
  typeName: string,
  from = 0,
  to = doc.content.size,
): number {
  if (from >= to) return 0
  let count = 0
  doc.nodesBetween(from, to, (node) => {
    if (node.type.name === typeName) {
      count += 1
      if (node.isTextblock || node.type.spec.code) return false
    }
  })
  return count
}

export function hasNodeType(
  doc: Node,
  typeName: string,
  from = 0,
  to = doc.content.size,
): boolean {
  if (from >= to) return false
  let found = false
  doc.nodesBetween(from, to, (node) => {
    if (found) return false
    if (node.type.name === typeName) {
      found = true
      return false
    }
  })
  return found
}

export function updateNodeTypeCount(
  oldDoc: Node,
  newDoc: Node,
  prevCount: number,
  typeName: string,
  diff = diffTopLevelRanges(oldDoc, newDoc),
): number {
  if (!diff) return prevCount
  const removed = countNodeType(oldDoc, typeName, diff.oldFrom, diff.oldTo)
  const added = countNodeType(newDoc, typeName, diff.newFrom, diff.newTo)
  return Math.max(0, prevCount - removed + added)
}
