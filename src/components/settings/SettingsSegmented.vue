<script setup lang="ts" generic="T extends string | number">
/**
 * SettingsSegmented - 苹果风格行内分段控制器
 *
 * 在液态玻璃模式下自动复用 WebGL 透镜滑块（GlassSegmentedTabs），
 * 在标准模式下呈现简洁的原生分段胶囊。
 */
import { computed } from 'vue'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { GlassSegmentedTabs } from '@/ui/glass/components'

export interface SegmentedOption<V extends string | number = string> {
  value: V
  label: string
}

const props = defineProps<{
  label: string
  description?: string
  options: readonly SegmentedOption<T>[]
  disabled?: boolean
}>()

const model = defineModel<T>({ required: true })

const stringOptions = computed(() =>
  props.options.map((option) => ({
    value: String(option.value),
    label: option.label,
  })),
)

const stringValue = computed({
  get: () => String(model.value),
  set: (next: string) => {
    const matched = props.options.find((option) => String(option.value) === next)
    if (matched) model.value = matched.value
  },
})
</script>

<template>
  <div class="lume-settings-segmented" :class="{ 'is-disabled': disabled }">
    <div class="lume-settings-segmented__copy">
      <span class="lume-settings-segmented__label">{{ label }}</span>
      <p v-if="description" class="lume-settings-segmented__description">{{ description }}</p>
    </div>

    <div class="lume-settings-segmented__control">
      <GlassSegmentedTabs
        v-if="glassEnabled"
        v-model="stringValue"
        :label="label"
        :options="stringOptions"
        :disabled="disabled"
      />
      <div
        v-else
        class="lume-settings-segmented__track"
        role="radiogroup"
        :aria-label="label"
      >
        <button
          v-for="option in options"
          :key="String(option.value)"
          type="button"
          role="radio"
          class="lume-settings-segmented__button"
          :class="{ 'lume-settings-segmented__button--active': model === option.value }"
          :aria-checked="model === option.value"
          :disabled="disabled"
          @click="model = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lume-settings-segmented {
  display: flex;
  min-height: 46px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 14px;
}

.lume-settings-segmented.is-disabled {
  opacity: 0.5;
}

.lume-settings-segmented__copy {
  min-width: 0;
  flex: 1;
}

.lume-settings-segmented__label {
  display: block;
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
}

.lume-settings-segmented__description {
  margin: 2px 0 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.lume-settings-segmented__control {
  flex-shrink: 0;
  max-width: 100%;
}

.lume-settings-segmented__control :deep(.lume-glass-segmented-tabs [role='radio']) {
  min-width: 58px;
  padding: 0 11px;
}

.lume-settings-segmented__track {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: var(--lume-bg-surface-raised);
  box-shadow: inset 0 0 0 1px var(--lume-border-subtle);
}

.lume-settings-segmented__button {
  min-width: 54px;
  height: 26px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-xs);
  font-weight: var(--lume-font-weight-medium);
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast),
    box-shadow var(--lume-transition-fast);
}

.lume-settings-segmented__button:hover:not(:disabled) {
  color: var(--lume-text-primary);
}

.lume-settings-segmented__button--active {
  background: var(--lume-segmented-active-bg);
  color: var(--lume-text-primary);
  font-weight: var(--lume-font-weight-semibold);
  box-shadow: var(--lume-shadow-xs);
}

.lume-settings-segmented__button:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: -2px;
}

@container lume-settings-content (max-width: 440px) {
  .lume-settings-segmented {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .lume-settings-segmented__control {
    align-self: flex-start;
  }
}
</style>
