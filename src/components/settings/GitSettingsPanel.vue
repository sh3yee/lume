<script setup lang="ts">
import { t } from '@/app/i18n'
import {
  MAX_AUTO_PUSH_MINUTES,
  MIN_AUTO_PUSH_MINUTES,
  type GitAutoPushPreference,
} from '@/features/git/useGitAutoPush'
import SettingsSwitch from '../SettingsSwitch.vue'
import SettingsGroup from './SettingsGroup.vue'

const props = defineProps<{
  gitWorkspace: string | null
  gitAutoPush: GitAutoPushPreference
  gitAutoPushError: string
}>()

const emit = defineEmits<{
  'update:git-auto-push': [value: GitAutoPushPreference]
}>()

const handleAutoPushIntervalChange = (event: Event) => {
  const input = event.currentTarget as HTMLInputElement
  if (!input.validity.valid) {
    input.value = String(props.gitAutoPush.intervalMinutes)
    return
  }
  emit('update:git-auto-push', { ...props.gitAutoPush, intervalMinutes: input.valueAsNumber })
}
</script>

<template>
  <div class="lume-settings-panel">
    <p v-if="!gitWorkspace" class="lume-settings-empty-hint">
      {{ t('请先打开本地工作区以管理版本') }}
    </p>
    <SettingsGroup v-else :title="t('版本同步')" :hint="t('仅适用于工作区 {0}', gitWorkspace)">
      <SettingsSwitch
        :model-value="gitAutoPush.enabled"
        :label="t('自动推送')"
        :description="t('Lume 运行期间，定时将当前分支的本地提交推送到已配置的远程跟踪分支。')"
        @update:model-value="emit('update:git-auto-push', { ...gitAutoPush, enabled: $event })"
      />
      <label class="lume-git-interval-row">
        <span class="lume-git-interval-row__copy">
          <span id="git-auto-push-interval-label" class="lume-git-interval-row__label">
            {{ t('推送间隔') }}
          </span>
          <small id="git-auto-push-interval-hint">
            {{ t('输入 {0} 到 {1} 之间的整数。', MIN_AUTO_PUSH_MINUTES, MAX_AUTO_PUSH_MINUTES) }}
          </small>
        </span>
        <span class="lume-git-interval-field">
          <input
            class="lume-git-interval-field__input"
            :value="gitAutoPush.intervalMinutes"
            :min="MIN_AUTO_PUSH_MINUTES"
            :max="MAX_AUTO_PUSH_MINUTES"
            aria-labelledby="git-auto-push-interval-label git-auto-push-interval-unit"
            aria-describedby="git-auto-push-interval-hint"
            type="number"
            inputmode="numeric"
            step="1"
            required
            @change="handleAutoPushIntervalChange"
            @keydown.enter.prevent="handleAutoPushIntervalChange"
          />
          <span id="git-auto-push-interval-unit">{{ t('分钟') }}</span>
        </span>
      </label>

      <template v-if="gitAutoPushError" #footer>
        <p class="lume-git-error" role="status">
          {{ t('自动推送失败：{0}', gitAutoPushError) }}
        </p>
      </template>
    </SettingsGroup>
  </div>
</template>

<style scoped>
.lume-settings-empty-hint {
  margin: 0;
  padding: 20px 16px;
  border: 1px solid var(--lume-settings-card-border, var(--lume-border-subtle));
  border-radius: 12px;
  background: var(--lume-settings-card-bg, var(--lume-bg-surface));
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-sm);
  text-align: center;
}

.lume-git-interval-row {
  display: flex;
  min-height: 52px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px;
}

.lume-git-interval-row__copy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.lume-git-interval-row__label {
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
}

.lume-git-interval-row__copy small {
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: 1.45;
}

.lume-git-interval-field {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid var(--lume-border-default);
  border-radius: 8px;
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-xs);
  cursor: text;
}

.lume-git-interval-field:focus-within {
  border-color: var(--lume-input-focus-border);
  outline: 1px solid var(--lume-input-focus-border);
}

.lume-git-interval-field__input {
  appearance: textfield;
  width: 5ch;
  min-height: 30px;
  border: none;
  background: transparent;
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-variant-numeric: tabular-nums;
  text-align: end;
}

.lume-git-interval-field__input:focus {
  outline: none;
}

.lume-git-interval-field__input::-webkit-inner-spin-button,
.lume-git-interval-field__input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.lume-git-error {
  margin: 0;
  color: var(--lume-color-danger);
  font-size: var(--lume-font-size-xs);
  overflow-wrap: anywhere;
}
</style>
