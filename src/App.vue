<template>
  <div
    ref="appRoot"
    class="lume-app"
    :class="{ 'lume-app--focus': focusMode }"
    :inert="
      closing ||
      busy ||
      (gitDialogOpen && !!workspacePath) ||
      !!pendingCloseDocument ||
      !!conflictDoc
    "
  >
    <TitleBar
      :sidebar-visible="sidebarVisible && !focusMode"
      :inspector-visible="inspectorVisible && !focusMode"
      :status-bar-enabled="statusBarEnabled"
      @toggle-sidebar="toggleSidebar"
      @toggle-inspector="handleToggleInspector"
      @open-command-palette="commandPalette.open"
      @save-file="saveCurrentFile()"
      @open-export="handleOpenExport"
      @open-settings="openSettings"
      @close-window="handleCloseWindow"
    >
      <template v-if="tabsEnabled && !focusMode" #documents>
        <DocumentTabs :file-drop-paths="fileDragPaths" />
      </template>
    </TitleBar>

    <div class="lume-app__body">
      <SideBar
        v-if="sidebarVisible && !focusMode"
        @open-versions="gitDialogOpen = true"
        @clone-repository="gitCloneOpen = true"
      />

      <div class="lume-app__workspace">
        <div class="lume-app__content">
          <div class="lume-app__editor-card">
            <main class="lume-app__main">
              <div v-if="activeGitConflict" class="lume-app__git-conflict">
                <p>{{ t('此文件有 Git 合并冲突，请在版本管理中解决。') }}</p>
                <button type="button" @click="openConflictWorkspace">
                  {{ t('打开版本管理') }}
                </button>
              </div>
              <WysiwygPane
                v-else-if="editorView === 'wysiwyg'"
                ref="wysiwygPaneRef"
                :key="activeDocumentId"
                @code-input="enterCode"
              />
              <TextEditor
                v-else
                :key="activeDocumentId"
                :initial-edit="initialEdit?.id === activeDocumentId ? initialEdit : undefined"
                :language="editorLanguage"
                @initial-edit-applied="initialEdit = undefined"
                @message="showMessage"
              />
            </main>
          </div>
          <DocumentInspector v-if="inspectorVisible && !focusMode" />
        </div>
      </div>
    </div>

    <StatusBar
      v-if="statusBarEnabled"
      :container="appRoot"
      :language="editorLanguage"
      :sidebar-visible="sidebarVisible && !focusMode"
      :inspector-visible="inspectorVisible && !focusMode"
      @change-language="changeLanguage"
      @change-eol="changeEol"
      @toggle-sidebar="toggleSidebar"
      @toggle-inspector="handleToggleInspector"
      @open-command-palette="commandPalette.open"
      @save-file="saveCurrentFile()"
      @open-export="handleOpenExport"
      @open-settings="openSettings"
    />
    <CommandPalette
      :key="Number(commandPalette.choosingLanguage.value)"
      :open="commandPaletteOpen"
      :items="commandPaletteItems"
      @close="closeCommandPalette"
      @select="handleCommandPaletteSelect"
    />
    <SettingsDialog
      v-if="settingsLoaded"
      :open="settingsOpen"
      :theme="themePreference"
      :resolved-theme="resolvedTheme"
      :focus-mode="focusMode"
      :writing-width="writingWidth"
      :writing-font="writingFont"
      :font-size="fontSize"
      :line-height="lineHeight"
      :tabs-enabled="tabsEnabled"
      :status-bar-enabled="statusBarEnabled"
      :interface-font="interfaceFont"
      :interface-font-size="interfaceFontSize"
      :outline-font-size="outlineFontSize"
      :git-workspace="workspacePath"
      :git-auto-push="gitAutoPushPreference"
      :git-auto-push-error="gitAutoPushError"
      @close="settingsOpen = false"
      @update:theme="themePreference = $event"
      @update:focus-mode="focusMode = $event"
      @update:writing-width="writingWidth = $event"
      @update:writing-font="writingFont = $event"
      @update:font-size="fontSize = $event"
      @update:line-height="lineHeight = $event"
      @update:tabs-enabled="tabsEnabled = $event"
      @update:status-bar-enabled="statusBarEnabled = $event"
      @update:interface-font="interfaceFont = $event"
      @update:interface-font-size="interfaceFontSize = $event"
      @update:outline-font-size="outlineFontSize = $event"
      @update:git-auto-push="updateGitAutoPushPreference"
    />
    <UnsavedChangesDialog
      v-if="pendingCloseDocument && !automatic && !externalConflict"
      :key="pendingCloseDocument.id"
      :busy="busy"
      :file-name="pendingCloseDocument.name"
      @save="save()"
      @archive="archive()"
      @cancel="cancelCloseDocument"
      @confirm="confirmCloseDocument"
    />
    <ExportDialog
      v-if="exportSnapshot"
      :document="exportSnapshot"
      @close="exportSnapshot = null"
      @exported="showMessage(t('导出成功'))"
    />
    <ExternalConflictDialog
      v-if="externalConflict && conflictDoc && !gitDialogOpen && !gitCloneOpen"
      :key="externalConflict.documentId + externalConflict.path"
      :path="externalConflict.path"
      :local="conflictDoc.content"
      :busy="busy"
      :file-name="externalConflict.fileName"
      :deleted="externalConflict.kind === 'deleted'"
      @save="save(true)"
      @archive="archive(true)"
      @relocate="relocate"
      @keep="keepLocalChanges"
      @reload="reloadConflictedDocument"
    />
    <FileDropMessage :message="fileDropMessage" @dismiss="dismissMessage" />
    <GitCloneDialog v-if="gitCloneOpen" @close="gitCloneOpen = false" />
    <GitAuthDialog v-if="isTauri()" />
    <GitDialog
      v-if="gitDialogOpen && workspacePath"
      :key="workspacePath"
      :workspace="workspacePath"
      :auto-push-revision="gitAutoPushRevision"
      @close="gitDialogOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * App.vue - 应用根组件
 *
 * 组合标题栏、文件栏、编辑区、文档信息栏和状态栏。
 * 默认采用所见即所得（WYSIWYG）模式，用户直接在渲染结果上编辑。
 */
import { t } from '@/app/i18n'
import TitleBar from '@components/TitleBar.vue'
import DocumentTabs from '@components/DocumentTabs.vue'
import SideBar from '@components/SideBar.vue'
import { isLargeText } from '@/features/documents/model/textFormat'
import {
  documentLanguage,
  documentView,
  selectLanguage,
} from '@/features/documents/model/documentMode'
import type { DraftCodeInput } from '@/features/editor/source/plainDraft'
import StatusBar from '@components/StatusBar.vue'
import CommandPalette from '@components/CommandPalette.vue'
import UnsavedChangesDialog from '@components/UnsavedChangesDialog.vue'
import FileDropMessage from '@components/FileDropMessage.vue'
import ExternalConflictDialog from '@components/ExternalConflictDialog.vue'
import GitAuthDialog from '@/features/git/components/GitAuthDialog.vue'
import { getGitConflictWorkspace } from '@/features/git/gitConflictPaths'
import { useGitAutoPush } from '@/features/git/useGitAutoPush'
import { useWorkspaceStore } from '@/features/workspace/model/workspaceStore'
import { useWorkspaceCommands } from '@/features/workspace/commands/useWorkspaceCommands'
import { isSameDocumentPath } from '@/features/documents/model/documentPath'
import {
  retainChanges,
  draftsExpanded,
  showDraftsRequest,
} from '@/app/preferences/sessionPreferences'
import { useNotebookActions } from '@/app/lifecycle/useNotebookActions'
import { flushDocumentEdits } from '@/features/documents/model/documentEditorSync'
import {
  runWorkspaceWrite,
  versionOperationActive,
} from '@/features/workspace/services/workspaceOperations'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { isTauri } from '@/platform/tauri/client'
import { useDocument } from '@composables/useDocument'
import { useFileOps } from '@composables/useFileOps'
import { useAppShortcuts } from '@/app/commands/useAppShortcuts'
import { useCommandPalette } from '@/app/commands/useCommandPalette'
import { useAppFeedback } from '@/app/feedback/useAppFeedback'
import { useDocumentSessionPersistence } from '@/app/lifecycle/useDocumentSessionPersistence'
import { useFileDrop } from '@/app/lifecycle/useFileDrop'
import { useWindowPersistence } from '@/app/lifecycle/useWindowPersistence'
import { useWorkspaceLifecycle } from '@/app/lifecycle/useWorkspaceLifecycle'
import { useInterfaceStyle } from '@/app/preferences/useInterfaceStyle'
import { useThemePreference } from '@/app/preferences/useThemePreference'
import { useWritingPreference } from '@/app/preferences/useWritingPreference'
import { useInterfacePreference } from '@/app/preferences/useInterfacePreference'
import { useTabsPreference } from '@/app/preferences/useTabsPreference'
import { useStatusBarPreference } from '@/app/preferences/useStatusBarPreference'
import { useLayoutPreference } from '@/app/preferences/useLayoutPreference'
import type { OpenDocument } from '@/features/documents/model/documentTypes'
import { provideAppUpdater } from '@/features/about/useAppUpdater'
import {
  useImageCommands,
  type ImageCommandEditor,
} from '@/features/images/editor/useImageCommands'

const GitDialog = defineAsyncComponent(() => import('@/features/git/components/GitDialog.vue'))
const GitCloneDialog = defineAsyncComponent(
  () => import('@/features/git/components/GitCloneDialog.vue'),
)
const ExportDialog = defineAsyncComponent(
  () => import('@/features/export/components/ExportDialog.vue'),
)
const DocumentInspector = defineAsyncComponent(() => import('@components/DocumentInspector.vue'))
const SettingsDialog = defineAsyncComponent(() => import('@components/SettingsDialog.vue'))
const TextEditor = defineAsyncComponent(() => import('@/features/editor/components/TextEditor.vue'))
const WysiwygPane = defineAsyncComponent(() => import('@components/WysiwygPane.vue'))

const { sidebarVisible, inspectorVisible, focusMode } = useLayoutPreference()
const wysiwygPaneRef = ref<ImageCommandEditor | null>(null)
const appRoot = ref<HTMLElement | null>(null)
const settingsOpen = ref(false)
// 首次打开时再加载，随后保留设置页的分类与关闭流程。
const settingsLoaded = ref(false)
watch(
  settingsOpen,
  (open) => {
    if (open) settingsLoaded.value = true
  },
  { once: true },
)
const gitDialogOpen = ref(false)
const gitCloneOpen = ref(false)
const { workspacePath } = useWorkspaceStore()
const {
  preference: gitAutoPushPreference,
  error: gitAutoPushError,
  revision: gitAutoPushRevision,
  updatePreference: updateGitAutoPushPreference,
} = useGitAutoPush(workspacePath)
const exportSnapshot = ref<OpenDocument | null>(null)
const { newFile, openFile, openFilesFromPaths, saveFile } = useFileOps()
const commandPalette = useCommandPalette({
  newFile,
  openFile,
  saveFile: saveCurrentFile,
  saveFileAs: () => saveCurrentFile(true),
  openExport: () => handleOpenExport(),
  openVersions: () => {
    if (workspacePath.value) gitDialogOpen.value = true
    else showMessage(t('请先打开本地工作区以管理版本'))
  },
  cloneRepository: isTauri()
    ? () => {
        gitCloneOpen.value = true
      }
    : undefined,
  toggleSidebar,
  toggleInspector: () => handleToggleInspector(),
  toggleFocusMode: () => {
    focusMode.value = !focusMode.value
  },
  canSwitchToMarkdown: () => canSwitchToMarkdown.value,
  changeLanguage,
  openSettings,
  closeActiveDocument,
  onImageCommand: (id) => imageCommands.execute(id),
})
const commandPaletteOpen = commandPalette.isOpen
const commandPaletteItems = commandPalette.items
const closeCommandPalette = commandPalette.close
const handleCommandPaletteSelect = commandPalette.handleSelect
const {
  activeDocument,
  activeDocumentId,
  cancelCloseDocument,
  confirmCloseDocument,
  documents,
  pendingCloseDocument,
  persistDocumentSession,
  requestCloseDocument,
  requestCloseDocuments,
} = useDocument()
function changeEol(value: string) {
  if (value !== '\n' && value !== '\r\n') return
  wysiwygPaneRef.value?.flushPendingMarkdown?.()
  const doc = activeDocument.value
  doc.lineEnding = value
  useDocument().updateDocumentContent(doc.id, doc.content.replace(/\r?\n/g, value))
}

function changeLanguage(language: string) {
  wysiwygPaneRef.value?.flushPendingMarkdown?.()
  selectLanguage(activeDocument.value, language)
}

const editorLanguage = computed(() => documentLanguage(activeDocument.value))
const editorView = computed(() => documentView(activeDocument.value, editorLanguage.value))
const canSwitchToMarkdown = computed(() => {
  const doc = activeDocument.value
  if (isLargeText(doc.content) || editorLanguage.value === 'Markdown') return false
  return doc.kind !== 'file' && Boolean(doc.detectedLanguage) && !doc.languageOverride
})
const initialEdit = ref<{
  id: string
  before: string
  anchor: number
  origin?: { x: number; y: number }
}>()
// 异步加载期间切换文档或退出代码模式时，丢弃过期的首笔输入信息。
watch([activeDocumentId, editorView], ([id, mode]) => {
  if (mode !== 'source' || initialEdit.value?.id !== id) initialEdit.value = undefined
})
function enterCode({ language, text, before, anchor }: DraftCodeInput) {
  const doc = activeDocument.value
  const line = document
    .querySelector('.lume-wysiwyg-pane .ProseMirror > :first-child')
    ?.getBoundingClientRect()
  initialEdit.value = { id: doc.id, before, anchor, origin: line && { x: line.left, y: line.top } }
  doc.detectedLanguage = language
  doc.editorView = 'source'
  useDocument().updateDocumentContent(doc.id, text)
}
function openLanguagePicker() {
  if (canSwitchToMarkdown.value) {
    changeLanguage('Markdown')
    return
  }
  commandPalette.openLanguages()
}
const activeGitConflict = computed(() =>
  getGitConflictWorkspace(activeDocument.value?.path ?? null),
)
const { themePreference, resolvedTheme } = useThemePreference()
useInterfaceStyle()
const { writingWidth, writingFont, fontSize, lineHeight } = useWritingPreference()
const { interfaceFont, interfaceFontSize, outlineFontSize } = useInterfacePreference()
const { tabsEnabled } = useTabsPreference()
const { statusBarEnabled } = useStatusBarPreference()
const { message: fileDropMessage, dismissMessage, showMessage, getErrorMessage } = useAppFeedback()
const imageCommands = useImageCommands({
  getEditor: () => wysiwygPaneRef.value,
  onMessage: showMessage,
})
const { externalConflict, keepLocalChanges, reloadConflictedDocument } =
  useWorkspaceLifecycle(showMessage)
const { flushDocumentSession } = useDocumentSessionPersistence(
  documents,
  activeDocumentId,
  persistDocumentSession,
)
const { busy, automatic, archive, save, relocate, conflictDoc } = useNotebookActions(showMessage)
watch(showDraftsRequest, () => {
  settingsOpen.value = false
  focusMode.value = false
  sidebarVisible.value = true
  draftsExpanded.value = true
})
const closing = ref(false)
const appUpdater = provideAppUpdater(async () => {
  wysiwygPaneRef.value?.flushPendingMarkdown?.()
  if (!(await runWorkspaceWrite(flushDocumentSession)))
    throw new Error(t('无法暂存文档，已取消安装更新。'))
})
const { fileDragPaths } = useFileDrop(editorView, openFilesFromPaths, showMessage, dismissMessage)
const workspaceCommands = useWorkspaceCommands()

const openConflictWorkspace = async () => {
  const path = activeGitConflict.value
  if (!path) return
  if (
    !isSameDocumentPath(path, workspacePath.value) &&
    !(await workspaceCommands.loadWorkspace(path))
  ) {
    showMessage(workspaceCommands.workspaceError.value ?? t('无法读取工作区'))
    return
  }
  gitDialogOpen.value = true
}

const handleOpenExport = () => {
  wysiwygPaneRef.value?.flushPendingMarkdown?.()
  if (activeDocument.value) exportSnapshot.value = { ...activeDocument.value }
}

const handleToggleInspector = () => {
  if (focusMode.value) {
    focusMode.value = false
    inspectorVisible.value = true
    return
  }
  inspectorVisible.value = !inspectorVisible.value
}

function openSettings() {
  settingsOpen.value = true
}

function toggleSidebar() {
  if (focusMode.value) {
    focusMode.value = false
    sidebarVisible.value = true
    return
  }
  sidebarVisible.value = !sidebarVisible.value
}

async function handleCloseWindow() {
  if (
    appUpdater.installing.value ||
    versionOperationActive.value ||
    closing.value ||
    busy.value ||
    pendingCloseDocument.value
  )
    return
  flushDocumentEdits()
  if (!retainChanges.value || !isTauri()) {
    if (externalConflict.value) return
    const dirty = documents.value.filter((doc) => doc.isDirty).map((doc) => doc.id)
    if (dirty.length) {
      requestCloseDocuments(dirty, (completed) => {
        if (completed) void finishClose()
      })
      return
    }
  }
  await finishClose()
}

async function finishClose() {
  closing.value = true
  try {
    if (!(await runWorkspaceWrite(flushDocumentSession))) {
      showMessage(t('会话写入失败，请检查磁盘空间和权限后重试。'))
      return
    }
    await closeApplicationWindow()
  } catch (error) {
    showMessage(t('关闭失败：{0}', getErrorMessage(error)))
  } finally {
    closing.value = false
  }
}

const { closeApplicationWindow } = useWindowPersistence(handleCloseWindow)

async function saveCurrentFile(saveAs = false) {
  try {
    wysiwygPaneRef.value?.flushPendingMarkdown?.()
    await saveFile(saveAs)
  } catch (error) {
    showMessage(t('保存失败：{0}', getErrorMessage(error)))
  }
}

/** 关闭当前标签，未保存时先向用户确认。 */
function closeActiveDocument() {
  const document = activeDocument.value
  if (!document) return
  requestCloseDocument(document.id)
}

useAppShortcuts({
  toggleSidebar,
  toggleInspector: handleToggleInspector,
  closeActiveDocument,
  newFile,
  openFile,
  openSettings,
  saveFile: saveCurrentFile,
  saveFileAs: () => saveCurrentFile(true),
  openExport: handleOpenExport,
  openCommandPalette: commandPalette.open,
  changeLanguage: openLanguagePicker,
  toggleFocusMode: () => {
    focusMode.value = !focusMode.value
  },
  insertImage: () => imageCommands.execute('insertImage'),
})
</script>

<style scoped>
.lume-app {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
  background: var(--lume-app-background, var(--lume-bg-base));
}

.lume-app > :deep(.lume-settings-select__menu) {
  z-index: var(--lume-z-overlay);
}

.lume-app__body {
  position: relative;
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

.lume-app__workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
  min-height: 0;
}

.lume-app__content {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  gap: 0;
  padding: 0;
}

.lume-app__editor-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: var(--lume-pane-bg);
  box-shadow: none;
}

.lume-app__main {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-width: 0;
  min-height: 0;
  padding: 0;
}

/* 外框由编辑面板统一绘制，标签和正文之间不再叠加卡片。 */
.lume-app__git-conflict {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--lume-space-4);
  width: 100%;
  padding: var(--lume-space-6);
  color: var(--lume-text-secondary);
}

.lume-app__git-conflict button {
  padding: var(--lume-space-2) var(--lume-space-4);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-md);
  color: var(--lume-accent-default);
  background: var(--lume-bg-surface-raised);
}

.lume-app__main :deep(.lume-wysiwyg-pane) {
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.lume-app--focus .lume-app__body {
  padding: 0;
}

.lume-app--focus .lume-app__workspace {
  max-width: 1100px;
  width: min(1100px, 100%);
  margin: 0 auto;
}

.lume-app--focus .lume-app__content {
  gap: 0;
  padding: 0;
}

.lume-app--focus .lume-app__editor-card {
  margin: 0;
}

@media (max-width: 1179px) {
  .lume-app__content > :deep(.lume-document-inspector) {
    position: absolute;
    z-index: var(--lume-z-raised);
    top: 0;
    right: 10px;
    bottom: 0;
    box-shadow: var(--lume-shadow-lg);
  }
}

@media (max-width: 899px) {
  .lume-app__body > :deep(.lume-sidebar) {
    position: absolute;
    z-index: var(--lume-z-sticky);
    inset: 0 auto 0 0;
    box-shadow: var(--lume-shadow-lg);
  }
}
</style>
