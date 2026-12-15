<script setup lang="ts" generic="T extends string | number">
import { t } from '@/app/i18n'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, ChevronDown, Search } from 'lucide-vue-next'
import { vLiquidGlass } from '@/ui/glass/directive'

const MENU_MAX_HEIGHT = 224
const MENU_GAP = 4
const MENU_INSET = 8
const COMPACT_MENU_MIN_WIDTH = 184

const props = defineProps<{
  id: string
  label: string
  triggerLabel?: string
  labelId?: string
  description?: string
  value: T
  options: readonly { value: T; label: string; group?: string; divider?: boolean }[]
  container: HTMLElement | null
  statusBar?: boolean
  compact?: boolean
  disabled?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  maxMenuHeight?: number
  createOption?: (
    query: string,
  ) => { value: T; label: string; group?: string; divider?: boolean } | null
}>()

const emit = defineEmits<{
  change: [value: T]
  open: []
  close: []
  search: [query: string]
}>()

const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLDivElement | null>(null)
const listRef = ref<HTMLDivElement | null>(null)
const searchRef = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const activeIndex = ref(0)
const navigating = ref(false)
const highlightActive = computed(() => !props.statusBar || navigating.value || !!query.value)
const pointToOption = (index: number) => {
  navigating.value = true
  activeIndex.value = index
}
const query = ref('')
const scrolling = ref(false)
let scrollTimer: number | undefined
const showScrollThumb = () => {
  if (!props.statusBar) return
  scrolling.value = true
  window.clearTimeout(scrollTimer)
  scrollTimer = window.setTimeout(() => {
    scrolling.value = false
  }, 650)
}
const menuPosition = ref({
  left: '0px',
  top: '0px',
  bottom: 'auto',
  width: '0px',
  maxHeight: '224px',
})
let searchText = ''
let lastSearchTime = 0

const selectedIndex = computed(() =>
  props.options.findIndex((option) => option.value === props.value),
)
const selectedLabel = computed(
  () => props.options[selectedIndex.value]?.label ?? String(props.value),
)
const filteredOptions = computed(() => {
  const search = props.searchable ? query.value.trim() : ''
  if (!search) return props.options
  const normalizedSearch = search.toLocaleLowerCase()
  const options = props.options.filter((option) =>
    option.label.toLocaleLowerCase().includes(normalizedSearch),
  )
  if (!props.options.some((option) => option.label.toLocaleLowerCase() === normalizedSearch)) {
    const option = props.createOption?.(search)
    if (option) options.push(option)
  }
  return options
})
const activeDescendant = computed(() =>
  isOpen.value && filteredOptions.value[activeIndex.value]
    ? `${props.id}-option-${activeIndex.value}`
    : undefined,
)

const handleClose = () => {
  if (!isOpen.value) return
  isOpen.value = false
  query.value = ''
  searchText = ''
  emit('close')
}

const scrollToActiveOption = () => {
  const option = listRef.value?.querySelector<HTMLElement>(
    `[data-option-index="${activeIndex.value}"]`,
  )
  option?.scrollIntoView({ block: 'nearest' })
}

const handleOpen = async (index = Math.max(0, selectedIndex.value), initialQuery = '') => {
  const trigger = triggerRef.value
  const container = props.container
  if (
    !trigger ||
    !container ||
    (container instanceof HTMLDialogElement && !container.open) ||
    props.disabled ||
    (!props.searchable && props.options.length === 0)
  )
    return

  // 浮层留在弹窗内，避开内容区裁剪，并按弹窗内部坐标定位。
  const bounds = container.getBoundingClientRect()
  const anchor = trigger.getBoundingClientRect()
  const originX = bounds.left + container.clientLeft
  const originY = bounds.top + container.clientTop
  const maxHeight = props.maxMenuHeight ?? MENU_MAX_HEIGHT
  if (props.statusBar) {
    const bar = trigger.closest('footer')?.getBoundingClientRect() ?? anchor
    const labelLeft =
      trigger.querySelector('.lume-settings-select__value')?.getBoundingClientRect().left ??
      anchor.left
    const width = Math.min(200, container.clientWidth - 24)
    // 对齐文字，左侧为边框、内边距和勾选标记留出 26px。
    const left = Math.max(
      12,
      Math.min(labelLeft - originX - 26, container.clientWidth - width - 12),
    )
    const bottom = container.clientHeight - (bar.top - originY) + 8
    menuPosition.value = {
      left: left + 'px',
      top: 'auto',
      bottom: bottom + 'px',
      width: width + 'px',
      maxHeight: Math.min(maxHeight, container.clientHeight - bottom - 12) + 'px',
    }
  } else {
    const preferredWidth = props.compact
      ? Math.max(anchor.width, COMPACT_MENU_MIN_WIDTH)
      : anchor.width
    const width = Math.min(preferredWidth, Math.max(0, container.clientWidth - MENU_INSET * 2))
    const left = Math.max(
      MENU_INSET,
      Math.min(anchor.left - originX, container.clientWidth - width - MENU_INSET),
    )
    menuPosition.value = {
      left: `${left}px`,
      top: `${anchor.bottom - originY + MENU_GAP}px`,
      bottom: 'auto',
      width: `${width}px`,
      maxHeight: `${maxHeight}px`,
    }
  }
  const wasOpen = isOpen.value
  navigating.value = false
  isOpen.value = true
  if (!wasOpen) emit('open')
  query.value = initialQuery
  activeIndex.value = index
  await nextTick()
  const menu = menuRef.value
  if (!menu || !isOpen.value) return

  if (!props.statusBar) {
    const below = Math.max(
      0,
      originY + container.clientHeight - MENU_INSET - anchor.bottom - MENU_GAP,
    )
    const above = Math.max(0, anchor.top - originY - MENU_INSET - MENU_GAP)
    const desiredHeight = Math.min(maxHeight, menu.scrollHeight + 2)
    const opensAbove = below < desiredHeight && above > below
    const height = Math.min(maxHeight, opensAbove ? above : below)

    menuPosition.value = {
      ...menuPosition.value,
      top: opensAbove ? 'auto' : `${anchor.bottom - originY + MENU_GAP}px`,
      bottom: opensAbove
        ? `${container.clientHeight - (anchor.top - originY) + MENU_GAP}px`
        : 'auto',
      maxHeight: `${height}px`,
    }
    await nextTick()
  }
  if (!isOpen.value) return
  searchRef.value?.focus()
  scrollToActiveOption()
}

const handleToggle = () => {
  if (isOpen.value) handleClose()
  else void handleOpen()
}

const handleSelect = (index: number) => {
  const option = filteredOptions.value[index]
  if (!option || props.disabled) return
  emit('change', option.value)
  handleClose()
  triggerRef.value?.focus()
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return
  if (event.key === 'Escape' && isOpen.value) {
    event.preventDefault()
    event.stopPropagation()
    handleClose()
    triggerRef.value?.focus()
    return
  }
  if (event.key === 'Tab') {
    handleClose()
    return
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    event.stopPropagation()
    if (isOpen.value) handleSelect(activeIndex.value)
    else void handleOpen()
    return
  }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault()
    event.stopPropagation()
    const last = filteredOptions.value.length - 1
    let index = Math.max(0, selectedIndex.value)
    if (event.key === 'Home') index = 0
    else if (event.key === 'End') index = last
    else if (isOpen.value)
      index = Math.max(0, Math.min(last, activeIndex.value + (event.key === 'ArrowDown' ? 1 : -1)))
    if (!isOpen.value) void handleOpen(index)
    else {
      activeIndex.value = index
      void nextTick(scrollToActiveOption)
    }
    return
  }
  if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return
  if (props.searchable) {
    event.preventDefault()
    void handleOpen(0, event.key)
    return
  }
  const now = Date.now()
  searchText = (now - lastSearchTime < 600 ? searchText : '') + event.key.toLowerCase()
  lastSearchTime = now
  const index = props.options.findIndex((option) =>
    option.label.toLowerCase().startsWith(searchText),
  )
  if (index < 0) return
  event.preventDefault()
  if (!isOpen.value) void handleOpen(index)
  else {
    activeIndex.value = index
    void nextTick(scrollToActiveOption)
  }
}

const handleSearchKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return
  if (event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    handleSelect(activeIndex.value)
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  navigating.value = true
  event.preventDefault()
  event.stopPropagation()
  activeIndex.value = Math.max(
    0,
    Math.min(
      filteredOptions.value.length - 1,
      activeIndex.value + (event.key === 'ArrowDown' ? 1 : -1),
    ),
  )
  void nextTick(scrollToActiveOption)
}

const handleMenuKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    handleClose()
    triggerRef.value?.focus()
    return
  }
  if (event.key !== 'Tab') return
  const controls = Array.from(
    menuRef.value?.querySelectorAll<HTMLElement>(
      'input, button, select, textarea, a[href], [tabindex]',
    ) ?? [],
  ).filter(
    (element) =>
      element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0,
  )
  const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1]
  if (boundary && document.activeElement !== boundary) return
  // 浮层在弹窗末尾，从边界回到触发器后交由浏览器继续原表单的 Tab 顺序。
  triggerRef.value?.focus()
  handleClose()
}

const handleOutsidePointerDown = (event: PointerEvent) => {
  const target = event.target as Node | null
  if (!triggerRef.value?.contains(target) && !menuRef.value?.contains(target)) handleClose()
}

const handleFocusIn = (event: FocusEvent) => {
  const target = event.target as Node | null
  if (!triggerRef.value?.contains(target) && !menuRef.value?.contains(target)) handleClose()
}

const handleScroll = (event: Event) => {
  if (!menuRef.value?.contains(event.target as Node | null)) handleClose()
}

watch(filteredOptions, (options) => {
  activeIndex.value = Math.max(
    0,
    options.findIndex((option) => option.value === props.value),
  )
  if (isOpen.value) void nextTick(scrollToActiveOption)
})

watch(query, (value) => emit('search', value), { flush: 'sync' })

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) handleClose()
  },
)

watch(
  () => props.container,
  (container, previous) => {
    previous?.removeEventListener('close', handleClose)
    container?.addEventListener('close', handleClose)
  },
  { immediate: true },
)

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointerDown)
  document.addEventListener('focusin', handleFocusIn)
  window.addEventListener('scroll', handleScroll, true)
  window.addEventListener('resize', handleClose)
  window.addEventListener('blur', handleClose)
})

onBeforeUnmount(() => {
  window.clearTimeout(scrollTimer)
  props.container?.removeEventListener('close', handleClose)
  document.removeEventListener('pointerdown', handleOutsidePointerDown)
  document.removeEventListener('focusin', handleFocusIn)
  window.removeEventListener('scroll', handleScroll, true)
  window.removeEventListener('resize', handleClose)
  window.removeEventListener('blur', handleClose)
})
</script>

<template>
  <div class="lume-settings-select" :class="{ 'lume-settings-select--compact': compact }">
    <div v-if="!labelId || description" class="lume-settings-select__copy">
      <label v-if="!labelId" :id="`${id}-label`" :for="id" class="lume-settings-select__label">
        {{ label }}
      </label>
      <p v-if="description" :id="`${id}-description`" class="lume-settings-select__description">
        {{ description }}
      </p>
    </div>
    <button
      :id="id"
      ref="triggerRef"
      class="lume-settings-select__trigger"
      type="button"
      :disabled="disabled"
      role="combobox"
      aria-haspopup="listbox"
      :aria-labelledby="labelId ?? `${id}-label`"
      :aria-describedby="description ? `${id}-description` : undefined"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? `${id}-listbox` : undefined"
      :aria-activedescendant="activeDescendant"
      @click="handleToggle"
      @keydown="handleKeydown"
    >
      <span class="lume-settings-select__value" :title="compact ? selectedLabel : undefined">
        {{ triggerLabel ?? selectedLabel }}
      </span>
      <ChevronDown v-if="!statusBar" :size="14" aria-hidden="true" />
    </button>
    <Teleport v-if="container && (statusBar || isOpen)" :to="container">
      <Transition name="language-menu" :css="!!statusBar">
        <div
          v-if="isOpen"
          ref="menuRef"
          v-liquid-glass="!compact || statusBar"
          class="lume-settings-select__menu"
          :class="{
            'lume-settings-select__menu--compact': compact && !statusBar,
            'lume-settings-select__menu--status': statusBar,
          }"
          :style="menuPosition"
          @contextmenu.prevent
          @keydown="handleMenuKeydown"
        >
          <div v-if="searchable" class="lume-settings-select__search">
            <Search v-if="statusBar" :size="14" :stroke-width="1.8" aria-hidden="true" />
            <input
              ref="searchRef"
              v-model="query"
              class="lume-settings-select__search-input"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="true"
              :aria-label="t('搜索{0}', label)"
              :aria-controls="`${id}-listbox`"
              :aria-activedescendant="activeDescendant"
              :placeholder="searchPlaceholder ?? t('搜索选项')"
              @keydown="handleSearchKeydown"
            />
          </div>
          <div
            :id="`${id}-listbox`"
            ref="listRef"
            class="lume-settings-select__list"
            :class="{ 'is-scrolling': scrolling }"
            role="listbox"
            tabindex="-1"
            :aria-labelledby="labelId ?? `${id}-label`"
            @scroll="showScrollThumb"
          >
            <template v-for="(option, index) in filteredOptions" :key="`${option.value}-${index}`">
              <div
                v-if="option.group && option.group !== filteredOptions[index - 1]?.group"
                class="lume-settings-select__group"
                role="presentation"
              >
                {{ option.group }}
              </div>
              <div
                v-if="option.divider && index && !query.trim()"
                class="language-divider"
                role="presentation"
              />
              <button
                :id="`${id}-option-${index}`"
                :data-option-index="index"
                class="lume-settings-select__option"
                :class="{ 'lume-settings-select__option--active': highlightActive && activeIndex === index }"
                type="button"
                role="option"
                tabindex="-1"
                :aria-selected="option.value === value"
                :title="compact ? option.label : undefined"
                @pointerdown.prevent
                @pointermove="pointToOption(index)"
                @click="handleSelect(index)"
              >
                <Check
                  v-if="statusBar && option.value === value"
                  class="language-check"
                  :size="14"
                  aria-hidden="true"
                />
                <slot name="option" :option="option" :active="activeIndex === index">
                  <span>{{ option.label }}</span>
                </slot>
                <span
                  v-if="statusBar && !value && option.value === value"
                  class="language-detected"
                  >{{ triggerLabel }}</span
                >
                <Check v-if="!statusBar && option.value === value" :size="14" aria-hidden="true" />
              </button>
            </template>
          </div>
          <p v-if="filteredOptions.length === 0" class="lume-settings-select__empty">
            {{ t('没有匹配的选项') }}
          </p>
          <div v-if="$slots.footer" class="lume-settings-select__footer">
            <slot name="footer" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.lume-settings-select {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, var(--lume-settings-control-width, 220px));
  min-width: 0;
  min-height: 52px;
  align-items: center;
  gap: var(--lume-space-6);
  padding: var(--lume-space-3) 0;
}

.lume-settings-select__copy {
  min-width: 0;
}

.lume-settings-select__label {
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
}

.lume-settings-select__description {
  margin: var(--lume-space-2) 0 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: var(--lume-line-height-normal);
  overflow-wrap: anywhere;
}

.lume-settings-select__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--lume-space-3);
  min-width: 0;
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-md);
  background: var(--lume-bg-surface);
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  text-align: left;
}

.lume-settings-select--compact {
  display: flex;
  min-height: 0;
  max-width: 100%;
  gap: 8px;
  padding: 0;
}

.lume-settings-select--compact .lume-settings-select__copy {
  flex-shrink: 0;
}

.lume-settings-select--compact .lume-settings-select__label {
  color: var(--lume-text-secondary);
  font-size: 12px;
  font-weight: normal;
}

.lume-settings-select--compact .lume-settings-select__trigger {
  width: auto;
  min-height: 28px;
  max-width: 280px;
  gap: 6px;
  padding: 4px 8px;
  background: var(--lume-bg-surface-raised);
  font-weight: var(--lume-font-weight-medium);
}

.lume-settings-select__trigger:hover {
  border-color: var(--lume-border-strong);
}

.lume-settings-select__trigger[aria-expanded='true'],
.lume-settings-select__trigger:focus-visible {
  outline: none;
  border-color: var(--lume-input-focus-border);
  background-color: var(--lume-input-focus-bg);
}

.lume-settings-select__value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lume-settings-select__trigger > svg {
  flex-shrink: 0;
  color: var(--lume-text-tertiary);
}

.lume-settings-select__menu {
  position: absolute;
  z-index: 1;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  overscroll-behavior: contain;
  padding: var(--lume-space-2);
  border: 1px solid var(--lume-glass-edge);
  border-radius: var(--lume-radius-md);
  background-color: color-mix(in srgb, var(--lume-bg-overlay) 82%, transparent);
  background-image: var(--lume-glass-reflection);
  backdrop-filter: var(--lume-glass-filter, blur(0px)) blur(12px);
  -webkit-backdrop-filter: var(--lume-glass-filter, blur(0px)) blur(12px);
  color: var(--lume-text-primary);
  box-shadow:
    inset 0 1px 0 var(--lume-glass-rim),
    0 8px 24px var(--lume-glass-depth),
    0 2px 6px var(--lume-glass-shadow);
}

@supports not (backdrop-filter: blur(1px)) {
  .lume-settings-select__menu {
    background: var(--lume-bg-overlay);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .lume-settings-select__menu {
    background: var(--lume-bg-surface);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

.lume-settings-select__search {
  flex-shrink: 0;
  padding: var(--lume-space-2);
  border-bottom: 1px solid var(--lume-border-subtle);
}

.lume-settings-select__search-input {
  width: 100%;
  min-height: 30px;
  padding: 5px var(--lume-space-2);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-sm);
  background: var(--lume-bg-surface);
  color: var(--lume-text-primary);
  font: inherit;
  font-size: var(--lume-font-size-sm);
}

.lume-settings-select__search-input:focus {
  outline: none;
  border-color: var(--lume-input-focus-border);
  background-color: var(--lume-input-focus-bg);
}

.lume-settings-select__list {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.lume-settings-select__group {
  padding: var(--lume-space-3) var(--lume-space-3) var(--lume-space-2);
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  font-weight: var(--lume-font-weight-medium);
}

.lume-settings-select__footer {
  flex-shrink: 0;
  padding: var(--lume-space-2);
  border-top: 1px solid var(--lume-border-subtle);
}

.lume-settings-select__empty {
  padding: var(--lume-space-3);
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-sm);
}

.lume-settings-select__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--lume-space-3);
  width: 100%;
  min-height: 32px;
  padding: 6px var(--lume-space-3);
  border-radius: var(--lume-radius-sm);
  font-size: var(--lume-font-size-sm);
  text-align: left;
}

.lume-settings-select__option--active {
  background: var(--lume-accent-subtle);
}

.lume-settings-select__option[aria-selected='true'] {
  color: var(--lume-accent-default);
}

.lume-settings-select__option > svg {
  flex-shrink: 0;
}

.lume-settings-select__menu--compact {
  padding: 4px;
  border-color: var(--lume-border-default);
  border-radius: var(--lume-radius-lg);
  background: var(--lume-bg-surface);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: var(--lume-shadow-lg);
}

.lume-settings-select__menu--compact .lume-settings-select__option {
  border: 0;
  background: transparent;
}

.lume-settings-select__menu--compact .lume-settings-select__option--active,
.lume-settings-select__menu--compact .lume-settings-select__option:hover {
  background: var(--lume-accent-subtle);
}

.lume-settings-select__menu--status {
  padding: 6px;
  border-radius: 14px;
  transform-origin: 26px bottom;
}
@supports (backdrop-filter: blur(1px)) {
  @media not (prefers-reduced-transparency: reduce) {
    .lume-settings-select__menu--status {
      background-color: color-mix(in srgb, var(--lume-bg-overlay) 68%, transparent);
      backdrop-filter: var(--lume-glass-filter, blur(0px)) blur(24px) saturate(145%);
    }
  }
}
.lume-settings-select__menu--status .lume-settings-select__option {
  position: relative;
  padding: 4px 8px 4px 19px;
  min-height: 28px;
  gap: 6px;
  color: var(--lume-text-primary);
  background: transparent;
  border: 0;
  border-radius: 7px;
}
.language-check {
  position: absolute;
  left: 2px;
  color: var(--lume-accent-default);
}
.language-detected {
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.language-divider {
  height: 1px;
  margin: 4px 7px;
  background: var(--lume-border-default);
}
.lume-settings-select__menu--status .lume-settings-select__option--active {
  background: var(--lume-apple-accent);
  color: white;
}
.lume-settings-select__option--active :is(.language-check, .language-detected) {
  color: inherit;
}
.lume-settings-select__menu--status .lume-settings-select__search {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 0 2px 4px;
  margin-bottom: 4px;
  color: var(--lume-text-tertiary);
}
.lume-settings-select__menu--status .lume-settings-select__search-input {
  padding: 0;
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  caret-color: var(--lume-accent-default);
}
.lume-settings-select__menu--status .lume-settings-select__list {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
.lume-settings-select__menu--status .is-scrolling {
  scrollbar-color: var(--lume-border-strong) transparent;
}
@media (prefers-reduced-motion: no-preference) {
  .language-menu-enter-active {
    transition:
      opacity 160ms ease-out,
      transform 160ms cubic-bezier(0.2, 0.8, 0.25, 1);
  }
  .language-menu-enter-from {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  .language-menu-leave-active {
    pointer-events: none;
    transition: opacity 100ms ease-in;
  }
  .language-menu-leave-to {
    opacity: 0;
  }
}

.lume-settings-select__menu--compact .lume-settings-select__option > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container lume-settings-content (max-width: 420px) {
  .lume-settings-select {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--lume-space-3);
  }
}
</style>
