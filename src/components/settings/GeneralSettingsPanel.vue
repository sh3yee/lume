<script setup lang="ts">
import {
  restoreTabs,
  retainChanges,
  archiveOnClose,
  showDraftsRequest,
} from '@/app/preferences/sessionPreferences'
import { language, languageOptions, setLanguage, t } from '@/app/i18n'
import { useHardwareAcceleration } from '@/app/preferences/useHardwareAcceleration'
import { isTauri } from '@/platform/tauri/client'
import { defaultExcludes, workspaceExcludes } from '@/features/workspace/services/workspaceService'
import SettingsSelect from '../SettingsSelect.vue'
import SettingsSwitch from '../SettingsSwitch.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsButton from './SettingsButton.vue'

const { enabled, saving, failed, setEnabled } = useHardwareAcceleration()

defineProps<{
  container: HTMLDialogElement | null
  tabsEnabled: boolean
  statusBarEnabled: boolean
  focusMode: boolean
}>()

const emit = defineEmits<{
  'update:tabs-enabled': [value: boolean]
  'update:status-bar-enabled': [value: boolean]
  'update:focus-mode': [value: boolean]
}>()
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup :title="t('常规')">
      <SettingsSelect
        id="app-language"
        :label="t('系统语言')"
        :description="t('选择界面显示语言，立即生效并自动保存。')"
        :value="language"
        :options="languageOptions"
        :container="container"
        @change="setLanguage"
      />
    </SettingsGroup>

    <SettingsGroup
      v-if="isTauri()"
      :title="t('启动与会话')"
      :hint="t('草稿保存在本机，直到保存或手动删除。')"
    >
      <template #action
        ><SettingsButton :label="t('管理草稿')" @click="showDraftsRequest++"
      /></template>
      <SettingsSwitch
        v-model="restoreTabs"
        :label="t('启动时恢复上次标签')"
        :description="t('关闭后从空白页开始，未保存的内容移入草稿。')"
      />
      <SettingsSwitch
        v-model="retainChanges"
        :label="t('退出时自动保留未保存的内容')"
        :description="t('关闭后退出时逐个询问，编辑期间仍保留崩溃恢复副本。')"
      />
      <SettingsSwitch
        v-model="archiveOnClose"
        :disabled="!retainChanges"
        :label="t('关闭未命名标签时移入草稿')"
        :description="t('关闭后每次询问如何处理修改。')"
      />
    </SettingsGroup>
    <SettingsGroup :title="t('窗口与界面')">
      <SettingsSwitch
        :model-value="tabsEnabled"
        :label="t('显示文档标签栏')"
        :description="
          t('在标题栏切换多个文档，默认启用。关闭后显示当前文件标题，不会关闭已打开的文档。')
        "
        @update:model-value="emit('update:tabs-enabled', $event)"
      />
      <SettingsSwitch
        :model-value="statusBarEnabled"
        :label="t('显示状态栏')"
        :description="t('在窗口底部显示快捷操作、语法模式、编码与光标位置，默认开启。')"
        @update:model-value="emit('update:status-bar-enabled', $event)"
      />
      <SettingsSwitch
        :model-value="focusMode"
        :label="t('专注模式')"
        :description="t('隐藏侧栏与标签栏，最大化当前写作与阅读区域。')"
        @update:model-value="emit('update:focus-mode', $event)"
      />
      <SettingsSwitch
        v-if="enabled !== null"
        :model-value="enabled"
        :disabled="saving"
        :label="t('硬件加速')"
        :description="t('默认开启以提升滚动和动画流畅度。关闭后可减少内存占用。重启 Lume 后生效。')"
        @update:model-value="setEnabled"
      />
      <p v-if="failed" class="lume-settings-field-row" role="alert">
        {{ t('无法读写硬件加速设置，请检查配置目录权限后重试。') }}
      </p>
    </SettingsGroup>

    <SettingsGroup
      v-if="isTauri()"
      :title="t('工作区')"
      :hint="t('按目录名排除，用逗号分隔。始终忽略 .git。')"
    >
      <template #action>
        <SettingsButton
          icon="reset"
          :label="t('恢复默认目录')"
          :disabled="workspaceExcludes === defaultExcludes"
          @click="workspaceExcludes = defaultExcludes"
        />
      </template>

      <div class="lume-settings-field-row">
        <label for="workspace-exclusions" class="lume-settings-field-row__label">
          {{ t('工作区排除目录') }}
        </label>
        <input
          id="workspace-exclusions"
          v-model.lazy="workspaceExcludes"
          class="lume-settings-input"
          name="workspace-exclusions"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
    </SettingsGroup>
  </div>
</template>

<style scoped>
.lume-settings-field-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}

.lume-settings-field-row__label {
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
}
</style>
