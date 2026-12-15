<script setup lang="ts">
/**
 * AppActionMenu - 轻量级文档操作与设置菜单
 *
 * 玻璃模式下默认挂载在左下角状态栏（向上展开），
 * 当状态栏关闭时自动回退到标题栏右侧（向下展开），保持顶部视觉极致纯粹。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, MoreHorizontal } from 'lucide-vue-next'
import { t } from '@/app/i18n'
import { getShortcutCommand, getShortcutHint } from '@/app/preferences/useShortcutPreference'

interface ActionMenuItem {
  id: string
  label: string
  hint?: string
  checked?: boolean
  group: 'file' | 'view' | 'app'
  action: () => unknown
}

const props = withDefaults(
  defineProps<{
    sidebarVisible: boolean
    inspectorVisible: boolean
    placement?: 'top-start' | 'bottom-end'
    compact?: boolean
  }>(),
  {
    placement: 'top-start',
    compact: false,
  },
)

const emit = defineEmits<{
  open: []
  'save-file': []
  'open-export': []
  'toggle-sidebar': []
  'toggle-inspector': []
  'open-command-palette': []
  'open-settings': []
}>()

const MENU_WIDTH = 236
const EDGE_MARGIN = 8
const OFFSET = 6

const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLDivElement | null>(null)
const open = ref(false)
const menuStyle = ref<Record<string, string>>({})

const items = computed<ActionMenuItem[]>(() => [
  {
    id: 'save',
    label: t('保存'),
    hint: getShortcutHint('save-file'),
    group: 'file',
    action: () => emit('save-file'),
  },
  {
    id: 'export',
    label: t('导出…'),
    hint: getShortcutHint('export-file'),
    group: 'file',
    action: () => emit('open-export'),
  },
  {
    id: 'sidebar',
    label: t('文件栏'),
    hint: getShortcutHint('toggle-sidebar'),
    checked: props.sidebarVisible,
    group: 'view',
    action: () => emit('toggle-sidebar'),
  },
  {
    id: 'inspector',
    label: t('大纲与统计'),
    hint: getShortcutHint('toggle-inspector'),
    checked: props.inspectorVisible,
    group: 'view',
    action: () => emit('toggle-inspector'),
  },
  {
    id: 'commands',
    label: t('命令面板'),
    hint: getShortcutHint('open-command-palette'),
    group: 'app',
    action: () => emit('open-command-palette'),
  },
  {
    id: 'settings',
    label: t('偏好设置'),
    hint: getShortcutHint('toggle-settings'),
    group: 'app',
    action: () => emit('open-settings'),
  },
])

function updatePosition(measuredHeight = 232) {
  const bounds = triggerRef.value?.getBoundingClientRect()
  if (!bounds) return

  const width = Math.min(MENU_WIDTH, window.innerWidth - EDGE_MARGIN * 2)
  const rawLeft = props.placement === 'bottom-end' ? bounds.right - width : bounds.left
  const left = Math.max(EDGE_MARGIN, Math.min(rawLeft, window.innerWidth - width - EDGE_MARGIN))

  if (props.placement === 'top-start') {
    const spaceAbove = bounds.top - OFFSET - EDGE_MARGIN
    if (spaceAbove >= measuredHeight || spaceAbove >= window.innerHeight - bounds.bottom) {
      const bottom = Math.max(EDGE_MARGIN, window.innerHeight - bounds.top + OFFSET)
      menuStyle.value = { left: `${left}px`, bottom: `${bottom}px`, width: `${width}px` }
      return
    }
  }

  const rawTop = bounds.bottom + OFFSET
  const top = Math.max(
    EDGE_MARGIN,
    Math.min(rawTop, window.innerHeight - measuredHeight - EDGE_MARGIN),
  )
  menuStyle.value = { left: `${left}px`, top: `${top}px`, width: `${width}px` }
}

function close(restoreFocus = false) {
  if (!open.value) return
  open.value = false
  if (restoreFocus) triggerRef.value?.focus()
}

async function toggle() {
  if (open.value) {
    close(true)
    return
  }
  emit('open')
  updatePosition()
  open.value = true
  await nextTick()
  const rect = menuRef.value?.getBoundingClientRect()
  if (rect) updatePosition(rect.height)
  menuRef.value?.querySelector<HTMLButtonElement>('button')?.focus()
}

function handleSelect(item: ActionMenuItem) {
  close(true)
  void item.action()
}

function handleMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close(true)
    return
  }
  if (event.key === 'Tab') {
    close(true)
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return

  const buttons = Array.from(menuRef.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])
  if (buttons.length === 0) return
  event.preventDefault()

  const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (event.key === 'Home') buttons[0].focus()
  else if (event.key === 'End') buttons[buttons.length - 1].focus()
  else {
    const direction = event.key === 'ArrowDown' ? 1 : -1
    buttons[(currentIndex + direction + buttons.length) % buttons.length].focus()
  }
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') close(true)
  if (getShortcutCommand(event)) close()
}

const handleDismiss = () => close()

onMounted(() => {
  window.addEventListener('pointerdown', handleDismiss)
  window.addEventListener('blur', handleDismiss)
  window.addEventListener('resize', handleDismiss)
  window.addEventListener('keydown', handleWindowKeydown, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', handleDismiss)
  window.removeEventListener('blur', handleDismiss)
  window.removeEventListener('resize', handleDismiss)
  window.removeEventListener('keydown', handleWindowKeydown, true)
})

defineExpose({ close })
</script>

<template>
  <button
    ref="triggerRef"
    class="lume-app-menu__trigger"
    :class="{
      'lume-app-menu__trigger--compact': compact,
      'lume-app-menu__trigger--open': open,
    }"
    type="button"
    :title="t('更多操作')"
    :aria-label="t('更多操作')"
    aria-haspopup="menu"
    :aria-expanded="open"
    :aria-controls="open ? 'lume-app-action-menu' : undefined"
    @pointerdown.stop
    @contextmenu.stop
    @click="toggle"
    @keydown.down.prevent="toggle"
    @keydown.up.prevent="toggle"
  >
    <MoreHorizontal :size="compact ? 15 : 16" :stroke-width="1.75" aria-hidden="true" />
  </button>

  <Teleport to="body">
    <Transition :name="placement === 'top-start' ? 'lume-app-menu-up' : 'lume-app-menu-down'">
      <div
        v-if="open"
        id="lume-app-action-menu"
        ref="menuRef"
        class="lume-app-menu"
        role="menu"
        :aria-label="t('更多操作')"
        :style="menuStyle"
        @contextmenu.prevent
        @keydown="handleMenuKeydown"
        @pointerdown.stop
      >
        <template v-for="(item, index) in items" :key="item.id">
          <div
            v-if="index > 0 && items[index - 1].group !== item.group"
            class="lume-app-menu__separator"
            role="separator"
          ></div>
          <button
            class="lume-app-menu__item"
            type="button"
            :role="item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'"
            :aria-checked="item.checked"
            @click="handleSelect(item)"
          >
            <span class="lume-app-menu__check" aria-hidden="true">
              <Check v-if="item.checked" :size="13" :stroke-width="2.2" />
            </span>
            <span class="lume-app-menu__label">{{ item.label }}</span>
            <span v-if="item.hint" class="lume-app-menu__hint">{{ item.hint }}</span>
          </button>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lume-app-menu__trigger {
  width: 28px;
  height: 28px;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--lume-text-secondary);
  cursor: pointer;
  transition:
    background-color var(--lume-transition-fast),
    color var(--lume-transition-fast);
}

.lume-app-menu__trigger--compact {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--lume-text-tertiary);
}

.lume-app-menu__trigger:hover {
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
}

.lume-app-menu__trigger--open,
.lume-app-menu__trigger--open:hover {
  background-color: var(--lume-accent-subtle);
  color: var(--lume-accent-default);
}

.lume-app-menu__trigger:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: -2px;
}

.lume-app-menu {
  position: fixed;
  z-index: var(--lume-z-tooltip);
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  padding: 5px;
  border: 1px solid var(--lume-border-subtle);
  border-radius: 14px;
  background: var(--lume-bg-overlay);
  color: var(--lume-text-primary);
  box-shadow: var(--lume-shadow-lg);
  user-select: none;
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.lume-app-menu__separator {
  height: 1px;
  margin: 4px 10px;
  background: var(--lume-border-subtle);
}

.lume-app-menu__item {
  width: 100%;
  min-height: 30px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px 5px 6px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  font-size: var(--lume-font-size-sm);
  text-align: left;
  cursor: default;
  transition:
    background-color 110ms ease-out,
    color 110ms ease-out;
}

.lume-app-menu__check {
  width: 16px;
  height: 16px;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--lume-accent-default);
}

.lume-app-menu__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lume-app-menu__hint {
  flex-shrink: 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  font-variant-numeric: tabular-nums;
}

.lume-app-menu__item:hover,
.lume-app-menu__item:focus-visible {
  outline: none;
  background-color: var(--lume-bg-surface-raised);
  color: var(--lume-text-primary);
}

@media (prefers-reduced-motion: no-preference) {
  .lume-app-menu-up-enter-active,
  .lume-app-menu-down-enter-active {
    transition:
      opacity 150ms ease-out,
      transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .lume-app-menu-up-leave-active,
  .lume-app-menu-down-leave-active {
    transition:
      opacity 100ms ease-in,
      transform 100ms ease-in;
  }

  .lume-app-menu-up-enter-from,
  .lume-app-menu-up-leave-to {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }

  .lume-app-menu-down-enter-from,
  .lume-app-menu-down-leave-to {
    opacity: 0;
    transform: translateY(-4px) scale(0.97);
  }
}
</style>
