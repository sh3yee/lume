<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/app/i18n'
import {
  markdownPreferences,
  type MarkdownExtension,
} from '@/app/preferences/useMarkdownPreference'
import SettingsSwitch from '../SettingsSwitch.vue'
import SettingsGroup from './SettingsGroup.vue'

interface MarkdownSettingsGroup {
  id: string
  label: string
  hint: string
  extensions: Array<{ id: MarkdownExtension; label: string; description: string }>
}

const markdownSettingsGroups = computed<MarkdownSettingsGroup[]>(() => [
  {
    id: 'syntax',
    label: t('语法支持'),
    hint: t('启用后，将对应的 Markdown 标记显示为格式化内容。'),
    extensions: [
      { id: 'highlight', label: t('高亮'), description: t('使用 ==重点== 标记高亮文字。') },
      { id: 'subscript', label: t('下标'), description: t('使用 H~2~O 显示下标。') },
      { id: 'superscript', label: t('上标'), description: t('使用 X^2^ 显示上标。') },
    ],
  },
  {
    id: 'math-diagrams',
    label: t('公式和图表'),
    hint: t('行内公式可嵌入正文。'),
    extensions: [
      { id: 'inlineMath', label: t('行内公式'), description: t('使用 $x^2$ 在文字中插入公式。') },
      {
        id: 'mermaid',
        label: t('Mermaid 图表'),
        description: t('导出时将 mermaid 代码块渲染为流程图、时序图等图表。'),
      },
    ],
  },
  {
    id: 'links',
    label: t('链接'),
    hint: t('控制直接输入网址时的显示方式。'),
    extensions: [
      {
        id: 'autoLink',
        label: t('自动识别网址'),
        description: t('将 https://example.com 等裸网址显示为可点击的链接。'),
      },
    ],
  },
  {
    id: 'emoji-alerts',
    label: t('表情和提示块'),
    hint: t('补充常用的表情短代码与 GitHub 风格提示块。'),
    extensions: [
      { id: 'emoji', label: t('表情符号'), description: t('将 :smile: 等短代码显示为表情符号。') },
      {
        id: 'githubAlerts',
        label: t('GitHub 提示块样式'),
        description: t('将 > [!NOTE] 等引用显示为彩色提示块。'),
      },
    ],
  },
])
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup
      v-for="group in markdownSettingsGroups"
      :key="group.id"
      :heading-id="`markdown-settings-${group.id}`"
      :title="group.label"
      :hint="group.hint"
    >
      <template v-for="extension in group.extensions" :key="extension.id">
        <SettingsSwitch
          v-model="markdownPreferences.enabled[extension.id]"
          :label="extension.label"
          :description="extension.description"
        />
        <SettingsSwitch
          v-if="extension.id === 'emoji'"
          :model-value="markdownPreferences.emojiCompletion === 'auto'"
          :disabled="!markdownPreferences.enabled.emoji"
          :label="t('自动触发表情符号补全')"
          :description="
            t(
              '输入冒号和名称时自动显示建议；关闭后按 Esc 手动触发，用 ↑ / ↓ 选择，按 Enter 或 Tab 确认。需先启用表情符号。',
            )
          "
          @update:model-value="markdownPreferences.emojiCompletion = $event ? 'auto' : 'manual'"
        />
      </template>
    </SettingsGroup>
  </div>
</template>
