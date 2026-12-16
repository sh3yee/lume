import type { Editor } from '@milkdown/kit/core'
import { $nodeSchema, $remark } from '@milkdown/kit/utils'
import remarkFrontmatter from 'remark-frontmatter'

// Milkdown defaults remark options to {}; frontmatter requires an explicit matter definition.
export const frontMatterRemark = $remark('lumeFrontMatter', () => remarkFrontmatter, {
  type: 'yaml',
  marker: '-',
})
export const frontMatterSchema = $nodeSchema('front_matter', () => ({
  group: 'block',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,
  isolating: true,
  parseDOM: [{ tag: 'pre[data-front-matter]', preserveWhitespace: 'full' }],
  toDOM: () => [
    'pre',
    { 'data-front-matter': '', class: 'lume-front-matter', 'aria-label': 'YAML Front Matter' },
    ['code', 0],
  ],
  parseMarkdown: {
    match: (node) => node.type === 'yaml',
    runner: (state, node, type) => {
      state.openNode(type)
      if (node.value) state.addText(String(node.value))
      state.closeNode()
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'front_matter',
    runner: (state, node) => state.addNode('yaml', undefined, node.textContent),
  },
}))

export const useFrontMatterWysiwygExtension = (editor: Editor) =>
  editor.use(frontMatterRemark).use(frontMatterSchema)
