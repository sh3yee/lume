<script setup lang="ts">
/**
 * SettingsDialog - 苹果风格分组偏好设置弹窗
 *
 * 将设置按 常规 / 外观 / 排版 / Markdown / 代码编辑 / 图片 / Git / 快捷键 / 关于
 * 拆分为独立子面板，适配标准模式与液态玻璃模式。
 */
import { t } from '@/app/i18n'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Braces,
  Code2,
  GitBranch,
  Image,
  Info,
  Keyboard,
  Palette,
  SlidersHorizontal,
  Type,
  X,
} from 'lucide-vue-next'
import ImageSettingsPanel from '@/features/images/components/ImageSettingsPanel.vue'
import type { GitAutoPushPreference } from '@/features/git/useGitAutoPush'
import AboutSettingsPanel from '@/features/about/AboutSettingsPanel.vue'
import { useAppUpdater } from '@/features/about/useAppUpdater'
import type { WritingFont } from '@/app/preferences/useWritingPreference'
import type { ResolvedTheme, ThemePreference } from '@/app/preferences/useThemePreference'
import type { FontPreference } from '@/app/preferences/fontFamily'
import { useSystemFonts, type FontOption } from '@/app/preferences/useSystemFonts'
import { codePreferences } from '@/app/preferences/codePreferences'
import { isTauri } from '@/platform/tauri/client'
import { useShortcutPreference } from '@/app/preferences/useShortcutPreference'
import GeneralSettingsPanel from './settings/GeneralSettingsPanel.vue'
import AppearanceSettingsPanel from './settings/AppearanceSettingsPanel.vue'
import TypographySettingsPanel from './settings/TypographySettingsPanel.vue'
import MarkdownSettingsPanel from './settings/MarkdownSettingsPanel.vue'
import CodeSettingsPanel from './settings/CodeSettingsPanel.vue'
import GitSettingsPanel from './settings/GitSettingsPanel.vue'
import ShortcutSettings from './ShortcutSettings.vue'

type WritingWidth = 'compact' | 'comfortable' | 'wide'
type SettingsCategory =
  | 'general'
  | 'appearance'
  | 'typography'
  | 'markdown'
  | 'code'
  | 'images'
  | 'git'
  | 'shortcuts'
  | 'about'

const props = defineProps<{
  open: boolean
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  focusMode: boolean
  writingWidth: WritingWidth
  writingFont: WritingFont
  fontSize: number
  lineHeight: number
  tabsEnabled: boolean
  statusBarEnabled: boolean
  interfaceFont: FontPreference
  interfaceFontSize: number
  outlineFontSize: number
  gitWorkspace: string | null
  gitAutoPush: GitAutoPushPreference
  gitAutoPushError: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'update:theme', value: ThemePreference): void
  (e: 'update:focus-mode', value: boolean): void
  (e: 'update:writing-width', value: WritingWidth): void
  (e: 'update:writing-font', value: WritingFont): void
  (e: 'update:font-size', value: number): void
  (e: 'update:line-height', value: number): void
  (e: 'update:tabs-enabled', value: boolean): void
  (e: 'update:status-bar-enabled', value: boolean): void
  (e: 'update:interface-font', value: FontPreference): void
  (e: 'update:interface-font-size', value: number): void
  (e: 'update:outline-font-size', value: number): void
  (e: 'update:git-auto-push', value: GitAutoPushPreference): void
}>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const contentRef = ref<HTMLDivElement | null>(null)
const activeCategory = ref<SettingsCategory>('general')
const { installing } = useAppUpdater()
const { getShortcutHint } = useShortcutPreference()
const {
  options: systemFontOptions,
  loading: fontsLoading,
  error: fontsError,
  ensureLoaded: ensureFontsLoaded,
} = useSystemFonts()

const categoryMeta = computed<
  Array<{ id: SettingsCategory; label: string; icon: typeof SlidersHorizontal }>
>(() => [
  { id: 'general', label: t('常规'), icon: SlidersHorizontal },
  { id: 'appearance', label: t('外观'), icon: Palette },
  { id: 'typography', label: t('排版'), icon: Type },
  { id: 'markdown', label: 'Markdown', icon: Braces },
  { id: 'code', label: t('代码编辑'), icon: Code2 },
  { id: 'images', label: t('图片'), icon: Image },
  ...(isTauri() ? [{ id: 'git' as const, label: 'Git', icon: GitBranch }] : []),
  { id: 'shortcuts', label: t('快捷键'), icon: Keyboard },
  { id: 'about', label: t('关于'), icon: Info },
])

const activeCategoryLabel = computed(
  () => categoryMeta.value.find((category) => category.id === activeCategory.value)?.label ?? '',
)

const fontOptions = computed(() => {
  const options = [...systemFontOptions.value]
  // 保留已保存或手动输入的字体，字体列表尚未读取时也能正确回显。
  for (const value of [props.writingFont, props.interfaceFont, codePreferences.font]) {
    if (!value.startsWith('local:') || options.some((option) => option.value === value)) continue
    options.push({ value, label: value.slice(6) })
  }
  return options satisfies FontOption[]
})

const fontStatus = computed(() => {
  if (fontsError.value) return fontsError.value
  return fontsLoading.value ? t('正在加载字体…') : ''
})

watch(activeCategory, () => {
  if (contentRef.value) contentRef.value.scrollTop = 0
})

watch(
  () => props.open,
  (open) => {
    if (open && isTauri()) void ensureFontsLoaded()
  },
  { immediate: true },
)

watch(
  () => props.open,
  (open) => {
    const dialog = dialogRef.value
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  },
)

function handleCancel(event: Event) {
  event.preventDefault()
  if (installing.value) return
  emit('close')
}

function handleBackdropClick(event: MouseEvent) {
  if (installing.value) return
  if (event.target === dialogRef.value) emit('close')
}

onMounted(() => {
  if (props.open) dialogRef.value?.showModal()
})

onBeforeUnmount(() => dialogRef.value?.close())
</script>

<template>
  <dialog
    ref="dialogRef"
    class="lume-settings"
    aria-labelledby="settings-title"
    @cancel="handleCancel"
    @click="handleBackdropClick"
    @close="emit('close')"
    @contextmenu.prevent
  >
    <div class="lume-settings__panel">
      <header class="lume-settings__header">
        <h2 id="settings-title" class="lume-settings__title">
          <span class="lume-settings__title-label">{{ t('偏好设置') }}</span>
          <span class="lume-settings__title-separator" aria-hidden="true">/</span>
          <span class="lume-settings__current-category">{{ activeCategoryLabel }}</span>
        </h2>
        <button
          class="lume-settings__close"
          type="button"
          :aria-label="t('关闭设置')"
          :disabled="installing"
          @click="emit('close')"
        >
          <X :size="16" :stroke-width="1.75" />
        </button>
      </header>

      <div class="lume-settings__body">
        <nav class="lume-settings__sidebar" :aria-label="t('设置分类')">
          <button
            v-for="category in categoryMeta"
            :key="category.id"
            type="button"
            class="lume-settings__nav-item"
            :class="{ 'lume-settings__nav-item--active': activeCategory === category.id }"
            :aria-current="activeCategory === category.id ? 'page' : undefined"
            @click="activeCategory = category.id"
          >
            <component :is="category.icon" :size="15" :stroke-width="1.75" />
            <span>{{ category.label }}</span>
          </button>
        </nav>

        <div v-if="open" ref="contentRef" class="lume-settings__content">
          <GeneralSettingsPanel
            v-if="activeCategory === 'general'"
            :container="dialogRef"
            :tabs-enabled="tabsEnabled"
            :status-bar-enabled="statusBarEnabled"
            :focus-mode="focusMode"
            @update:tabs-enabled="emit('update:tabs-enabled', $event)"
            @update:status-bar-enabled="emit('update:status-bar-enabled', $event)"
            @update:focus-mode="emit('update:focus-mode', $event)"
          />

          <AppearanceSettingsPanel
            v-else-if="activeCategory === 'appearance'"
            :theme="theme"
            :interface-font="interfaceFont"
            :interface-font-size="interfaceFontSize"
            :outline-font-size="outlineFontSize"
            :font-options="fontOptions"
            :container="dialogRef"
            :font-status="fontStatus"
            @open-fonts="ensureFontsLoaded"
            @update:theme="emit('update:theme', $event)"
            @update:interface-font="emit('update:interface-font', $event)"
            @update:interface-font-size="emit('update:interface-font-size', $event)"
            @update:outline-font-size="emit('update:outline-font-size', $event)"
          />

          <TypographySettingsPanel
            v-else-if="activeCategory === 'typography'"
            :writing-font="writingFont"
            :font-size="fontSize"
            :line-height="lineHeight"
            :writing-width="writingWidth"
            :font-options="fontOptions"
            :container="dialogRef"
            :font-status="fontStatus"
            @open-fonts="ensureFontsLoaded"
            @update:writing-font="emit('update:writing-font', $event)"
            @update:font-size="emit('update:font-size', $event)"
            @update:line-height="emit('update:line-height', $event)"
            @update:writing-width="emit('update:writing-width', $event)"
          />

          <MarkdownSettingsPanel v-else-if="activeCategory === 'markdown'" />

          <CodeSettingsPanel
            v-else-if="activeCategory === 'code'"
            :resolved-theme="resolvedTheme"
            :writing-font-size="fontSize"
            :font-options="fontOptions"
            :container="dialogRef"
            :font-status="fontStatus"
            @open-fonts="ensureFontsLoaded"
          />

          <ImageSettingsPanel v-else-if="activeCategory === 'images'" :container="dialogRef" />

          <GitSettingsPanel
            v-else-if="activeCategory === 'git'"
            :git-workspace="gitWorkspace"
            :git-auto-push="gitAutoPush"
            :git-auto-push-error="gitAutoPushError"
            @update:git-auto-push="emit('update:git-auto-push', $event)"
          />

          <ShortcutSettings v-else-if="activeCategory === 'shortcuts'" />

          <AboutSettingsPanel v-else-if="activeCategory === 'about'" />

          <footer
            v-if="activeCategory !== 'about' && getShortcutHint('toggle-settings')"
            class="lume-settings__footer"
          >
            <span>{{ t('快捷键') }}</span>
            <kbd>{{ getShortcutHint('toggle-settings') }}</kbd>
          </footer>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.lume-settings {
  --lume-settings-control-width: 210px;
  --lume-settings-canvas-bg: var(--lume-bg-base);
  --lume-settings-sidebar-bg: var(--lume-settings-rail-bg);
  --lume-settings-card-bg: var(--lume-bg-surface);
  --lume-settings-card-border: var(--lume-border-subtle);
  --lume-settings-card-shadow: var(--lume-shadow-xs);
  --lume-settings-row-divider: var(--lume-border-subtle);
  --lume-settings-row-hover: color-mix(in srgb, var(--lume-text-primary) 3%, transparent);

  position: fixed;
  top: 50%;
  left: 50%;
  width: min(820px, calc(100vw - 40px));
  max-height: calc(100vh - 40px);
  margin: 0;
  padding: 0;
  overflow: hidden;
  transform: translate(-50%, -50%);
  border: 1px solid var(--lume-border-default);
  border-radius: 16px;
  background: var(--lume-settings-canvas-bg);
  color: var(--lume-text-primary);
  box-shadow: var(--lume-shadow-xl);
}

.lume-settings::backdrop {
  background-color: rgb(0 0 0 / 26%);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.lume-settings__panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: calc(100vh - 40px);
}

.lume-settings__header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 46px;
  padding: 8px 14px 8px 18px;
  border-bottom: 1px solid var(--lume-border-subtle);
  background: var(--lume-settings-sidebar-bg);
}

.lume-settings__title {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
  margin: 0;
  font-size: var(--lume-font-size-md);
  font-weight: var(--lume-font-weight-semibold);
  line-height: 1.4;
}

.lume-settings__title-label {
  flex-shrink: 0;
}

.lume-settings__title-separator {
  flex-shrink: 0;
  color: var(--lume-border-strong);
  font-weight: var(--lume-font-weight-regular);
}

.lume-settings__current-category {
  min-width: 0;
  overflow: hidden;
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lume-settings__close {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--lume-text-tertiary);
  cursor: pointer;
  transition:
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast);
}

.lume-settings__close:hover {
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
}

.lume-settings__close:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: -2px;
}

.lume-settings__body {
  display: flex;
  min-height: 0;
  height: min(540px, calc(100vh - 104px));
}

.lume-settings__sidebar {
  flex: 0 0 172px;
  width: 172px;
  padding: 10px 8px;
  overflow-y: auto;
  border-right: 1px solid var(--lume-border-subtle);
  background: var(--lume-settings-sidebar-bg);
}

.lume-settings__nav-item {
  width: 100%;
  min-height: 34px;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 10px;
  margin-bottom: 2px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-sm);
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
  transition:
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast);
}

.lume-settings__nav-item > svg {
  flex-shrink: 0;
  opacity: 0.82;
}

.lume-settings__nav-item:hover {
  background: color-mix(in srgb, var(--lume-text-primary) 5.5%, transparent);
  color: var(--lume-text-primary);
}

.lume-settings__nav-item--active,
.lume-settings__nav-item--active:hover {
  background: var(--lume-accent-subtle);
  color: var(--lume-selected-ink);
  font-weight: var(--lume-font-weight-medium);
}

.lume-settings__nav-item--active > svg {
  opacity: 1;
}

.lume-settings__nav-item:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: -2px;
}

.lume-settings__content {
  container: lume-settings-content / inline-size;
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 18px 22px 20px;
  overflow-y: auto;
  background: var(--lume-settings-canvas-bg);
}

/* 子面板共享基础控件样式 */
.lume-settings__content :deep(.lume-settings-panel) {
  display: flex;
  flex-direction: column;
}

.lume-settings__content :deep(.lume-settings-input) {
  width: 100%;
  min-width: 0;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid var(--lume-border-default);
  border-radius: 8px;
  background: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
  font: inherit;
  font-size: var(--lume-font-size-sm);
}

.lume-settings__content :deep(.lume-settings-input:focus) {
  outline: none;
  border-color: var(--lume-input-focus-border);
  background: var(--lume-input-focus-bg);
}

.lume-settings__content :deep(.lume-settings-reset-btn) {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 28px;
  padding: 5px 12px;
  border: 1px solid var(--lume-border-default);
  border-radius: 999px;
  background: var(--lume-settings-card-bg);
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-xs);
  font-weight: var(--lume-font-weight-medium);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    border-color var(--lume-transition-fast),
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast);
}

.lume-settings__content :deep(.lume-settings-reset-btn > svg) {
  flex-shrink: 0;
}

.lume-settings__content :deep(.lume-settings-reset-btn:hover:not(:disabled)) {
  border-color: var(--lume-border-strong);
  color: var(--lume-text-primary);
}

.lume-settings__content :deep(.lume-settings-reset-btn:disabled) {
  opacity: 0.45;
  cursor: default;
}

.lume-settings__content :deep(.lume-settings-reset-btn:focus-visible) {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 2px;
}

.lume-settings__content :deep(.lume-settings-preview) {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid var(--lume-settings-card-border);
  border-radius: 12px;
  background: var(--lume-settings-card-bg);
  color: var(--lume-text-primary);
  overflow-wrap: anywhere;
}

.lume-settings__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 20px;
  padding-top: 12px;
  border-top: 1px solid var(--lume-settings-row-divider);
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
}

.lume-settings__footer kbd {
  min-width: 22px;
  padding: 2px 6px;
  border: 1px solid var(--lume-border-default);
  border-bottom-color: var(--lume-border-strong);
  border-radius: 5px;
  background: var(--lume-settings-card-bg);
  color: var(--lume-text-secondary);
  font-family: var(--lume-font-sans);
  text-align: center;
}

@media (max-width: 600px) {
  .lume-settings__sidebar {
    flex: 0 0 132px;
    width: 132px;
  }

  .lume-settings__content {
    padding: 14px 14px 16px;
  }
}
</style>
