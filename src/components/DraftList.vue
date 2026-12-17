<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import {
  Check,
  ChevronRight,
  FileText,
  MoreHorizontal,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-vue-next'
import { language, t } from '@/app/i18n'
import { draftsExpanded, showDraftsRequest } from '@/app/preferences/sessionPreferences'
import {
  changeDraft,
  draftsRevision,
  listDrafts,
  type DraftSummary,
} from '@/features/documents/model/notebook'
import { useDocument } from '@/features/documents/model/useDocument'
import { useDocumentFileCommands } from '@/features/files/commands/useDocumentFileCommands'

const { reopenDraft } = useDocument()
const { saveDraftAs } = useDocumentFileCommands()
const formatter = computed(
  () => new Intl.DateTimeFormat(language.value, { dateStyle: 'short', timeStyle: 'short' }),
)
const menu = ref<HTMLElement>()
const selected = ref<DraftSummary>()
const items = ref<DraftSummary[]>([])
const more = ref(false)
const busy = ref(false)
const error = ref('')
const editing = ref('')
const title = ref('')
const heading = ref<HTMLButtonElement>()
const renameInput = ref<HTMLInputElement[]>()
let revision = 0

async function refresh(offset = 0) {
  const request = ++revision
  try {
    const rows = await listDrafts('', offset)
    if (request !== revision) return
    items.value = [...items.value.slice(0, offset), ...rows.slice(0, 50)]
    more.value = rows.length > 50
    error.value = ''
  } catch (reason) {
    if (request === revision) error.value = String(reason)
  }
}
watch(
  [draftsExpanded, draftsRevision],
  ([expanded]) => {
    menu.value?.hidePopover()
    if (expanded) void refresh()
    else {
      revision++
      items.value = []
      editing.value = ''
      more.value = false
    }
  },
  { immediate: true },
)

watch(
  showDraftsRequest,
  async (request) => {
    if (!request) return
    await nextTick()
    heading.value?.focus()
  },
  { immediate: true },
)

async function showMenu(event: MouseEvent, item: DraftSummary) {
  const anchor = (event.currentTarget as HTMLElement).getBoundingClientRect()
  selected.value = item
  await nextTick()
  const panel = menu.value
  if (!panel) return
  panel.showPopover()
  const x = event.type === 'contextmenu' ? event.clientX : anchor.right - panel.offsetWidth
  const y = event.type === 'contextmenu' ? event.clientY : anchor.bottom
  panel.style.left = Math.max(8, Math.min(x, window.innerWidth - panel.offsetWidth - 8)) + 'px'
  panel.style.top = Math.max(8, Math.min(y, window.innerHeight - panel.offsetHeight - 8)) + 'px'
  panel.querySelector('button')?.focus()
}

async function perform(action: () => Promise<unknown>) {
  if (busy.value) return
  menu.value?.hidePopover()
  busy.value = true
  error.value = ''
  try {
    await action()
    editing.value = ''
  } catch (reason) {
    error.value = String(reason)
  } finally {
    busy.value = false
  }
}

async function open(id: string) {
  await perform(async () => {
    if (!(await reopenDraft(id))) throw new Error(t('无法打开草稿，请重试。'))
  })
}

async function rename(item: DraftSummary) {
  menu.value?.hidePopover()
  editing.value = item.id
  title.value = item.title
  await nextTick()
  renameInput.value?.[0]?.select()
}

async function remove(item: DraftSummary) {
  await perform(async () => {
    const { confirm } = await import('@tauri-apps/plugin-dialog')
    if (
      await confirm(t('永久删除“{0}”？', item.title), {
        kind: 'warning',
        okLabel: t('删除'),
        cancelLabel: t('取消'),
      })
    )
      await changeDraft(item.id)
  })
}
</script>

<template>
  <section class="lume-sidebar__section" @contextmenu.stop.prevent>
    <button
      ref="heading"
      type="button"
      class="lume-sidebar__section-heading"
      :aria-expanded="draftsExpanded"
      @click="draftsExpanded = !draftsExpanded"
    >
      <ChevronRight
        class="lume-sidebar__section-chevron"
        :class="{ 'lume-sidebar__section-chevron--expanded': draftsExpanded }"
        :size="14"
        :stroke-width="1.7"
        aria-hidden="true"
      />
      <span>{{ t('草稿') }}</span>
    </button>
    <div v-if="draftsExpanded" class="lume-sidebar__editor-list" :inert="busy">
      <p v-if="error" role="alert" class="lume-sidebar__error">{{ error }}</p>
      <template v-for="item in items" :key="item.id">
        <form
          v-if="editing === item.id"
          class="lume-sidebar__create-row"
          @submit.prevent="title.trim() && perform(() => changeDraft(item.id, title.trim()))"
          @keydown.esc="editing = ''"
        >
          <FileText :size="16" :stroke-width="1.5" aria-hidden="true" />
          <input
            ref="renameInput"
            v-model="title"
            name="draft-title"
            autocomplete="off"
            maxlength="120"
            :aria-label="t('重命名')"
          />
          <button type="submit" :aria-label="t('确定')" :disabled="!title.trim()">
            <Check :size="14" aria-hidden="true" />
          </button>
          <button type="button" :aria-label="t('取消')" @click="editing = ''">
            <X :size="14" aria-hidden="true" />
          </button>
        </form>
        <div
          v-else
          class="lume-sidebar__editor-row"
          @contextmenu.prevent.stop="showMenu($event, item)"
        >
          <button
            class="lume-sidebar__editor-open"
            type="button"
            :title="[item.title, formatter.format(item.updated)].join('\n')"
            @click="open(item.id)"
          >
            <FileText :size="16" :stroke-width="1.5" aria-hidden="true" />
            <span class="lume-sidebar__file-name">{{ item.title }}</span>
          </button>
          <button
            class="lume-sidebar__editor-close"
            type="button"
            :title="t('更多操作')"
            :aria-label="t('更多操作') + ' · ' + item.title"
            @click="showMenu($event, item)"
          >
            <MoreHorizontal :size="14" :stroke-width="1.7" aria-hidden="true" />
          </button>
        </div>
      </template>
      <button
        v-if="more"
        type="button"
        class="lume-sidebar__section-heading"
        @click="refresh(items.length)"
      >
        {{ t('加载更多') }}
      </button>
      <div
        ref="menu"
        popover="auto"
        class="lume-sidebar__context-menu draft-actions"
        role="group"
        :aria-label="t('更多操作')"
      >
        <template v-if="selected">
          <button type="button" @click="rename(selected)">
            <Pencil :size="15" aria-hidden="true" />{{ t('重命名') }}
          </button>
          <button type="button" @click="perform(() => saveDraftAs(selected!.id))">
            <Save :size="15" aria-hidden="true" />{{ t('另存为') }}
          </button>
          <button type="button" class="lume-sidebar__danger-action" @click="remove(selected)">
            <Trash2 :size="15" aria-hidden="true" />{{ t('删除') }}
          </button>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.draft-actions {
  inset: auto;
  margin: 0;
}
.draft-actions button:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: -2px;
}
</style>
