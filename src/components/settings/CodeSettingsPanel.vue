<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import { t } from '@/app/i18n'
import { codePreferences as code, resetCodePreferences } from '@/app/preferences/codePreferences'
import {
  CODE_THEME_PRESETS,
  getCodeThemePreset,
  type CodeThemePreset,
} from '@/app/preferences/codeThemes'
import { resolveCodeFontFamily } from '@/app/preferences/fontFamily'
import type { ResolvedTheme } from '@/app/preferences/useThemePreference'
import type { FontOption } from '@/app/preferences/useSystemFonts'
import FontSelect from '../FontSelect.vue'
import SettingsSelect from '../SettingsSelect.vue'
import SettingsSwitch from '../SettingsSwitch.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsButton from './SettingsButton.vue'
import SettingsSegmented from './SettingsSegmented.vue'

const props = defineProps<{
  resolvedTheme: ResolvedTheme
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

const previewDark = computed(() => props.resolvedTheme === 'dark' || code.darkCodeBlocks)
const activePreset = computed(() => getCodeThemePreset(code.theme))
const indentText = computed(() => (code.tabs ? '\t' : ' '.repeat(code.width)))

function getSwatchPalette(preset: CodeThemePreset) {
  return previewDark.value ? preset.dark : preset.light
}
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup
      :title="t('高亮主题')"
      :hint="t('同时应用于 Markdown 代码块、代码编辑与导出，并自动适配浅色与深色外观。')"
    >
      <template #action>
        <SettingsButton
          icon="reset"
          :label="t('恢复默认代码设置')"
          @click="resetCodePreferences"
        />
      </template>

      <div class="lume-code-theme-grid" role="radiogroup" :aria-label="t('高亮主题')">
        <button
          v-for="preset in CODE_THEME_PRESETS"
          :key="preset.id"
          type="button"
          role="radio"
          class="lume-code-theme-card"
          :class="{ 'is-active': code.theme === preset.id }"
          :aria-checked="code.theme === preset.id"
          @click="code.theme = preset.id"
        >
          <span
            class="lume-code-theme-card__thumb"
            aria-hidden="true"
            :style="{
              backgroundColor: getSwatchPalette(preset).bg,
              borderColor: getSwatchPalette(preset).border,
            }"
          >
            <span class="lume-code-theme-card__row">
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '34%', backgroundColor: getSwatchPalette(preset).keyword }"
              />
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '44%', backgroundColor: getSwatchPalette(preset).function }"
              />
            </span>
            <span class="lume-code-theme-card__row">
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '22%', backgroundColor: getSwatchPalette(preset).type }"
              />
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '56%', backgroundColor: getSwatchPalette(preset).string }"
              />
            </span>
            <span class="lume-code-theme-card__row">
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '30%', backgroundColor: getSwatchPalette(preset).property }"
              />
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '24%', backgroundColor: getSwatchPalette(preset).number }"
              />
              <span
                class="lume-code-theme-card__bar"
                :style="{ width: '24%', backgroundColor: getSwatchPalette(preset).comment }"
              />
            </span>
          </span>

          <span class="lume-code-theme-card__meta">
            <span class="lume-code-theme-card__name">{{ preset.name }}</span>
            <span class="lume-code-theme-card__tag">{{ t(preset.tagline) }}</span>
          </span>

          <span class="lume-code-theme-card__check" aria-hidden="true">
            <Check v-if="code.theme === preset.id" :size="11" :stroke-width="2.6" />
          </span>
        </button>
      </div>

      <SettingsSwitch
        v-model="code.darkCodeBlocks"
        :label="t('浅色模式下保持深色代码块')"
        :description="t('浅色外观下让 Markdown 代码块与导出保持深色卡片，代码编辑区仍跟随应用明暗。')"
      />

      <template #footer>
        <div class="lume-code-preview">
          <div class="lume-code-preview__header">
            <span class="lume-code-preview__lang">TypeScript</span>
            <span class="lume-code-preview__badge">
              {{ activePreset.name }} · {{ previewDark ? t('深色') : t('浅色') }}
            </span>
          </div>
          <div
            class="lume-code-preview__body"
            :style="{
              fontFamily: resolveCodeFontFamily(code.font),
              fontSize: `${previewSize}px`,
            }"
          >
            <div class="lume-code-preview__line">
              <span v-if="code.lineNumbers" class="lume-code-preview__gutter">1</span>
              <span class="lume-code-preview__comment">// {{ t('代码语法高亮预览') }}</span>
            </div>
            <div class="lume-code-preview__line">
              <span v-if="code.lineNumbers" class="lume-code-preview__gutter">2</span>
              <span class="lume-code-preview__kw">interface</span>
              <span>&nbsp;</span>
              <span class="lume-code-preview__type">Note</span>
              <span class="lume-code-preview__punct">&nbsp;{&nbsp;</span>
              <span class="lume-code-preview__prop">title</span>
              <span class="lume-code-preview__punct">:&nbsp;</span>
              <span class="lume-code-preview__type">string</span>
              <span class="lume-code-preview__punct">;&nbsp;</span>
              <span class="lume-code-preview__prop">words</span>
              <span class="lume-code-preview__punct">:&nbsp;</span>
              <span class="lume-code-preview__type">number</span>
              <span class="lume-code-preview__punct">&nbsp;}</span>
            </div>
            <div class="lume-code-preview__line">
              <span v-if="code.lineNumbers" class="lume-code-preview__gutter">3</span>
              <span class="lume-code-preview__kw">export const</span>
              <span>&nbsp;</span>
              <span class="lume-code-preview__fn">summary</span>
              <span class="lume-code-preview__op">&nbsp;=&nbsp;</span>
              <span class="lume-code-preview__punct">(</span>
              <span class="lume-code-preview__var">note</span>
              <span class="lume-code-preview__punct">:&nbsp;</span>
              <span class="lume-code-preview__type">Note</span>
              <span class="lume-code-preview__punct">)</span>
              <span class="lume-code-preview__op">&nbsp;=&gt;&nbsp;</span>
              <span class="lume-code-preview__punct">{</span>
            </div>
            <div class="lume-code-preview__line" :class="{ 'is-active': code.activeLine }">
              <span v-if="code.lineNumbers" class="lume-code-preview__gutter">4</span>
              <span>{{ indentText }}</span>
              <span class="lume-code-preview__kw">return</span>
              <span>&nbsp;</span>
              <span class="lume-code-preview__str">`</span>
              <span class="lume-code-preview__op">${</span>
              <span>note</span>
              <span class="lume-code-preview__punct">.</span>
              <span class="lume-code-preview__prop">title</span>
              <span class="lume-code-preview__op">}</span>
              <span class="lume-code-preview__str">&nbsp;(</span>
              <span class="lume-code-preview__op">${</span>
              <span>note</span>
              <span class="lume-code-preview__punct">.</span>
              <span class="lume-code-preview__prop">words</span>
              <span class="lume-code-preview__op">&nbsp;+&nbsp;</span>
              <span class="lume-code-preview__num">120</span>
              <span class="lume-code-preview__op">}</span>
              <span class="lume-code-preview__str">)`</span>
            </div>
            <div class="lume-code-preview__line">
              <span v-if="code.lineNumbers" class="lume-code-preview__gutter">5</span>
              <span class="lume-code-preview__punct">}</span>
            </div>
          </div>
        </div>
      </template>
    </SettingsGroup>

    <SettingsGroup
      :title="t('字体与排版')"
      :hint="t('仅调整代码与纯文本文件，不影响 Markdown 正文排版。')"
    >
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
.lume-code-theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 12px;
}

.lume-code-theme-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 10px 8px 8px;
  border: 1px solid var(--lume-border-subtle);
  border-radius: 10px;
  background: color-mix(in srgb, var(--lume-bg-surface-raised) 52%, transparent);
  color: var(--lume-text-primary);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--lume-transition-fast),
    background-color var(--lume-transition-fast),
    box-shadow var(--lume-transition-fast),
    transform 100ms ease-out;
}

.lume-code-theme-card:hover {
  border-color: var(--lume-border-default);
  background: var(--lume-bg-surface-raised);
}

.lume-code-theme-card:active {
  transform: scale(0.99);
}

.lume-code-theme-card.is-active {
  border-color: var(--lume-apple-accent);
  background: color-mix(in srgb, var(--lume-apple-accent) 7%, var(--lume-bg-surface));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--lume-apple-accent) 32%, transparent);
}

.lume-code-theme-card:focus-visible {
  outline: 2px solid var(--lume-apple-accent);
  outline-offset: 2px;
}

.lume-code-theme-card__thumb {
  width: 44px;
  height: 32px;
  flex: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 12%);
}

.lume-code-theme-card__row {
  display: flex;
  align-items: center;
  gap: 3px;
}

.lume-code-theme-card__bar {
  height: 3.5px;
  border-radius: 999px;
}

.lume-code-theme-card__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.lume-code-theme-card__name {
  overflow: hidden;
  color: var(--lume-text-primary);
  font-size: 12.5px;
  font-weight: var(--lume-font-weight-semibold);
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lume-code-theme-card__tag {
  overflow: hidden;
  color: var(--lume-text-tertiary);
  font-size: 11px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lume-code-theme-card__check {
  width: 17px;
  height: 17px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--lume-border-default);
  border-radius: 999px;
  color: #ffffff;
  transition:
    background-color var(--lume-transition-fast),
    border-color var(--lume-transition-fast);
}

.lume-code-theme-card.is-active .lume-code-theme-card__check {
  border-color: var(--lume-apple-accent);
  background: var(--lume-apple-accent);
}

.lume-code-preview {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--lume-code-block-border);
  border-radius: 12px;
  background: var(--lume-code-block-bg);
  color: var(--lume-code-text);
  box-shadow: var(--lume-shadow-xs);
}

.lume-code-preview__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 12px;
  border-bottom: 1px solid var(--lume-code-block-border);
  background: var(--lume-code-header-bg);
  color: var(--lume-code-tool-ink);
  font-size: 11.5px;
  font-weight: var(--lume-font-weight-medium);
}

.lume-code-preview__badge {
  opacity: 0.85;
}

.lume-code-preview__body {
  padding: 10px 14px;
  overflow-x: auto;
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
  background: var(--lume-code-active-line);
}

.lume-code-preview__gutter {
  display: inline-block;
  width: 2ch;
  margin-right: 12px;
  color: var(--lume-code-gutter);
  text-align: right;
  user-select: none;
}

.lume-code-preview__comment {
  color: var(--lume-code-comment);
  font-style: italic;
}

.lume-code-preview__kw {
  color: var(--lume-code-keyword);
}

.lume-code-preview__fn {
  color: var(--lume-code-definition);
}

.lume-code-preview__type {
  color: var(--lume-code-type);
}

.lume-code-preview__var {
  color: var(--lume-code-variable);
}

.lume-code-preview__prop {
  color: var(--lume-code-property);
}

.lume-code-preview__str {
  color: var(--lume-code-string);
}

.lume-code-preview__num {
  color: var(--lume-code-number);
}

.lume-code-preview__op {
  color: var(--lume-code-operator);
}

.lume-code-preview__punct {
  color: var(--lume-code-punctuation);
}

@media (max-width: 560px) {
  .lume-code-theme-grid {
    grid-template-columns: 1fr;
  }
}
</style>
