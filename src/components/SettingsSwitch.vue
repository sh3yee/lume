<script setup lang="ts">
import { useId } from 'vue'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { GlassSwitch } from '@/ui/glass/components'

defineProps<{ label: string; description?: string; disabled?: boolean }>()
const checked = defineModel<boolean>({ required: true })
const id = useId()
</script>

<template>
  <div class="lume-switch" :class="{ 'is-disabled': disabled }">
    <GlassSwitch
      v-if="glassEnabled"
      v-model="checked"
      :label="label"
      :description="description"
      :disabled="disabled"
    />
    <div v-else>
      <button
        :id="id"
        type="button"
        role="switch"
        :aria-checked="checked"
        :disabled="disabled"
        @click="checked = !checked"
      ></button>
      <label :for="id">
        <span>{{ label }}</span>
        <span v-if="description">{{ description }}</span>
      </label>
    </div>
  </div>
</template>

<style scoped>
.lume-switch {
  --padding: var(--lume-space-4);
  position: relative;
  display: flex;
  align-items: center;
  min-height: 64px;
  padding: var(--padding);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-md);
  background: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
}

.lume-switch:not(.is-disabled):hover {
  border-color: var(--lume-border-strong);
}
.is-disabled {
  opacity: 0.5;
}

.lume-switch > div,
.lume-switch :deep(> div > div) {
  width: 100%;
  display: flex;
  flex-direction: row-reverse;
  align-items: center;
  gap: var(--lume-space-3);
}
.lume-switch :deep(label) {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: var(--lume-space-2);
  overflow-wrap: anywhere;
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
  user-select: none;
}
.lume-switch:not(.is-disabled) :deep(label::before) {
  content: '';
  position: absolute;
  inset: 0;
  cursor: pointer;
}
.lume-switch :deep(label span + span) {
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-xs);
  font-weight: normal;
  line-height: 1.5;
}
.lume-switch :deep([role='switch']) {
  position: relative;
  width: 50px;
  height: 22px;
  z-index: 1;
  flex: none;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  overflow: visible;
  touch-action: none;
  cursor: pointer;
}
.lume-switch :deep([role='switch']:disabled) {
  cursor: default;
}
.lume-switch :deep([role='switch']:focus-visible) {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 3px;
}
.lume-switch :deep(canvas) {
  position: absolute;
  pointer-events: none;
  max-width: none;
}
/* Standard controls and glass controls before the renderer sets the canvas size. */
.lume-switch :deep([role='switch']:not(:has(canvas[width]))) {
  background: var(--lume-text-tertiary);
}
.lume-switch :deep([aria-checked='true']:not(:has(canvas[width]))) {
  background: var(--lume-accent-default);
}
.lume-switch :deep([role='switch']:not(:has(canvas[width]))::before) {
  content: '';
  position: absolute;
  inset: 2px auto 2px 2px;
  width: 28px;
  border-radius: inherit;
  background: white;
}
.lume-switch :deep([aria-checked='true']:not(:has(canvas[width]))::before) {
  left: auto;
  right: 2px;
}
</style>
