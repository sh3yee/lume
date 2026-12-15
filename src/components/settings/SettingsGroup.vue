<script setup lang="ts">
/**
 * SettingsGroup - 苹果风格分组卡片容器（Inset Grouped List）
 *
 * 将同组内的开关、下拉、分段控制或表单行收纳在统一圆角卡片内，
 * 内部以极细缩进分割线隔开，减少视觉噪音与滚动高度。
 */
defineProps<{
  title?: string
  hint?: string
  headingId?: string
}>()
</script>

<template>
  <section class="lume-settings-group" :aria-labelledby="headingId">
    <div v-if="title || hint || $slots.action" class="lume-settings-group__head">
      <div class="lume-settings-group__copy">
        <h3 v-if="title" :id="headingId" class="lume-settings-group__title">{{ title }}</h3>
        <p v-if="hint" class="lume-settings-group__hint">{{ hint }}</p>
      </div>
      <div v-if="$slots.action" class="lume-settings-group__action">
        <slot name="action" />
      </div>
    </div>

    <div v-if="$slots.default" class="lume-settings-card">
      <slot />
    </div>

    <div v-if="$slots.footer" class="lume-settings-group__footer">
      <slot name="footer" />
    </div>
  </section>
</template>

<style scoped>
.lume-settings-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lume-settings-group + .lume-settings-group {
  margin-top: 20px;
}

.lume-settings-group__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 0 4px;
}

.lume-settings-group__copy {
  flex: 1 1 200px;
  min-width: 0;
}

.lume-settings-group__title {
  margin: 0;
  color: var(--lume-text-primary);
  font-size: 13px;
  font-weight: var(--lume-font-weight-semibold);
  letter-spacing: 0.01em;
}

.lume-settings-group__hint {
  margin: 3px 0 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: 1.45;
}

.lume-settings-group__action {
  flex-shrink: 0;
}

.lume-settings-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--lume-settings-card-border, var(--lume-border-subtle));
  border-radius: 12px;
  background: var(--lume-settings-card-bg, var(--lume-bg-surface));
  box-shadow: var(--lume-settings-card-shadow, var(--lume-shadow-xs));
  overflow: visible;
}

/* 卡片内部相邻行自动以极细发丝线隔开 */
.lume-settings-card > :deep(* + *) {
  position: relative;
}

.lume-settings-card > :deep(* + *)::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 14px;
  height: 1px;
  background: var(--lume-settings-row-divider, var(--lume-border-subtle));
  pointer-events: none;
}

/* 统一卡片内嵌控件（开关与下拉）的紧凑行高和内边距 */
.lume-settings-card > :deep(.lume-switch) {
  min-height: 46px;
  padding: 10px 14px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.lume-settings-card > :deep(.lume-switch:first-child) {
  border-top-left-radius: 12px;
  border-top-right-radius: 12px;
}

.lume-settings-card > :deep(.lume-switch:last-child) {
  border-bottom-left-radius: 12px;
  border-bottom-right-radius: 12px;
}

.lume-settings-card > :deep(.lume-switch:not(.is-disabled):hover) {
  border-color: transparent;
  background: var(--lume-settings-row-hover, color-mix(in srgb, var(--lume-text-primary) 2.5%, transparent));
}

.lume-settings-card :deep(.lume-settings-select) {
  min-height: 46px;
  padding: 8px 14px;
  gap: 16px;
}

.lume-settings-card :deep(.lume-settings-select__trigger) {
  min-height: 30px;
  padding: 5px 10px;
  border-color: var(--lume-border-subtle);
  border-radius: 8px;
  background: var(--lume-bg-surface-raised);
}

.lume-settings-card :deep(.lume-settings-select__trigger:hover) {
  border-color: var(--lume-border-default);
}

.lume-settings-group__footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
