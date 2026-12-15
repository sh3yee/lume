<script setup lang="ts">
import { createElement } from 'react'
import { Switch } from '../../../vendor/liquid-glass/controls/Switch'
import { useReactRoot } from './useReactRoot'

const props = defineProps<{ label: string; description?: string; disabled?: boolean }>()
const checked = defineModel<boolean>({ required: true })

useReactRoot(() =>
  createElement(Switch, {
    label: props.label,
    description: props.description,
    disabled: props.disabled,
    checked: checked.value,
    labelSide: 'left',
    size: 'sm',
    onChange: (value: boolean) => {
      checked.value = value
    },
  }),
)
</script>

<template>
  <div ref="host"></div>
</template>
