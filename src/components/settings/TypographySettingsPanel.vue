<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/app/i18n'
import { resolveFontFamily } from '@/app/preferences/fontFamily'
import type { WritingFont } from '@/app/preferences/useWritingPreference'
import type { FontOption } from '@/app/preferences/useSystemFonts'
import FontSelect from '../FontSelect.vue'
import SettingsSelect from '../SettingsSelect.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsButton from './SettingsButton.vue'
import SettingsSegmented from './SettingsSegmented.vue'

type WritingWidth = 'compact' | 'comfortable' | 'wide'

const props = defineProps<{
  writingFont: WritingFont
  fontSize: number
  lineHeight: number
  writingWidth: WritingWidth
  fontOptions: FontOption[]
  container: HTMLDialogElement | null
  fontStatus?: string
}>()

const emit = defineEmits<{
  'update:writing-font': [value: WritingFont]
  'update:font-size': [value: number]
  'update:line-height': [value: number]
  'update:writing-width': [value: WritingWidth]
  'open-fonts': []
}>()

const fontSizeOptions = Array.from({ length: 21 }, (_, index) => ({
  value: index + 12,
  label: `${index + 12} px`,
}))

const lineHeightOptions = computed(() => [
  { value: 1.4, label: t('紧凑 · 1.4') },
  { value: 1.65, label: t('默认 · 1.65') },
  { value: 1.8, label: t('舒适 · 1.8') },
  { value: 2, label: t('宽松 · 2.0') },
  { value: 2.4, label: t('宽阔 · 2.4') },
])

const widthOptions = computed(
  () =>
    [
      { value: 'compact', label: t('紧凑') },
      { value: 'comfortable', label: t('舒适') },
      { value: 'wide', label: t('宽屏') },
    ] as const,
)

const widthModel = computed({
  get: () => props.writingWidth,
  set: (value: WritingWidth) => emit('update:writing-width', value),
})

const handleResetTypography = () => {
  emit('update:writing-font', 'serif')
  emit('update:font-size', 15)
  emit('update:line-height', 1.65)
  emit('update:writing-width', 'comfortable')
}
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup
      :title="t('正文排版')"
      :hint="t('只调整正文编辑和预览，自动保存。界面与大纲文字在“外观”中单独设置。')"
    >
      <template #action>
        <SettingsButton
          icon="reset"
          :label="t('恢复默认排版')"
          @click="handleResetTypography"
        />
      </template>

      <FontSelect
        id="writing-font"
        :label="t('正文字体')"
        :value="writingFont"
        :options="fontOptions"
        :container="container"
        :status="fontStatus"
        @open="emit('open-fonts')"
        @change="emit('update:writing-font', $event)"
      />
      <SettingsSelect
        id="writing-font-size"
        :label="t('正文字号')"
        :value="fontSize"
        :options="fontSizeOptions"
        :container="container"
        @change="emit('update:font-size', $event)"
      />
      <SettingsSelect
        id="writing-line-height"
        :label="t('正文行距')"
        :value="lineHeight"
        :options="lineHeightOptions"
        :container="container"
        @change="emit('update:line-height', $event)"
      />
      <SettingsSegmented v-model="widthModel" :label="t('正文宽度')" :options="widthOptions" />
    </SettingsGroup>

    <SettingsGroup :title="t('排版预览')">
      <p
        class="lume-settings-preview lume-settings-preview--inset"
        :style="{
          fontFamily: resolveFontFamily(writingFont),
          fontSize: `${fontSize}px`,
          lineHeight,
        }"
      >
        {{ t('让文字自然流动，让想法清晰呈现。') }}<br />A quiet space to write, refine, and share.
      </p>
    </SettingsGroup>
  </div>
</template>

<style scoped>
.lume-settings-preview--inset {
  border: 0;
  background: transparent;
}
</style>
