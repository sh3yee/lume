<script setup lang="ts">
/**
 * StatusBar - 状态栏
 *
 * 显示光标位置、语法模式、换行符和编码等信息。
 */
import { t } from '@/app/i18n'
import { computed } from 'vue'
import AppActionMenu from './AppActionMenu.vue'
import SettingsSelect from './SettingsSelect.vue'
import { hasBom, lineEnding, isLargeText } from '@/features/documents/model/textFormat'
import { languageOptions as getLanguageOptions } from '@/app/commands/languageOptions'
import { PanelLeft } from 'lucide-vue-next'
import { useDocument } from '@composables/useDocument'

const props = withDefaults(
  defineProps<{
    container: HTMLElement | null
    language: string
    sidebarVisible: boolean
    inspectorVisible?: boolean
  }>(),
  {
    inspectorVisible: false,
  },
)

const { cursor, activeDocument } = useDocument()
const languageOptions = computed(getLanguageOptions)
const emit = defineEmits<{
  'change-eol': [eol: string]
  'change-language': [language: string]
  'toggle-sidebar': []
  'toggle-inspector': []
  'open-command-palette': []
  'save-file': []
  'open-export': []
  'open-settings': []
}>()
</script>

<template>
  <footer class="lume-statusbar" @contextmenu.prevent>
    <div class="lume-statusbar__left">
      <div class="lume-statusbar__actions">
        <button
          class="lume-statusbar__sidebar-trigger"
          :class="{ 'lume-statusbar__sidebar-trigger--active': props.sidebarVisible }"
          type="button"
          :title="props.sidebarVisible ? t('隐藏侧边栏') : t('显示侧边栏')"
          :aria-label="props.sidebarVisible ? t('隐藏侧边栏') : t('显示侧边栏')"
          :aria-pressed="props.sidebarVisible"
          @click="emit('toggle-sidebar')"
        >
          <PanelLeft :size="15" :stroke-width="1.7" />
        </button>
        <AppActionMenu
          compact
          placement="top-start"
          :sidebar-visible="props.sidebarVisible"
          :inspector-visible="props.inspectorVisible"
          @save-file="emit('save-file')"
          @open-export="emit('open-export')"
          @toggle-sidebar="emit('toggle-sidebar')"
          @toggle-inspector="emit('toggle-inspector')"
          @open-command-palette="emit('open-command-palette')"
          @open-settings="emit('open-settings')"
        />
      </div>
      <span class="lume-statusbar__divider" aria-hidden="true"></span>
      <SettingsSelect
        id="document-language"
        :key="activeDocument.id"
        :label="t('语法模式')"
        :trigger-label="props.language === 'Text' ? t('纯文本') : props.language"
        :value="activeDocument.languageOverride ?? ''"
        :options="languageOptions"
        :container="container"
        :search-placeholder="t('搜索语言')"
        :max-menu-height="300"
        compact
        status-bar
        searchable
        @change="emit('change-language', $event)"
      />
      <SettingsSelect
        id="document-eol"
        :key="activeDocument.id + 'eol'"
        :label="t('换行符')"
        :value="lineEnding(activeDocument)"
        :options="[
          { value: '\n', label: 'LF' },
          { value: '\r\n', label: 'CRLF' },
        ]"
        :container="container"
        compact
        status-bar
        @change="emit('change-eol', $event)"
      />
      <span class="lume-statusbar__encoding">{{
        hasBom(activeDocument.content) ? 'UTF-8 BOM' : 'UTF-8'
      }}</span>
      <span v-if="isLargeText(activeDocument.content)" role="status">{{ t('大文件模式') }}</span>
    </div>

    <div class="lume-statusbar__right">
      <span class="lume-statusbar__item lume-statusbar__position">{{
        t('行 {0}, 列 {1}', cursor.line, cursor.column)
      }}</span>
    </div>
  </footer>
</template>

<style scoped>
.lume-statusbar {
  height: var(--lume-statusbar-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px 0 10px;
  background: var(--lume-chrome-bg);
  border-top: 1px solid var(--lume-border-subtle);
  font-size: var(--lume-font-size-xs);
  line-height: var(--lume-line-height-tight);
  color: var(--lume-text-tertiary);
  user-select: none;
  flex-shrink: 0;
}

.lume-statusbar__left,
.lume-statusbar__right {
  display: flex;
  align-items: center;
  gap: var(--lume-space-3);
}

.lume-statusbar__right {
  font-variant-numeric: tabular-nums;
}

.lume-statusbar :deep(.lume-settings-select__copy) {
  position: absolute;
  clip-path: inset(50%);
  width: 1px;
  height: 1px;
  overflow: hidden;
}
.lume-statusbar :deep(:is(#document-language, #document-eol)) {
  min-height: 0;
  height: 20px;
  margin-inline: -4px;
  padding: 0 4px;
  color: inherit;
  font: inherit;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.lume-statusbar :deep(:is(#document-language, #document-eol):hover),
.lume-statusbar :deep(:is(#document-language, #document-eol)[aria-expanded='true']) {
  color: var(--lume-accent-default);
}
.lume-statusbar :deep(:is(#document-language, #document-eol):focus-visible) {
  outline: 1px solid var(--lume-accent-default);
}

.lume-statusbar__encoding {
  white-space: nowrap;
}

.lume-statusbar__item {
  white-space: nowrap;
}

.lume-statusbar__actions {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
}

.lume-statusbar__divider {
  width: 1px;
  height: 12px;
  flex-shrink: 0;
  background-color: var(--lume-border-subtle);
}

.lume-statusbar__sidebar-trigger {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--lume-text-tertiary);
  cursor: pointer;
  transition:
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast);
}

.lume-statusbar__sidebar-trigger:hover {
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
}

.lume-statusbar__sidebar-trigger--active {
  background-color: var(--lume-accent-subtle);
  color: var(--lume-accent-default);
}

.lume-statusbar__sidebar-trigger:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 0;
}

@media (max-width: 620px) {
  .lume-statusbar__left {
    gap: 6px;
    overflow: auto;
    scrollbar-width: none;
  }
}
@media (max-width: 699px) {
  .lume-statusbar__encoding {
    display: none;
  }
}

@media (max-width: 479px) {
  .lume-statusbar__right {
    display: none;
  }
}
</style>
