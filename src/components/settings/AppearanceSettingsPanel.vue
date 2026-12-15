<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/app/i18n'
import { interfaceStyle } from '@/app/preferences/useInterfaceStyle'
import { resolveFontFamily, type FontPreference } from '@/app/preferences/fontFamily'
import type { ThemePreference } from '@/app/preferences/useThemePreference'
import type { FontOption } from '@/app/preferences/useSystemFonts'
import FontSelect from '../FontSelect.vue'
import SettingsSelect from '../SettingsSelect.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsButton from './SettingsButton.vue'
import SettingsSegmented from './SettingsSegmented.vue'

const props = defineProps<{
  theme: ThemePreference
  interfaceFont: FontPreference
  interfaceFontSize: number
  outlineFontSize: number
  fontOptions: FontOption[]
  container: HTMLDialogElement | null
  fontStatus?: string
}>()

const emit = defineEmits<{
  'update:theme': [value: ThemePreference]
  'update:interface-font': [value: FontPreference]
  'update:interface-font-size': [value: number]
  'update:outline-font-size': [value: number]
  'open-fonts': []
}>()

const themeModel = computed({
  get: () => props.theme,
  set: (value: ThemePreference) => emit('update:theme', value),
})

const themeOptions = computed(
  () =>
    [
      { value: 'system', label: t('跟随系统') },
      { value: 'light', label: t('浅色') },
      { value: 'dark', label: t('深色') },
    ] as const,
)

const styleOptions = computed(
  () =>
    [
      { value: 'standard', label: t('标准') },
      { value: 'glass', label: t('液态玻璃') },
    ] as const,
)

const interfaceFontSizeOptions = Array.from({ length: 9 }, (_, index) => ({
  value: index + 12,
  label: `${index + 12} px`,
}))

const outlineFontSizeOptions = computed(() => [
  { value: 0, label: t('跟随界面字号') },
  ...Array.from({ length: 13 }, (_, index) => ({ value: index + 12, label: `${index + 12} px` })),
])

const handleResetInterface = () => {
  emit('update:interface-font', 'sans')
  emit('update:interface-font-size', 14)
  emit('update:outline-font-size', 0)
}
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup :title="t('外观与材质')">
      <SettingsSegmented
        v-model="themeModel"
        :label="t('外观主题')"
        :description="t('选择浅色、深色，或自动跟随系统外观。')"
        :options="themeOptions"
      />
      <SettingsSegmented
        v-model="interfaceStyle"
        :label="t('界面样式')"
        :description="t('独立于主题，切换样式不会改变浅色或深色设置。')"
        :options="styleOptions"
      />
    </SettingsGroup>

    <SettingsGroup
      :title="t('界面文字')"
      :hint="t('调整菜单、标签栏、文件栏等界面文字，不改变正文排版。大纲可单独设置字号。')"
    >
      <template #action>
        <SettingsButton
          icon="reset"
          :label="t('恢复默认界面文字')"
          @click="handleResetInterface"
        />
      </template>

      <FontSelect
        id="interface-font"
        :label="t('界面字体')"
        :value="interfaceFont"
        :options="fontOptions"
        :container="container"
        :status="fontStatus"
        @open="emit('open-fonts')"
        @change="emit('update:interface-font', $event)"
      />
      <SettingsSelect
        id="interface-font-size"
        :label="t('界面字号')"
        :value="interfaceFontSize"
        :options="interfaceFontSizeOptions"
        :container="container"
        @change="emit('update:interface-font-size', $event)"
      />
      <SettingsSelect
        id="outline-font-size"
        :label="t('大纲字号')"
        :value="outlineFontSize"
        :options="outlineFontSizeOptions"
        :container="container"
        @change="emit('update:outline-font-size', $event)"
      />

      <template #footer>
        <p
          class="lume-settings-preview"
          :style="{ fontFamily: resolveFontFamily(interfaceFont), fontSize: `${interfaceFontSize}px` }"
        >
          {{ t('界面文字预览 · 文件、菜单和标签') }}<br />
          <span :style="{ fontSize: `${outlineFontSize || interfaceFontSize}px` }">{{
            t('大纲标题预览')
          }}</span>
        </p>
      </template>
    </SettingsGroup>
  </div>
</template>
