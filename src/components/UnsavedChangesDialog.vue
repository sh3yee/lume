<script setup lang="ts">
/**
 * UnsavedChangesDialog - 未保存修改确认弹窗
 *
 * 关闭标签前明确提示用户，取消时保留会话暂存，确认时丢弃并关闭。
 */
import { t } from '@/app/i18n'
import { isTauri } from '@/platform/tauri/client'
defineProps<{
  busy: boolean
  fileName: string
}>()

const emit = defineEmits<{
  (e: 'save'): void
  (e: 'archive'): void
  (e: 'cancel'): void
  (e: 'confirm'): void
}>()
</script>

<template>
  <Teleport to="body">
    <div class="lume-unsaved" role="presentation" @mousedown.self="!busy && emit('cancel')">
      <section
        class="lume-unsaved__dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-title"
        aria-describedby="unsaved-description"
        tabindex="-1"
        @keydown.esc="!busy && emit('cancel')"
      >
        <div class="lume-unsaved__message">
          <h2 id="unsaved-title" class="lume-unsaved__title">{{ t('如何处理未保存的修改？') }}</h2>
          <p id="unsaved-description" class="lume-unsaved__description">
            <strong class="lume-unsaved__filename">{{ fileName }}</strong>
            {{ t('放弃后无法恢复。') }}
          </p>
        </div>

        <div class="lume-unsaved__actions">
          <button
            class="lume-unsaved__button"
            type="button"
            :disabled="busy"
            autofocus
            @click="!busy && emit('cancel')"
          >
            {{ t('取消') }}
          </button>
          <button
            v-if="isTauri()"
            class="lume-unsaved__button"
            type="button"
            :disabled="busy"
            @click="emit('archive')"
          >
            {{ t('保留为草稿') }}
          </button>
          <button
            :disabled="busy"
            class="lume-unsaved__button"
            type="button"
            @click="emit('confirm')"
          >
            {{ t('放弃修改') }}
          </button>
          <button
            class="lume-unsaved__button lume-unsaved__button--primary"
            type="button"
            :disabled="busy"
            @click="emit('save')"
          >
            {{ t('保存') }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.lume-unsaved {
  position: fixed;
  inset: 0;
  z-index: var(--lume-z-modal);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  padding: var(--lume-space-6);
  background-color: rgba(10, 10, 10, 0.34);
  backdrop-filter: blur(5px);
}

.lume-unsaved__dialog {
  width: min(480px, 100%);
  padding: var(--lume-space-5);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-lg);
  background-color: var(--lume-bg-surface);
  color: var(--lume-text-primary);
  box-shadow: var(--lume-shadow-lg);
}

.lume-unsaved__message {
  min-width: 0;
}

.lume-unsaved__title {
  margin: 0;
  font-size: var(--lume-font-size-base);
  font-weight: var(--lume-font-weight-semibold);
}

.lume-unsaved__description {
  margin: var(--lume-space-2) 0 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-sm);
  line-height: var(--lume-line-height-normal);
}

.lume-unsaved__filename {
  display: inline-block;
  max-width: 190px;
  overflow: hidden;
  color: var(--lume-accent-default);
  font-weight: var(--lume-font-weight-medium);
  text-overflow: ellipsis;
  vertical-align: bottom;
  white-space: nowrap;
}

.lume-unsaved__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--lume-space-2);
  margin-top: var(--lume-space-5);
}

.lume-unsaved__button {
  height: 30px;
  min-width: 64px;
  padding: 0 var(--lume-space-4);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-md);
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-sm);
  cursor: pointer;
  transition:
    border-color var(--lume-transition-fast),
    background-color var(--lume-transition-fast);
}

.lume-unsaved__button:hover {
  border-color: var(--lume-border-strong);
}

.lume-unsaved__button--primary {
  border-color: var(--lume-accent-default);
  background-color: var(--lume-accent-default);
  color: var(--lume-accent-contrast);
}

.lume-unsaved__button--primary:hover {
  border-color: var(--lume-accent-hover);
  background-color: var(--lume-accent-hover);
}

.lume-unsaved__button:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 2px;
}
</style>
