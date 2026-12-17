<script setup lang="ts">
/**
 * WysiwygPane - 所见即所得编辑区
 *
 * 使用 Milkdown 提供 Markdown-first 的所见即所得编辑体验。
 * 编辑器负责 Markdown 快捷输入、选区、撤销历史和输入法兼容，
 * 组件只负责与 useDocument 同步 Markdown 和光标状态。
 */
import { formatMarkdown, withoutBom } from '@/features/documents/model/textFormat'
import { typedDraftCode, type DraftCodeInput } from '@/features/editor/source/plainDraft'
import { language, t } from '@/app/i18n'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check } from 'lucide-vue-next'
import { editorViewCtx, parserCtx, serializerCtx, type Editor } from '@milkdown/kit/core'
import { TextSelection } from '@milkdown/kit/prose/state'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import type { EditorView } from '@milkdown/kit/prose/view'
import { useDocument } from '@composables/useDocument'
import { WELCOME_DOCUMENT_CONTENT } from '@/features/documents/model/documentStore'
import { registerDocumentFlush } from '@/features/documents/model/documentEditorSync'
import { constrainOverlayPosition } from '@/features/editor/overlays/overlayPosition.ts'
import FindReplaceWidget from '@/features/editor/overlays/FindReplaceWidget.vue'
import EditorContextMenu from '@/features/editor/overlays/EditorContextMenu.vue'
import NodePropertiesDialog from '@/features/editor/overlays/NodePropertiesDialog.vue'
import SelectionToolbar from '@/features/editor/overlays/SelectionToolbar.vue'
import { useSelectionToolbar } from '@/features/editor/wysiwyg/useSelectionToolbar'
import { createEditorCommands } from '@/features/editor/wysiwyg/editorCommands'
import { useEditorContextMenu } from '@/features/editor/wysiwyg/useEditorContextMenu'
import { openEditorLink } from '@/features/editor/wysiwyg/editorLinks'
import {
  createWysiwygEditor,
  destroyWysiwygEditor,
  replaceEditorMarkdown,
  getPendingEditorMarkdown,
} from '@/features/editor/wysiwyg/editorLifecycle'
import { insertNativeImagePaths } from '@/features/editor/extensions/images'
import type { ImageInputAttributes } from '@/features/editor/wysiwyg/imageInput'
import { resolveSelectionContext } from '@/features/editor/wysiwyg/selectionContext'
import { chooseImageFiles } from '@/features/images/services/imageFileOperations'
import {
  getDocumentImageOptions,
  setDocumentImageMetadata,
} from '@/features/images/model/imageSettings'
import { resolveHtmlResourceUrl } from '@/platform/tauri/resources'
import { replaceEditorImageSources } from '@/features/editor/wysiwyg/imageReferences'
import { useFindReplace } from '@/features/editor/wysiwyg/useFindReplace'
import {
  importEditorImageFile,
  importEditorImagePath,
  importEditorImageSource,
  resolveEditorImageSource,
} from '@/features/images/editor/imageEditorAssets'

interface NativeImageDropDetail {
  paths: string[]
  x: number
  y: number
}

const emit = defineEmits<{
  codeInput: [input: DraftCodeInput]
}>()

const {
  activeDocument,
  content,
  documents,
  persistDocumentSession,
  updateDocumentContent,
  markDocumentEdited,
  updateDocumentCursor,
  restoreWelcomeDocumentBaseline,
  openDocument,
  getReusableDocumentCandidate,
} = useDocument()
const boundDocumentId = activeDocument.value?.id ?? null
const overlayId = boundDocumentId ?? 'lume-editor'

const editorRef = ref<HTMLDivElement | null>(null)
const findReplaceWidget = ref<{ focus: (select?: boolean) => void } | null>(null)
const contextMenu = ref<{
  focusFirstItem: () => void
  getBounds: () => DOMRect | null
} | null>(null)
const contextMenuPosition = ref({ x: 0, y: 0 })
const commandError = ref('')
const commandNotice = ref('')
const selectionToolbarRef = ref<{
  getElement: () => HTMLElement | null
  getBounds: () => DOMRect | null
  focusFirstItem: () => void
  showCopySuccess: () => void
} | null>(null)
let editor: Editor | null = null
let disposed = false
const boundRecord = activeDocument.value
let editorMarkdown = content.value
let synchronizedDoc: ProseNode | null = null
let observedDoc: ProseNode | null = null
let sourceDocument: { doc: ProseNode; markdown: string } | null = null
let commandNoticeTimer: ReturnType<typeof setTimeout> | undefined
const handleCommandSuccess = (message: string) => {
  clearTimeout(commandNoticeTimer)
  commandError.value = ''
  commandNotice.value = message
  commandNoticeTimer = setTimeout(() => {
    commandNotice.value = ''
  }, 1800)
}
const {
  context: menuContext,
  groups: contextMenuGroups,
  propertyForm,
  close: closeMenuTarget,
  closeProperties,
  prepareCommand,
  open: openMenuTarget,
  invalidate: invalidateMenuTarget,
  handleAction: handleContextAction,
  submitProperties,
  actions,
} = useEditorContextMenu({
  getEditor: () => editor,
  getCommands: () => editorCommands,
  isActive: () => !disposed && activeDocument.value?.id === boundDocumentId,
  onError: (message) => {
    commandNotice.value = ''
    commandError.value = message
  },
  onSuccess: handleCommandSuccess,
  onAfterAction: (view) => selectionControls.schedule(view),
  replaceImageSources: (replacements) => replaceImageSources(replacements),
  onOpenLink: (href) => {
    const reusableDocument = getReusableDocumentCandidate()
    return openEditorLink(href, {
      documentPath: activeDocument.value?.path ?? null,
      root: editorRef.value,
      isActive: () => !disposed && activeDocument.value?.id === boundDocumentId,
      onOpenDocument: (markdown, name, path) =>
        openDocument(markdown, name, path, reusableDocument),
    })
  },
})
const contextMenuOpen = computed(() => menuContext.value !== null)

const editorCommands = createEditorCommands({
  getEditor: () => editor,
  onBeforeCommand: prepareCommand,
  onCopy: () => selectionToolbarRef.value?.showCopySuccess(),
  onError: (message) => {
    commandNotice.value = ''
    commandError.value = message
  },
  isActive: () => !disposed && activeDocument.value?.id === boundDocumentId,
  onImageAlign(view) {
    selectionControls.schedule(view)
  },
})

const {
  activeFindMatchIndex,
  closeFindReplace,
  findMatches,
  findReplaceOpen,
  handleFindQueryInput,
  moveFindMatch,
  openFindReplace,
  replaceAllMatches,
  replaceCurrentMatch,
  syncFindMatches,
} = useFindReplace({
  closeOverlays() {
    closeContextMenu()
    selectionControls.dismiss()
  },
  focusWidget: (select) => findReplaceWidget.value?.focus(select),
  getEditor: () => editor,
})

const selectionControls = useSelectionToolbar({
  getRoot: () => editorRef.value,
  getToolbar: () => selectionToolbarRef.value,
  overlayId,
  isActive: () => !disposed && activeDocument.value?.id === boundDocumentId,
  isSuspended: () => Boolean(menuContext.value || propertyForm.value || findReplaceOpen.value),
  onAction: (id, target) => actions.execute(id, target),
  onCloseMenus: () => closeContextMenu(),
})
const { toolbar: selectionToolbar } = selectionControls

let transferringCode = false
const composing = ref(false)
let plainPaste = false
function guardPlainPaste() {
  plainPaste = true
  queueMicrotask(() => {
    plainPaste = false
  })
}

function canBecomeCode() {
  const doc = activeDocument.value
  return (
    !composing.value &&
    doc.id === boundDocumentId &&
    !doc.path &&
    (doc.kind === 'draft' || doc.kind === 'placeholder') &&
    !doc.languageOverride &&
    doc.detectedLanguage !== 'Markdown'
  )
}

function transferCode(input: DraftCodeInput) {
  if (transferringCode || !canBecomeCode()) return false
  transferringCode = true
  emit('codeInput', input)
  return true
}

const synchronizeMarkdown = (markdown: string, view: EditorView | null) => {
  if (disposed || transferringCode) return
  // 撤销回加载时的文档结构后恢复原文，避免序列化格式差异被当作未保存修改。
  const nextMarkdown =
    sourceDocument && view?.state.doc.eq(sourceDocument.doc)
      ? sourceDocument.markdown
      : formatMarkdown(markdown, boundRecord)
  if (view) synchronizedDoc = view.state.doc
  if (view) invalidateMenuTarget(view)
  editorMarkdown = nextMarkdown
  // 与代码编辑器共用会话暂存调度，避免同步写入后又被文档监听器重复写入。
  if (boundDocumentId) updateDocumentContent(boundDocumentId, nextMarkdown)
  if (findReplaceOpen.value && view) syncFindMatches(view)
}

let checkpoint: ReturnType<typeof setTimeout> | undefined
function captureScroll() {
  if (editorRef.value?.parentElement)
    boundRecord.richScrollTop = editorRef.value.parentElement.scrollTop
}
const flushPendingMarkdown = () => {
  clearTimeout(checkpoint)
  checkpoint = undefined
  captureScroll()
  if (transferringCode) return
  const markdown = getPendingEditorMarkdown(editor, synchronizedDoc)
  if (markdown === null) return
  editor?.action((ctx) => synchronizeMarkdown(markdown, ctx.get(editorViewCtx)))
}

const unregisterDocumentFlush = boundDocumentId
  ? registerDocumentFlush(boundDocumentId, flushPendingMarkdown)
  : () => {}

const insertLocalImages = async () => {
  const document = activeDocument.value
  if (!document || !editor) return
  const documentId = document.id
  const paths = await chooseImageFiles()
  if (!paths.length || disposed || activeDocument.value?.id !== documentId) return
  editor.action((ctx) => {
    void insertNativeImagePaths(
      ctx.get(editorViewCtx),
      { paths },
      {
        importPath: (path) => importEditorImagePath(path, document.path, documentId, content.value),
        isActive: () => !disposed && activeDocument.value?.id === documentId,
      },
    )
  })
}

const insertImage = () =>
  editor?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    actions.execute('insertImage', resolveSelectionContext(view.state))
  })

const replaceImageSources = (replacements: ReadonlyMap<string, string>) =>
  editor?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    replaceEditorImageSources(view, replacements)
    flushPendingMarkdown()
  })

const setImageMetadata = (key: 'typora-copy-images-to' | 'typora-root-url', value: string | null) =>
  editor?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const source = ctx.get(serializerCtx)(view.state.doc)
    const next = ctx.get(parserCtx)(setDocumentImageMetadata(source, key, value))
    if (!next) return
    const previous = view.state.doc.firstChild
    const matter = next.firstChild?.type.name === 'front_matter' ? next.firstChild : null
    const tr =
      previous?.type.name === 'front_matter'
        ? matter
          ? view.state.tr.replaceWith(0, previous.nodeSize, matter)
          : view.state.tr.delete(0, previous.nodeSize)
        : matter
          ? view.state.tr.insert(0, matter)
          : null
    if (tr?.docChanged) view.dispatch(tr)
    flushPendingMarkdown()
  })

const handleImageError = (event: Event) => {
  if (!disposed)
    commandError.value = String((event as CustomEvent<unknown>).detail ?? t('图片操作失败'))
}

defineExpose({
  flushPendingMarkdown,
  insertLocalImages,
  insertImage,
  replaceImageSources,
  setImageMetadata,
})

function closeContextMenu() {
  closeMenuTarget()
}

async function openContextMenu(event: MouseEvent) {
  if (!editor) return
  commandError.value = ''
  openMenuTarget(event)

  contextMenuPosition.value = constrainOverlayPosition(
    { x: event.clientX, y: event.clientY },
    { width: 216, height: 0 },
  )
  selectionControls.hide()
  await nextTick()

  const menuBounds = contextMenu.value?.getBounds()
  if (!menuBounds) return

  // 菜单项会随选区状态变化，必须渲染后按真实尺寸约束到窗口内。
  contextMenuPosition.value = constrainOverlayPosition(
    { x: event.clientX, y: event.clientY },
    { width: menuBounds.width, height: menuBounds.height },
  )
  await nextTick()
  contextMenu.value?.focusFirstItem()
}

function handleWindowPointerDown() {
  closeContextMenu()
}

function handleWindowResize() {
  closeContextMenu()
  selectionControls.schedule()
}

function handleWindowKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    openFindReplace(true)
    return
  }

  if (event.key !== 'Escape') return
  if (findReplaceOpen.value) {
    event.preventDefault()
    closeFindReplace()
    return
  }
  closeContextMenu()
  selectionControls.hide()
}

function handleNativeImageDrop(event: Event) {
  const detail = (event as CustomEvent<NativeImageDropDetail>).detail
  if (!detail?.paths.length) return
  editor?.action((ctx) => {
    const documentId = activeDocument.value?.id
    const documentPath = activeDocument.value?.path ?? null
    if (!documentId) return
    void insertNativeImagePaths(ctx.get(editorViewCtx), detail, {
      importPath: (path) => importEditorImagePath(path, documentPath, documentId, content.value),
      isActive: () => activeDocument.value?.id === documentId,
    })
  })
}

watch(language, () => {
  editor?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.updateState(view.state)
    selectionControls.schedule(view)
  })
})

onMounted(async () => {
  if (!editorRef.value) return

  editor = await createWysiwygEditor({
    draftPaste: { onCodePaste: transferCode, onPlainPaste: guardPlainPaste },
    root: editorRef.value,
    initialMarkdown: withoutBom(content.value),
    async importImageFile(file) {
      const documentId = activeDocument.value?.id
      if (!documentId) return null
      return importEditorImageFile(
        file,
        activeDocument.value?.path ?? null,
        documentId,
        content.value,
      )
    },
    getImageClipboardOrigin: () => {
      const document = activeDocument.value
      if (!document || document.id !== boundDocumentId) return null
      return {
        documentId: document.id,
        documentPath: document.path,
        rootUrl: getDocumentImageOptions(content.value).rootUrl,
      }
    },
    importImageSource: (src, origin) =>
      importEditorImageSource(
        src,
        activeDocument.value?.path ?? null,
        boundDocumentId ?? '',
        content.value,
        origin,
      ),
    isDocumentActive: () => activeDocument.value?.id === boundDocumentId,
    async selectImages() {
      const document = activeDocument.value
      if (!document || document.id !== boundDocumentId) return []
      const documentPath = document.path
      const isActive = () => !disposed && activeDocument.value?.id === document.id
      const paths = await chooseImageFiles()
      if (!paths.length || !isActive()) return []
      const markdown =
        editor?.action((ctx) => ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc)) ??
        content.value
      const images: ImageInputAttributes[] = []
      for (const path of paths) {
        if (!isActive()) return []
        try {
          const src = await importEditorImagePath(path, documentPath, document.id, markdown)
          if (!isActive()) return []
          const fileName = path.split(/[\\/]/).at(-1) ?? 'image'
          images.push({ src, alt: fileName.replace(/\.[^.]+$/, '') || 'image', title: '' })
        } catch (error) {
          if (!isActive()) return []
          commandError.value = error instanceof Error ? error.message : String(error)
        }
      }
      return images
    },
    onImageSelect: (view) => selectionControls.schedule(view),
    onViewUpdate(view) {
      if (!synchronizedDoc) {
        synchronizedDoc = view.state.doc
        sourceDocument = { doc: view.state.doc, markdown: editorMarkdown }
      } else if (
        editor &&
        observedDoc &&
        !view.state.doc.eq(observedDoc) &&
        activeDocument.value?.id === boundDocumentId &&
        activeDocument.value.path === null &&
        activeDocument.value.kind !== 'file' &&
        (activeDocument.value.kind === undefined ||
          activeDocument.value.kind === 'welcome' ||
          activeDocument.value.kind === 'release-notes' ||
          activeDocument.value.content === '')
      ) {
        const previousDoc = observedDoc
        const changed = editor.action((ctx) => {
          const serialize = ctx.get(serializerCtx)
          return serialize(view.state.doc) !== serialize(previousDoc)
        })
        // 在防抖写回之前记录编辑，保护读取期间输入后又撤销的草稿。
        if (changed && boundDocumentId) markDocumentEdited(boundDocumentId)
      }
      if (
        !transferringCode &&
        editor &&
        observedDoc &&
        !observedDoc.eq(view.state.doc) &&
        !view.composing &&
        !plainPaste &&
        canBecomeCode()
      ) {
        const input = typedDraftCode(observedDoc, view.state.doc, view.state.selection.head)
        if (input) transferCode(input)
      }
      if (editor && observedDoc !== view.state.doc && !checkpoint) {
        checkpoint = setTimeout(() => {
          flushPendingMarkdown()
          void persistDocumentSession()
        }, 3000)
      }
      if (editor) {
        const { anchor, head } = view.state.selection
        if (anchor !== boundRecord.richSelection?.anchor || head !== boundRecord.richSelection.head)
          boundRecord.richSelection = { anchor, head }
      }
      observedDoc = view.state.doc
      invalidateMenuTarget(view)
      selectionControls.schedule(view)
    },
    onAction: (id, target) => actions.execute(id, target),
    onMarkdownChange: synchronizeMarkdown,
    onSelectionChange(view, line, column) {
      if (view) invalidateMenuTarget(view)
      if (boundDocumentId) updateDocumentCursor(boundDocumentId, line, column)
    },
    resolveImageSource(src) {
      const currentContent =
        editor?.action((ctx) => ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc)) ??
        content.value
      return resolveEditorImageSource(
        src,
        activeDocument.value?.path ?? activeDocument.value?.originalPath ?? null,
        activeDocument.value?.id ?? '',
        currentContent,
      )
    },
    resolveHtmlSource(src) {
      const markdown =
        editor?.action((ctx) => ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc)) ??
        content.value
      return resolveHtmlResourceUrl(
        src,
        activeDocument.value?.path ?? activeDocument.value?.originalPath ?? null,
        activeDocument.value?.id ?? '',
        getDocumentImageOptions(markdown),
      )
    },
  })

  if (disposed) {
    await destroyWysiwygEditor(editor)
    editor = null
    return
  }
  if (
    boundDocumentId &&
    activeDocument.value?.id === boundDocumentId &&
    documents.value.some(
      (document) => document.path === null && (document.isDirty || document.kind === undefined),
    )
  ) {
    const normalizedWelcomeContent = editor.action((ctx) => {
      const welcomeDoc = ctx.get(parserCtx)(WELCOME_DOCUMENT_CONTENT)
      return welcomeDoc ? ctx.get(serializerCtx)(welcomeDoc) : WELCOME_DOCUMENT_CONTENT
    })
    let restoredWelcomeDocument = false
    for (const document of documents.value) {
      if (restoreWelcomeDocumentBaseline(document.id, normalizedWelcomeContent)) {
        restoredWelcomeDocument = true
      }
    }
    if (restoredWelcomeDocument) persistDocumentSession()
  }
  if (activeDocument.value?.id === boundDocumentId && content.value !== editorMarkdown) {
    editorMarkdown = content.value
    synchronizedDoc = null
    sourceDocument = null
    replaceEditorMarkdown(editor, withoutBom(content.value))
  }

  if (
    activeDocument.value.id === boundDocumentId &&
    !content.value &&
    (document.activeElement === document.body || !document.activeElement)
  )
    editor.action((ctx) => ctx.get(editorViewCtx).focus())

  const selection = boundRecord.richSelection
  if (selection)
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      const { doc, tr } = view.state
      const { anchor, head } = selection
      if (Math.min(anchor, head) >= 0 && Math.max(anchor, head) <= doc.content.size)
        view.dispatch(
          tr.setSelection(TextSelection.between(doc.resolve(anchor), doc.resolve(head))),
        )
    })
  editorRef.value?.parentElement?.addEventListener('scroll', captureScroll, { passive: true })
  if (editorRef.value?.parentElement)
    editorRef.value.parentElement.scrollTop = boundRecord.richScrollTop ?? 0
  window.addEventListener('pointerdown', handleWindowPointerDown)
  window.addEventListener('blur', handleWindowResize)
  window.addEventListener('resize', handleWindowResize)
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('lume:image-drop', handleNativeImageDrop)
  window.addEventListener('lume:image-error', handleImageError)
})

/** 打开文件或新建文档时，将外部 Markdown 更新到 Milkdown。 */
watch(
  () => activeDocument.value?.id,
  () => {
    closeContextMenu()
    closeProperties()
    selectionControls.dismiss()
  },
)

watch(content, (markdown) => {
  if (!editor || activeDocument.value?.id !== boundDocumentId || markdown === editorMarkdown) return
  editorMarkdown = markdown
  synchronizedDoc = null
  sourceDocument = null
  closeContextMenu()
  closeProperties()
  selectionControls.dismiss()
  replaceEditorMarkdown(editor, withoutBom(markdown))
})

watch(
  () => activeDocument.value?.path,
  () => {
    void nextTick(() =>
      editor?.action((ctx) =>
        ctx.get(editorViewCtx).dom.dispatchEvent(new Event('lume:image-refresh')),
      ),
    )
  },
)

onBeforeUnmount(() => {
  editorRef.value?.parentElement?.removeEventListener('scroll', captureScroll)
  captureScroll()
  // 模式或标签切换时，补齐 Milkdown 防抖回调尚未写入 Store 的编辑。
  flushPendingMarkdown()
  unregisterDocumentFlush()
  disposed = true
  clearTimeout(commandNoticeTimer)
  closeContextMenu()
  closeProperties()
  window.removeEventListener('pointerdown', handleWindowPointerDown)
  window.removeEventListener('blur', handleWindowResize)
  window.removeEventListener('resize', handleWindowResize)
  window.removeEventListener('keydown', handleWindowKeydown)
  window.removeEventListener('lume:image-drop', handleNativeImageDrop)
  window.removeEventListener('lume:image-error', handleImageError)
  void destroyWysiwygEditor(editor)
  editor = null
})
</script>

<template>
  <section class="lume-wysiwyg-pane">
    <div v-if="commandError" class="lume-wysiwyg-pane__error" role="alert">
      {{ commandError }} <button type="button" @click="commandError = ''">{{ t('关闭') }}</button>
    </div>
    <div
      ref="editorRef"
      class="lume-wysiwyg-pane__content lume-markdown-content"
      @compositionstart.capture="composing = true"
      @compositionend.capture="composing = false"
      @contextmenu.prevent="openContextMenu"
    ></div>

    <FindReplaceWidget
      v-show="findReplaceOpen"
      ref="findReplaceWidget"
      :active-index="activeFindMatchIndex"
      :match-count="findMatches.length"
      @close="closeFindReplace"
      @find="handleFindQueryInput"
      @move="moveFindMatch"
      @replace="replaceCurrentMatch"
      @replace-all="replaceAllMatches"
    />
  </section>

  <Teleport to="body">
    <div v-if="commandNotice" class="lume-wysiwyg-pane__notice" role="status" aria-live="polite">
      <Check :size="16" aria-hidden="true" />
      {{ commandNotice }}
    </div>
    <SelectionToolbar
      v-if="selectionToolbar"
      ref="selectionToolbarRef"
      :model="selectionToolbar.model"
      :position="selectionToolbar.position"
      :revision="selectionToolbar.revision"
      :overlay-id="overlayId"
      @action="selectionControls.handleAction"
      @dismiss="selectionControls.dismiss(true)"
    />

    <EditorContextMenu
      v-if="contextMenuOpen"
      ref="contextMenu"
      :groups="contextMenuGroups"
      :overlay-id="overlayId"
      :position="contextMenuPosition"
      @action="handleContextAction"
      @close="closeContextMenu"
    />
    <NodePropertiesDialog
      v-if="propertyForm"
      :form="propertyForm"
      @close="closeProperties"
      @submit="submitProperties"
    />
  </Teleport>
</template>

<style scoped>
.lume-wysiwyg-pane__notice {
  position: fixed;
  z-index: var(--lume-z-tooltip);
  bottom: 48px;
  left: 50%;
  display: flex;
  align-items: center;
  gap: var(--lume-space-2);
  max-width: calc(100vw - 32px);
  padding: var(--lume-space-2) var(--lume-space-3);
  border: 1px solid var(--lume-border-subtle);
  border-radius: var(--lume-radius-md);
  background: var(--lume-bg-overlay);
  color: var(--lume-text-primary);
  box-shadow: 0 4px 16px rgb(0 0 0 / 12%);
  font-size: var(--lume-font-size-sm);
  pointer-events: none;
  transform: translateX(-50%);
}

.lume-wysiwyg-pane__notice svg {
  flex: none;
  color: var(--lume-accent-default);
}

.lume-wysiwyg-pane__error {
  position: absolute;
  z-index: 1;
  top: var(--lume-space-3);
  left: var(--lume-space-3);
  right: var(--lume-space-3);
  padding: var(--lume-space-3);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-sm);
  background: var(--lume-bg-overlay);
  color: var(--lume-text-primary);
}
.lume-wysiwyg-pane__error button {
  float: right;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.lume-wysiwyg-pane {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--lume-panel-border);
  border-radius: var(--lume-radius-lg);
  background-color: var(--lume-pane-bg);
  box-shadow: var(--lume-shadow-xs);
  overflow-x: hidden;
  overflow-y: auto;
  min-width: 0;
  min-height: 0;
}

.lume-wysiwyg-pane__content {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  color: var(--lume-text-primary);
  caret-color: var(--lume-accent-default);
  font-family: var(--lume-writing-font, var(--lume-font-serif));
  font-size: var(--lume-writing-font-size, var(--lume-font-size-md));
  line-height: var(--lume-writing-line-height, 1.65);
}

/* Milkdown 外层保持全宽，正文维持适合阅读的居中宽度。 */
.lume-wysiwyg-pane__content :deep(.milkdown) {
  box-sizing: border-box;
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: var(--lume-preview-max-width);
  margin: 0 auto;
  padding: var(--lume-space-7) clamp(24px, 2.6vw, 40px) 0;
}

/* 移除 ProseMirror 默认焦点边框，并在文末保留舒适底部留白且不触发短文档假滚动条。 */
.lume-wysiwyg-pane__content :deep(.ProseMirror),
.lume-wysiwyg-pane__content :deep(.ProseMirror:focus),
.lume-wysiwyg-pane__content :deep(.ProseMirror-focused) {
  box-sizing: border-box;
  flex: 1 0 auto;
  width: 100%;
  padding-bottom: max(var(--lume-space-11), 8vh);
  border: none;
  outline: none;
  box-shadow: none;
}
/* WYSIWYG 编辑态保留换行、表格选区与 NodeView 专用样式。 */
.lume-wysiwyg-pane__content :deep(p) {
  white-space: pre-wrap;
}

.lume-wysiwyg-pane__content :deep(table) {
  display: block;
  width: fit-content;
  max-width: 100%;
  overflow-x: auto;
}

.lume-wysiwyg-pane__content :deep(th),
.lume-wysiwyg-pane__content :deep(td) {
  position: relative;
  min-width: 112px;
}

.lume-wysiwyg-pane__content :deep(.selectedCell::after) {
  content: '';
  position: absolute;
  inset: 0;
  background-color: var(--lume-accent-subtle);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--lume-accent-default) 35%, transparent);
  pointer-events: none;
}
.lume-wysiwyg-pane__content :deep(.lume-image-resizer) {
  position: relative;
  display: inline-block;
  box-sizing: border-box;
  width: fit-content;
  max-width: 100%;
  margin: 0;
  line-height: 0;
  vertical-align: text-bottom;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer__preview) {
  position: relative;
  display: block;
  max-width: 100%;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer__preview[hidden]) {
  display: none;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer img) {
  display: block;
  max-width: 100%;
  width: 100%;
  height: auto;
  margin: 0;
  user-select: none;
}

.lume-wysiwyg-pane__content :deep(.lume-image-standalone[data-align='auto']) {
  display: block;
  margin-right: auto;
  margin-left: auto;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer[data-align='left']) {
  display: block;
  margin-right: auto;
  margin-left: 0;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer[data-error='true']) {
  min-width: 64px;
  min-height: 28px;
  line-height: 1.5;
  outline: 1px dashed var(--lume-border-strong);
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer[data-align='center']) {
  display: block;
  margin-right: auto;
  margin-left: auto;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer[data-align='right']) {
  display: block;
  margin-right: 0;
  margin-left: auto;
}

.lume-wysiwyg-pane__content
  :deep(.lume-image-standalone[data-align='auto'] > .lume-image-resizer__preview),
.lume-wysiwyg-pane__content
  :deep(.lume-image-resizer[data-align='center'] > .lume-image-resizer__preview) {
  margin-right: auto;
  margin-left: auto;
}

.lume-wysiwyg-pane__content
  :deep(.lume-image-resizer[data-align='right'] > .lume-image-resizer__preview) {
  margin-left: auto;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer[data-path-editor='true']) {
  line-height: inherit;
  vertical-align: baseline;
}

.lume-wysiwyg-pane__content
  :deep(.lume-image-resizer[data-path-editor='true'] .lume-image-resizer__handle) {
  display: none;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer > .lume-image-path:not([hidden])) {
  display: flex;
}

.lume-wysiwyg-pane__content
  :deep(.lume-image-path:not([hidden]) + .lume-image-resizer__preview:not([hidden])) {
  margin-top: var(--lume-space-2);
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer.ProseMirror-selectednode) {
  outline: none;
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer.ProseMirror-selectednode img) {
  box-shadow: 0 0 0 2px var(--lume-accent-default);
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer + .ProseMirror-separator) {
  display: inline-block;
  width: var(--lume-space-2);
}

.lume-wysiwyg-pane__content :deep(.lume-image-resizer__handle) {
  position: absolute;
  right: -6px;
  bottom: -6px;
  width: 12px;
  height: 12px;
  border: 2px solid var(--lume-pane-bg);
  border-radius: 3px;
  background-color: var(--lume-accent-default);
  box-shadow: var(--lume-shadow-sm);
  cursor: nwse-resize;
  touch-action: none;
  opacity: 0;
  pointer-events: none;
}

.lume-wysiwyg-pane__content
  :deep(.ProseMirror[contenteditable='false'] .lume-image-resizer__handle) {
  display: none;
}

.lume-wysiwyg-pane__content
  :deep(.lume-image-resizer.ProseMirror-selectednode .lume-image-resizer__handle) {
  opacity: 1;
  pointer-events: auto;
}

.lume-wysiwyg-pane__content :deep(.lume-search-match) {
  background-color: color-mix(in srgb, var(--lume-accent-default) 24%, transparent);
  border-radius: 2px;
}

.lume-wysiwyg-pane__content :deep(.lume-search-match--active) {
  background-color: color-mix(in srgb, var(--lume-accent-default) 48%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--lume-accent-default) 70%, transparent);
}
</style>
