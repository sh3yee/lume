<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/app/i18n'
import { codePreferences as code, resetCodePreferences } from '@/app/preferences/codePreferences'
import { resolveCodeFontFamily } from '@/app/preferences/fontFamily'
import type { FontOption } from '@/app/preferences/useSystemFonts'
import FontSelect from '../FontSelect.vue'
import SettingsSelect from '../SettingsSelect.vue'
import SettingsSwitch from '../SettingsSwitch.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsButton from './SettingsButton.vue'
import SettingsSegmented from './SettingsSegmented.vue'

const props = defineProps<{
  writingFontSize: number
  fontOptions: FontOption[]
  container: HTMLDialogElement | null
  fontStatus?: string
}>()

const emit = defineEmits<{
  'open-fonts': []
}>()

const codeFontSizeOptions = computed(() => [
  { value: 0, label: t('跟随正文字号') },
  ...Array.from({ length: 14 }, (_, index) => ({
    value: index + 11,
    label: `${index + 11} px`,
  })),
])

const indentWidthOptions = [
  { value: 2, label: '2' },
  { value: 4, label: '4' },
  { value: 8, label: '8' },
] as const

const previewSize = computed(() =>
  code.fontSize > 0 ? code.fontSize : Math.max(12, Math.round(props.writingFontSize * 0.94)),
)
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup
      :title="t('代码编辑')"
      :hint="t('仅调整代码与纯文本文件，不影响 Markdown 正文排版。')"
    >
      <template #action>
        <SettingsButton
          icon="reset"
          :label="t('恢复默认代码设置')"
          @click="resetCodePreferences"
        />
      </template>

      <FontSelect
        id="code-font"
        :label="t('代码字体')"
        :value="code.font"
        :options="fontOptions"
        :container="container"
        :status="fontStatus"
        @open="emit('open-fonts')"
        @change="code.font = $event"
      />
      <SettingsSelect
        id="code-font-size"
        :label="t('代码字号')"
        :value="code.fontSize"
        :options="codeFontSizeOptions"
        :container="container"
        @change="code.fontSize = $event"
      />
      <SettingsSwitch
        v-model="code.lineNumbers"
        :label="t('显示行号')"
        :description="t('在代码编辑区左侧显示行号栏。')"
      />

      <template #footer>
        <div
          class="lume-code-preview"
          :style="{
            fontFamily: resolveCodeFontFamily(code.font),
            fontSize: `${previewSize}px`,
          }"
        >
          <div class="lume-code-preview__line">
            <span v-if="code.lineNumbers" class="lume-code-preview__gutter">1</span>
            <span class="lume-code-preview__kw">export const</span>
            <span>&nbsp;</span>
            <span class="lume-code-preview__fn">greet</span>
            <span> = (name: string) =&gt; {</span>
          </div>
          <div class="lume-code-preview__line" :class="{ 'is-active': code.activeLine }">
            <span v-if="code.lineNumbers" class="lume-code-preview__gutter">2</span>
            <span>{{ code.tabs ? '\t' : ' '.repeat(code.width) }}</span>
            <span class="lume-code-preview__kw">return</span>
            <span>&nbsp;</span>
            <span class="lume-code-preview__str">`Hello, ${name}`</span>
          </div>
          <div class="lume-code-preview__line">
            <span v-if="code.lineNumbers" class="lume-code-preview__gutter">3</span>
            <span>}</span>
          </div>
        </div>
      </template>
    </SettingsGroup>

    <SettingsGroup :title="t('缩进与输入')">
      <SettingsSegmented
        v-model="code.width"
        :label="t('缩进宽度')"
        :options="indentWidthOptions"
      />
      <SettingsSwitch v-model="code.tabs" :label="t('使用 Tab 缩进')" />
      <SettingsSwitch v-model="code.autoClose" :label="t('自动闭合括号和引号')" />
    </SettingsGroup>

    <SettingsGroup :title="t('显示与辅助')">
      <SettingsSwitch v-model="code.wrap" :label="t('自动换行')" />
      <SettingsSwitch v-model="code.activeLine" :label="t('高亮当前行')" />
      <SettingsSwitch v-model="code.brackets" :label="t('高亮匹配括号')" />
      <SettingsSwitch v-model="code.whitespace" :label="t('显示空格和制表符')" />
    </SettingsGroup>
  </div>
</template>

<style scoped>
.lume-code-preview {
  margin: 0;
  padding: 10px 14px;
  overflow-x: auto;
  border: 1px solid var(--lume-settings-card-border, var(--lume-border-subtle));
  border-radius: 12px;
  background: var(--lume-settings-card-bg, var(--lume-bg-surface));
  color: var(--lume-text-primary);
  line-height: 1.65;
  tab-size: 4;
}

.lume-code-preview__line {
  display: flex;
  align-items: baseline;
  white-space: pre;
  margin-inline: -14px;
  padding-inline: 14px;
}

.lume-code-preview__line.is-active {
  background: var(--lume-settings-row-hover, color-mix(in srgb, var(--lume-text-primary) 4%, transparent));
}

.lume-code-preview__gutter {
  display: inline-block;
  width: 2ch;
  margin-right: 12px;
  color: var(--lume-text-tertiary);
  text-align: right;
  user-select: none;
}

.lume-code-preview__kw {
  color: var(--lume-code-keyword);
}

.lume-code-preview__fn {
  color: var(--lume-code-definition);
}

.lume-code-preview__str {
  color: var(--lume-code-string);
}
</style>
