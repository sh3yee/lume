import { t } from '@/app/i18n'
import { type Editor } from '@milkdown/kit/core'
import { CodeMirrorBlock, codeBlockConfig } from '@milkdown/components/code-block'
import { defaultKeymap, historyKeymap, indentWithTab } from '@codemirror/commands'
import { syntaxHighlighting } from '@codemirror/language'
import { EditorView as CodeMirrorView, keymap } from '@codemirror/view'
import { EditorState as CodeMirrorState } from '@codemirror/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import type MarkdownIt from 'markdown-it'
import { codeBlockSchema } from '@milkdown/kit/preset/commonmark'
import { $view } from '@milkdown/kit/utils'
import { codeBlockInteractionPlugin } from '../../wysiwyg/codeBlock'
import { preservedCodeSchema } from '../../wysiwyg/codeSchema'
import { getShortcutCommand } from '../../wysiwyg/editorInteraction'
import { codeBlockHighlightStyle, getCodeBlockPreviewThemes } from './theme'

import { codeLanguages } from '../../source/languages'

let highlightSequence = 0
const highlightRevisions = new WeakMap<HTMLElement, number>()

interface LazyCodeMirrorInternal {
  initializeCodeMirror: () => void
  cancelTeardown: () => void
}

interface CodeBlockObserverBucket {
  observer: IntersectionObserver
  callbacks: WeakMap<Element, () => void>
}

const codeBlockObservers = new WeakMap<Element, CodeBlockObserverBucket>()
let viewportCodeBlockObserver: CodeBlockObserverBucket | undefined

function getCodeBlockObserver(scrollRoot: Element | null): CodeBlockObserverBucket | null {
  if (typeof IntersectionObserver === 'undefined') return null
  if (scrollRoot) {
    let bucket = codeBlockObservers.get(scrollRoot)
    if (!bucket) {
      const callbacks = new WeakMap<Element, () => void>()
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) callbacks.get(entry.target)?.()
          }
        },
        { root: scrollRoot, rootMargin: '400px 0px' },
      )
      bucket = { observer, callbacks }
      codeBlockObservers.set(scrollRoot, bucket)
    }
    return bucket
  }
  if (!viewportCodeBlockObserver) {
    const callbacks = new WeakMap<Element, () => void>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) callbacks.get(entry.target)?.()
        }
      },
      { rootMargin: '400px 0px' },
    )
    viewportCodeBlockObserver = { observer, callbacks }
  }
  return viewportCodeBlockObserver
}

const createEagerCodeBlockView = (onViewUpdate?: (view: EditorView) => void) =>
  $view(codeBlockSchema.node, (ctx) => {
    const config = ctx.get(codeBlockConfig.key)
    const languageLoader = {
      getAll: () =>
        codeLanguages.map((language) => ({
          name: language.name,
          alias: language.alias,
        })),
      load: (languageName: string) => {
        const language = codeLanguages.find((item) =>
          item.alias.includes(languageName.toLowerCase()),
        )
        if (!language) return Promise.resolve(undefined)
        if (language.support) return Promise.resolve(language.support)
        return language.load()
      },
    } as unknown as ConstructorParameters<typeof CodeMirrorBlock>[3]
    return (node, view, getPos) => {
      const block = new CodeMirrorBlock(node, view, getPos, languageLoader, {
        ...config,
        get searchPlaceholder() {
          return t('搜索语言')
        },
        get noResultText() {
          return t('没有匹配的语言')
        },
        get copyText() {
          return t('复制代码')
        },
        extensions: [
          ...config.extensions,
          CodeMirrorView.updateListener.of((update) => {
            if (update.selectionSet || update.docChanged)
              queueMicrotask(() => {
                if (!view.isDestroyed) onViewUpdate?.(view)
              })
          }),
        ],
      })

      const lazyBlock = block as unknown as LazyCodeMirrorInternal
      let destroyed = false
      const ensureInitialized = () => {
        if (destroyed) return
        lazyBlock.cancelTeardown()
        lazyBlock.initializeCodeMirror()
      }

      // 绑定到编辑器实际滚动容器并预留 400px 缓冲区：视口附近即时初始化，离屏代码块按需延后。
      const scrollRoot = view.dom.closest('.lume-wysiwyg-pane')
      const bucket = getCodeBlockObserver(scrollRoot)
      if (bucket) {
        bucket.callbacks.set(block.dom, ensureInitialized)
        bucket.observer.observe(block.dom)
      } else {
        queueMicrotask(ensureInitialized)
      }
      block.dom.addEventListener('pointerdown', ensureInitialized, { capture: true })
      block.dom.addEventListener('focusin', ensureInitialized, { capture: true })

      const originalDestroy = block.destroy.bind(block)
      block.destroy = () => {
        destroyed = true
        bucket?.observer.unobserve(block.dom)
        bucket?.callbacks.delete(block.dom)
        block.dom.removeEventListener('pointerdown', ensureInitialized, { capture: true })
        block.dom.removeEventListener('focusin', ensureInitialized, { capture: true })
        originalDestroy()
      }
      return block
    }
  })

/** 注册代码块退出和空代码块转换交互。 */
export function useCodeBlockWysiwygExtension(
  editor: Editor,
  onViewUpdate?: (view: EditorView) => void,
) {
  return editor
    .config((ctx) => {
      ctx.set(codeBlockConfig.key, {
        ...ctx.get(codeBlockConfig.key),
        languages: codeLanguages,
        extensions: [
          CodeMirrorState.allowMultipleSelections.of(true),
          CodeMirrorView.domEventHandlers({
            keydown: (event) => {
              if (!getShortcutCommand(event) || event.isComposing) return false
              event.preventDefault()
              return true
            },
          }),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          syntaxHighlighting(codeBlockHighlightStyle),
        ],
        expandIcon: '',
        searchIcon: '⌕',
        clearSearchIcon: '×',
        searchPlaceholder: t('搜索语言'),
        noResultText: t('没有匹配的语言'),
        copyText: t('复制代码'),
        copyIcon: '',
        onCopy: () => {
          const button = document.activeElement
          if (!(button instanceof HTMLButtonElement) || !button.classList.contains('copy-button'))
            return

          button.textContent = t('已复制')
          button.dataset.copied = 'true'
          window.setTimeout(() => {
            button.textContent = t('复制代码')
            delete button.dataset.copied
          }, 1800)
        },
        renderLanguage: (language) => language,
      })
    })
    .use(codeBlockConfig)
    .use(preservedCodeSchema)
    .use(createEagerCodeBlockView(onViewUpdate))
    .use(codeBlockInteractionPlugin)
}

/** 将带语言标记的围栏代码块输出为可异步高亮的安全占位元素。 */
export function useCodeBlockPreviewExtension(markdown: MarkdownIt) {
  const defaultFenceRenderer = markdown.renderer.rules.fence!
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    const token = tokens[index]
    const language = token.info.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
    if (!language || language === 'mermaid') {
      return defaultFenceRenderer(tokens, index, options, env, renderer)
    }

    const source = encodeURIComponent(token.content)
    const encodedLanguage = encodeURIComponent(language)
    const fallback = markdown.utils.escapeHtml(token.content)
    return `<pre class="lume-code-block" data-code-language="${encodedLanguage}" data-code-source="${source}"><code class="language-${markdown.utils.escapeHtml(language)}">${fallback}</code></pre>`
  }
  return markdown
}

/** 按需加载 Shiki，并增强当前 Preview 中尚未高亮的代码块。 */
export async function highlightCodeBlocks(container: HTMLElement) {
  const blocks = Array.from(
    container.querySelectorAll<HTMLElement>('.lume-code-block[data-code-source]'),
  )
  if (blocks.length === 0) return

  const sequence = ++highlightSequence
  highlightRevisions.set(container, sequence)
  const { codeToHtml } = await import('shiki')

  await Promise.all(
    blocks.map(async (block) => {
      const encodedSource = block.dataset.codeSource
      const encodedLanguage = block.dataset.codeLanguage
      if (!encodedSource || !encodedLanguage) return

      try {
        const html = await codeToHtml(decodeURIComponent(encodedSource), {
          lang: decodeURIComponent(encodedLanguage),
          themes: getCodeBlockPreviewThemes(),
          defaultColor: false,
        })
        if (sequence !== highlightRevisions.get(container) || !block.isConnected) return
        const template = document.createElement('template')
        template.innerHTML = html.trim()
        const highlighted = template.content.firstElementChild
        if (!(highlighted instanceof HTMLElement)) return
        highlighted.classList.add('lume-code-block', 'lume-code-block--highlighted')
        block.replaceWith(highlighted)
      } catch {
        // 未知语言或加载失败时保留 markdown-it 的安全纯文本回退。
        block.classList.add('lume-code-block--fallback')
        block.removeAttribute('data-code-source')
      }
    }),
  )
}
