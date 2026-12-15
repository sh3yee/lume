<script setup lang="ts">
import { LoaderCircle, RotateCcw } from 'lucide-vue-next'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { GlassButton } from '@/ui/glass/components'
import type { GlassButtonIcon, GlassButtonSize } from '@/ui/glass/GlassButton.vue'

withDefaults(
  defineProps<{
    label: string
    icon?: GlassButtonIcon
    disabled?: boolean
    size?: GlassButtonSize
  }>(),
  {
    icon: undefined,
    disabled: false,
    size: 'xs',
  },
)

const emit = defineEmits<{
  click: []
}>()
</script>

<template>
  <GlassButton
    v-if="glassEnabled"
    :label="label"
    :icon="icon"
    :disabled="disabled"
    :size="size"
    :on-click="() => emit('click')"
  />
  <button
    v-else
    type="button"
    class="lume-settings-reset-btn"
    :disabled="disabled"
    @click="emit('click')"
  >
    <LoaderCircle
      v-if="icon === 'spinner'"
      class="lume-settings-btn-spinner"
      :size="13"
      :stroke-width="2"
      aria-hidden="true"
    />
    <RotateCcw
      v-else-if="icon === 'reset'"
      :size="13"
      :stroke-width="1.8"
      aria-hidden="true"
    />
    {{ label }}
  </button>
</template>

<style scoped>
.lume-settings-btn-spinner {
  animation: lume-settings-btn-spin 1s linear infinite;
}

@keyframes lume-settings-btn-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
