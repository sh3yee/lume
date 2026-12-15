<script lang="ts">
import type { OpenDocument } from '@/features/documents/model/documentTypes'
const editorStates = new WeakMap<OpenDocument, EditorState>()
const scrollPositions = new WeakMap<OpenDocument, { top: number; left: number }>()
const settingsSlot = new Compartment()
const languageSlot = new Compartment()
</script>

<script setup lang="ts">
import { codePreferences as prefs } from '@/app/preferences/codePreferences'
import { resolveCodeFontFamily } from '@/app/preferences/fontFamily'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import {
  withoutBom,
  normalizeLines,
  withFormat,
  isLargeText,
  lineEnding,
} from '@/features/documents/model/textFormat'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Compartment, EditorState } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightWhitespace,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view'
import {
  undo,
  redo,
  undoDepth,
  redoDepth,
  moveLineUp,
  moveLineDown,
  deleteLine,
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  toggleComment,
  selectAll,
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands'
import {
  indentUnit,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
  bracketMatching,
} from '@codemirror/language'
import {
  openSearchPanel,
  closeSearchPanel,
  searchPanelOpen,
  findNext,
  findPrevious,
  searchKeymap,
  highlightSelectionMatches,
} from '@codemirror/search'
import CodeJumpWidget from '../overlays/CodeJumpWidget.vue'
import { codeSearch, focusSearch } from '../source/codeSearch'
import EditorContextMenu from '../overlays/EditorContextMenu.vue'
import { constrainOverlayPosition } from '../overlays/overlayPosition'
import type { ContextMenuItem } from '../overlays/contextMenuTypes'
import { pasteIntoCode, writeCodeSelection } from '../wysiwyg/codeClipboard'
import { t } from '@/app/i18n'
import { useDocument } from '@/features/documents/model/useDocument'
import { jsonHighlightStyle } from '../source/jsonHighlight'
import { codeBlockHighlightStyle } from '../extensions/code-block/theme'
import { codeLanguages } from '../source/languages'

const props = defineProps<{
  language: string
  initialEdit?: { before: string; anchor: number; origin?: { x: number; y: number } }
}>()
const host = ref<HTMLElement>()
const { activeDocument, updateDocumentContent, updateDocumentCursor } = useDocument()
const documentRecord = activeDocument.value
const content = computed(() => normalizeLines(withoutBom(documentRecord.content)))
const large = computed(() => isLargeText(documentRecord.content))
const editorStyle = computed(() => ({
  '--lume-code-editor-font': resolveCodeFontFamily(prefs.font),
  ...(prefs.fontSize > 0 ? { '--lume-code-editor-size': `${prefs.fontSize}px` } : {}),
}))
let view: EditorView | undefined

const emit = defineEmits<{ message: [text: string] }>()
const menu = ref<InstanceType<typeof EditorContextMenu>>()
const position = ref<{ x: number; y: number }>()
const groups = ref<ContextMenuItem[][]>([])
const commands: Record<string, (editor: EditorView) => boolean> = {
  undo,
  redo,
  selectAll,
  moveLineUp,
  moveLineDown,
  deleteLine,
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  toggleComment,
}

const jumpWidget = ref<InstanceType<typeof CodeJumpWidget>>()
const jumpOpen = ref(false)

function openFind(replace = false) {
  if (!view) return
  jumpOpen.value = false
  openSearchPanel(view)
  focusSearch(view, replace)
}

async function openJump() {
  if (!view) return
  closeSearchPanel(view)
  jumpOpen.value = true
  await nextTick()
  jumpWidget.value?.focus()
}

function closeJump() {
  jumpOpen.value = false
  view?.focus()
}

function handleToolShortcut(event: KeyboardEvent) {
  if (!view || view.composing || event.isComposing || event.keyCode === 229) return
  const key = event.key.toLowerCase()
  const mod = event.ctrlKey || event.metaKey
  if (mod && !event.altKey && !event.shiftKey && (key === 'f' || key === 'h')) {
    openFind(key === 'h')
  } else if (mod && event.altKey && key === 'g') {
    void openJump()
  } else if (key === 'escape' && jumpOpen.value) {
    closeJump()
  } else if (key === 'escape' && searchPanelOpen(view.state)) {
    closeSearchPanel(view)
  } else if (key === 'f3' || (mod && !event.altKey && key === 'g')) {
    jumpOpen.value = false
    if (event.shiftKey) findPrevious(view)
    else findNext(view)
  } else return
  event.preventDefault()
  event.stopPropagation()
}

function dismissMenu() {
  position.value = undefined
}

async function openMenu(event: MouseEvent) {
  if (!view || (event.target instanceof Element && event.target.closest('.cm-panels'))) return
  const { clientX: x, clientY: y } = event
  const selected = view.state.selection.ranges.some((range) => !range.empty)
  if (!selected && event.button === 2) {
    const anchor = view.posAtCoords({ x, y })
    if (anchor !== null) view.dispatch({ selection: { anchor } })
  }
  const state = view.state
  const comments = state.languageDataAt('commentTokens', state.selection.main.head).length > 0
  groups.value = [
    [
      { id: 'undo', label: t('撤销'), disabled: !undoDepth(state) },
      { id: 'redo', label: t('重做'), disabled: !redoDepth(state) },
    ],
    [
      { id: 'cut', label: t('剪切所选内容'), disabled: !selected },
      { id: 'copy', label: t('复制所选内容'), disabled: !selected },
      { id: 'paste', label: t('粘贴') },
      { id: 'selectAll', label: t('全选') },
    ],
    [
      { id: 'moveLineUp', label: t('上移行') },
      { id: 'moveLineDown', label: t('下移行') },
      { id: 'deleteLine', label: t('删除行') },
      { id: 'addCursorAbove', label: t('在上方添加光标') },
      { id: 'addCursorBelow', label: t('在下方添加光标') },
      { id: 'copyLineDown', label: t('向下复制行') },
      ...(comments ? [{ id: 'toggleComment', label: t('切换注释') }] : []),
    ],
    [
      { id: 'openSearchPanel', label: t('查找和替换') },
      { id: 'gotoLine', label: t('跳转到行') },
    ],
  ]
  position.value = { x, y }
  await nextTick()
  const bounds = menu.value?.getBounds()
  if (bounds && position.value) {
    position.value = constrainOverlayPosition({ x, y }, bounds)
    menu.value?.focusFirstItem()
  }
}

function runAction(id: string) {
  dismissMenu()
  if (!view) return
  view.focus()
  const code = { view, state: view.state }
  const current = () =>
    view === code.view &&
    activeDocument.value.id === documentRecord.id &&
    code.view.state.doc === code.state.doc &&
    code.view.state.selection.eq(code.state.selection)
  const report = (text: string) => emit('message', text)
  if (id === 'openSearchPanel') openFind(true)
  else if (id === 'gotoLine') void openJump()
  else if (id === 'paste') void pasteIntoCode(code, current, report)
  else if (id === 'copy' || id === 'cut')
    void writeCodeSelection(code, id === 'cut', current, report)
  else commands[id]?.(view)
}

defineExpose({ focus: () => view?.focus() })

function editorSettings() {
  return [
    prefs.lineNumbers ? lineNumbers() : [],
    EditorState.tabSize.of(prefs.width),
    indentUnit.of(prefs.tabs ? '\t' : ' '.repeat(prefs.width)),
    prefs.wrap ? EditorView.lineWrapping : [],
    prefs.activeLine ? [highlightActiveLine(), highlightActiveLineGutter()] : [],
    prefs.autoClose ? [closeBrackets(), keymap.of(closeBracketsKeymap)] : [],
    large.value
      ? []
      : [
          prefs.brackets ? bracketMatching() : [],
          prefs.whitespace ? highlightWhitespace() : [],
          highlightSelectionMatches(),
          foldGutter({
            markerDOM(open) {
              const marker = document.createElement('span')
              marker.className = 'fold-marker'
              marker.dataset.open = String(open)
              marker.title = open ? t('折叠此行') : t('展开此行')
              marker.setAttribute('aria-label', marker.title)
              return marker
            },
          }),
        ],
  ]
}
watch([prefs, large], () => view?.dispatch({ effects: settingsSlot.reconfigure(editorSettings()) }))
async function loadLanguage() {
  if (large.value) {
    view?.dispatch({ effects: languageSlot.reconfigure([]) })
    return
  }
  const name = props.language
  const language = codeLanguages.find((item) => item.name === name)
  const support = language
    ? await language.load().catch(() => {
        if (view && name === props.language) emit('message', t('语言加载失败，已暂停语法高亮。'))
        return []
      })
    : []
  if (large.value || name !== props.language) return
  const style = name === 'JSON' ? jsonHighlightStyle : codeBlockHighlightStyle
  view?.dispatch({ effects: languageSlot.reconfigure([support, syntaxHighlighting(style)]) })
}
onMounted(() => {
  window.addEventListener('pointerdown', dismissMenu)
  window.addEventListener('resize', dismissMenu)
  window.addEventListener('blur', dismissMenu)

  const cached = editorStates.get(documentRecord)
  const state =
    !props.initialEdit && cached && cached.sliceDoc() === content.value
      ? cached
      : EditorState.create({
          doc: props.initialEdit?.before ?? content.value,
          extensions: [
            languageSlot.of([]),
            settingsSlot.of(editorSettings()),
            history(),
            drawSelection(),
            rectangularSelection(),
            EditorState.allowMultipleSelections.of(true),
            codeSearch,

            keymap.of([
              ...searchKeymap,
              ...historyKeymap,
              ...foldKeymap,
              ...defaultKeymap,
              indentWithTab,
            ]),
            EditorView.updateListener.of((update) => {
              if (update.docChanged) {
                const next = update.state.sliceDoc()
                if (next !== normalizeLines(withoutBom(documentRecord.content))) {
                  documentRecord.lineEnding = lineEnding(documentRecord) === '\r\n' ? '\r\n' : '\n'
                  updateDocumentContent(documentRecord.id, withFormat(next, documentRecord))
                }
              }
              if (update.selectionSet || update.docChanged) {
                const head = update.state.selection.main.head
                const line = update.state.doc.lineAt(head)
                updateDocumentCursor(documentRecord.id, line.number, head - line.from + 1)
              }
            }),
          ],
        })
  view = new EditorView({ parent: host.value, state })
  if (props.initialEdit) {
    const text = content.value
    const anchor = normalizeLines(
      withoutBom(documentRecord.content.slice(0, props.initialEdit.anchor)),
    ).length
    view.dispatch({
      changes: { from: 0, to: state.doc.length, insert: text },
      selection: { anchor },
    })
    void loadLanguage()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const origin = props.initialEdit.origin
      const start = view.coordsAtPos(0)
      const dx = origin && start ? Math.max(-18, Math.min(18, origin.x - start.left)) : 0
      const dy = origin && start ? Math.max(-10, Math.min(10, origin.y - start.top)) : 0
      const timing = { duration: 180, easing: 'cubic-bezier(.2,.75,.25,1)' }
      view.dom.animate(
        [
          { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0.78 },
          { transform: 'none', opacity: 1 },
        ],
        timing,
      )
      view.dom.querySelector('.cm-gutters')?.animate([{ opacity: 0 }, { opacity: 1 }], timing)
    }
    return
  }
  if (state === cached) {
    view.dispatch({ effects: settingsSlot.reconfigure(editorSettings()) })
    const pos = scrollPositions.get(documentRecord)
    if (pos) view.scrollDOM.scrollTo(pos.left, pos.top)
  }
  const cursor = documentRecord.cursor
  const line = state.doc.line(Math.min(Math.max(cursor.line, 1), state.doc.lines))
  const anchor = Math.min(line.to, line.from + Math.max(0, cursor.column - 1))
  if (state.selection.main.head !== anchor)
    view.dispatch({ selection: { anchor }, scrollIntoView: true })
  void loadLanguage()
})
watch([() => props.language, large], loadLanguage)
watch(content, (value) => {
  if (view && view.state.sliceDoc() !== value)
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', dismissMenu)
  window.removeEventListener('resize', dismissMenu)
  window.removeEventListener('blur', dismissMenu)
  if (view)
    scrollPositions.set(documentRecord, {
      top: view.scrollDOM.scrollTop,
      left: view.scrollDOM.scrollLeft,
    })
  if (view) closeSearchPanel(view)
  if (view) editorStates.set(documentRecord, view.state)
  view?.destroy()
  view = undefined
})
</script>

<template>
  <section
    class="text-editor"
    :style="editorStyle"
    @keydown.capture="handleToolShortcut"
    @scroll.capture="dismissMenu"
  >
    <div ref="host" class="code-host" @contextmenu.capture.stop.prevent="openMenu" />
    <CodeJumpWidget v-if="jumpOpen && view" ref="jumpWidget" :view="view" @close="closeJump" />
  </section>
  <Teleport to="body">
    <EditorContextMenu
      v-if="position"
      ref="menu"
      :groups="groups"
      :position="position"
      @close="runAction('close')"
      @action="runAction"
    />
  </Teleport>
</template>
<style scoped>
.text-editor {
  position: relative;
  container-type: inline-size;
  --lume-code-keyword: #6950a3;
  --lume-code-definition: #365589;
  --lume-code-string: #246b59;
  --editor-type-size: var(
    --lume-code-editor-size,
    max(12px, calc(var(--lume-writing-font-size, 16px) * 0.94))
  );
  --editor-leading: calc(var(--editor-type-size) * var(--lume-writing-line-height, 1.65));
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: var(--lume-text-primary);
}
:root[data-theme='dark'] .text-editor {
  --lume-code-keyword: #c7a8ef;
  --lume-code-definition: #9ebff0;
  --lume-code-string: #92ceaf;
}
.code-host,
.text-editor :deep(.cm-editor) {
  height: 100%;
  font-size: var(--editor-type-size);
}
.text-editor :deep(.cm-scroller) {
  overflow: auto;
  line-height: var(--editor-leading);
  font-family: var(
    --lume-code-editor-font,
    'Cascadia Mono',
    var(--lume-font-mono, Consolas, monospace)
  );
}
.text-editor :deep(.cm-editor:not(:has(.cm-lineNumbers)) .cm-content) {
  padding-inline-start: 14px;
}
.text-editor :deep(.cm-editor .cm-panels-top:has(.code-search)) {
  position: absolute;
  inset: 0 0 auto;
  z-index: var(--lume-z-raised);
  border: 0;
  background: transparent;
  overflow: visible;
}
.text-editor :deep(.cm-editor .cm-searchMatch) {
  background: color-mix(in srgb, #ffbe32 33%, transparent);
  border-radius: 2px;
}
.text-editor :deep(.cm-editor .cm-searchMatch-selected) {
  background: color-mix(in srgb, var(--lume-accent-default) 22%, transparent);
  outline: 1px solid var(--lume-accent-default);
}
.text-editor :deep(.cm-gutters) {
  color: var(--lume-text-secondary);
  background: var(--lume-pane-bg);
}
.text-editor :deep(.cm-content) {
  padding-block: 12px 16px;
  caret-color: var(--lume-accent-default);
}
.text-editor :deep(.cm-line) {
  padding-inline: 2px 0;
}
.text-editor :deep(.cm-cursor) {
  border-left-color: var(--lume-accent-default);
}
.text-editor :deep(.cm-editor .cm-selectionLayer .cm-selectionBackground) {
  background-color: var(--lume-accent-subtle);
}
.text-editor
  :deep(.cm-editor.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground) {
  background-color: color-mix(in srgb, var(--lume-accent-default) 16%, transparent);
}
.text-editor :deep(.cm-matchingBracket) {
  background: var(--lume-accent-subtle);
  border-radius: 3px;
  color: var(--lume-accent-default);
}
.text-editor :deep(.cm-gutters) {
  color: var(--lume-text-tertiary);
  border: 0;
}
.text-editor :deep(.cm-lineNumbers .cm-gutterElement) {
  min-width: 3ch;
  padding-inline: 10px 1px;
  font-size: max(11px, calc(var(--editor-type-size) * 0.87));
  line-height: var(--editor-leading);
  font-variant-numeric: tabular-nums;
}
.text-editor :deep(.cm-activeLine),
.text-editor :deep(.cm-activeLineGutter) {
  background: transparent;
}
.text-editor :deep(.cm-focused:not(:has(.cm-selectionBackground)) .cm-activeLine),
.text-editor :deep(.cm-focused:not(:has(.cm-selectionBackground)) .cm-activeLineGutter) {
  background: color-mix(in srgb, var(--lume-accent-default) 4%, transparent);
}
.text-editor :deep(.cm-focused .cm-lineNumbers .cm-activeLineGutter) {
  color: var(--lume-accent-default);
  box-shadow: inset 2px 0 color-mix(in srgb, var(--lume-accent-default) 65%, transparent);
}
.text-editor :deep(.fold-marker) {
  display: inline-grid;
  width: 14px;
  padding: 0;
  height: 16px;
  vertical-align: middle;
  place-items: center;
  color: var(--lume-accent-default);
  border-radius: 4px;
  cursor: pointer;
}
.text-editor :deep(.fold-marker::before) {
  position: relative;
  top: -2px;
  content: '';
  width: 6px;
  height: 6px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateX(-1px) rotate(-45deg);
}
.text-editor :deep(.fold-marker[data-open='true']::before) {
  transform: translateY(-1px) rotate(45deg);
}
.text-editor :deep(.fold-marker:hover),
.text-editor :deep(.cm-foldPlaceholder) {
  color: var(--lume-accent-default);
  background: var(--lume-accent-subtle);
}
.text-editor :deep(.cm-foldPlaceholder) {
  padding-inline: 4px;
  border: 0;
  border-radius: 4px;
}
.text-editor :deep(.cm-focused) {
  outline: none;
}
</style>
