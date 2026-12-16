import type { Node, ResolvedPos } from '@milkdown/kit/prose/model'

const blockStarts = new WeakMap<Node, { start: number; line: number }>()

/** 同一不可变文档的段内移动只扫描当前段。位置键能区分复用同一节点的不同段落。 */
export function selectionCursorPosition(position: ResolvedPos) {
  const { doc, parent, parentOffset } = position
  if (!parent.isTextblock) return cursorPosition(doc, position.pos)
  const start = position.start()
  let block = blockStarts.get(doc)
  if (block?.start !== start) {
    block = { start, line: cursorPosition(doc, start).line }
    blockStarts.set(doc, block)
  }
  return cursorPosition(parent, parentOffset, block.line)
}

/** 与 doc.textBetween(0, to, '\n', '\n') 一致，不拼接光标前的正文或分配行数组。 */
export function cursorPosition(doc: Node, to: number, line = 1) {
  let column = 1
  let firstBlock = true

  doc.nodesBetween(0, to, (node, pos) => {
    if (node.isText) {
      const text = node.text!
      const end = Math.min(text.length, to - pos)
      let start = 0
      for (let i = text.indexOf('\n'); i >= 0 && i < end; i = text.indexOf('\n', start)) {
        line++
        column = 1
        start = i + 1
      }
      column += end - start
      return
    }

    // 文本块和块级叶子之间插入分隔符。叶子本身（图片、硬换行等）还占一行。
    if (node.isBlock && (node.isTextblock || node.isLeaf)) {
      if (!firstBlock) {
        line++
        column = 1
      }
      firstBlock = false
    }
    if (node.isLeaf) {
      line++
      column = 1
    }
  })
  return { line, column }
}
