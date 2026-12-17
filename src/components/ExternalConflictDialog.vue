<script setup lang="ts">
/** 外部文件变化冲突弹窗：任何选择都不会静默丢弃本地修改。 */
import { t } from '@/app/i18n'
import { ref, onMounted } from 'vue'
import { readDroppedMarkdownFile } from '@/platform/tauri/files'
const props = defineProps<{
  local: string
  path: string
  busy: boolean
  fileName: string
  deleted: boolean
}>()

const emit = defineEmits<{
  save: []
  archive: []
  relocate: []
  keep: []
  reload: []
}>()
const panel = ref<HTMLElement>()
onMounted(() => panel.value?.focus())
const disk = ref<string>()
const failure = ref('')
async function compare() {
  failure.value = ''
  try {
    disk.value = (await readDroppedMarkdownFile(props.path)).content
  } catch (error) {
    failure.value = t('读取外部版本失败：{0}', String(error))
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="lume-conflict" role="presentation">
      <section
        ref="panel"
        tabindex="-1"
        class="lume-conflict__dialog"
        :class="{ comparing: disk !== undefined }"
        aria-labelledby="conflict-title"
        role="alertdialog"
        aria-modal="true"
      >
        <h2 id="conflict-title">{{ t('文件在外部发生变化') }}</h2>
        <p v-if="deleted">
          <strong>{{ fileName }}</strong>
          {{ t('找不到原文件，本地内容已保留。') }}
        </p>
        <p v-else>
          <strong>{{ fileName }}</strong>
          {{ t('磁盘版本有变化或无法读取，已暂停自动保存。') }}
        </p>
        <p v-if="failure" role="alert">{{ failure }}</p>
        <div v-if="disk !== undefined" class="versions">
          <div>
            {{ t('本地修改') }}
            <pre tabindex="0">{{ local }}</pre>
          </div>
          <div>
            {{ t('磁盘版本') }}
            <pre tabindex="0">{{ disk }}</pre>
          </div>
        </div>
        <div class="lume-conflict__actions" :inert="busy">
          <button v-if="deleted" type="button" @click="emit('relocate')">
            {{ t('重新定位') }}
          </button>
          <button v-else type="button" @click="compare">{{ t('对比内容') }}</button>
          <button type="button" @click="emit('archive')">{{ t('保留为草稿') }}</button>
          <button type="button" @click="emit('save')">{{ t('另存为') }}</button>
          <button type="button" @click="emit('keep')">
            {{ deleted ? t('重新创建文件') : t('用本地修改覆盖磁盘') }}
          </button>
          <button
            v-if="!deleted"
            class="lume-conflict__primary"
            type="button"
            @click="emit('reload')"
          >
            {{ t('从磁盘重新加载') }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.lume-conflict {
  position: fixed;
  inset: 0;
  z-index: var(--lume-z-modal);
  display: grid;
  place-items: center;
  padding: var(--lume-space-6);
  background: rgba(10, 10, 10, 0.34);
  backdrop-filter: blur(5px);
}
.lume-conflict__dialog {
  width: min(560px, 100%);
  padding: var(--lume-space-5);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-lg);
  background: var(--lume-bg-surface);
  box-shadow: var(--lume-shadow-lg);
}
.lume-conflict h2 {
  margin: 0;
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-base);
}
.lume-conflict p {
  margin: var(--lume-space-3) 0 0;
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-sm);
  line-height: 1.6;
}
.lume-conflict__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--lume-space-2);
  margin-top: var(--lume-space-5);
}
.lume-conflict button {
  height: 32px;
  padding: 0 var(--lume-space-4);
  border: 1px solid var(--lume-border-default);
  border-radius: var(--lume-radius-md);
  background: var(--lume-bg-surface-raised);
  color: var(--lume-text-secondary);
  cursor: pointer;
}
.lume-conflict__primary {
  border-color: var(--lume-accent-default) !important;
  background: var(--lume-accent-default) !important;
  color: var(--lume-accent-contrast) !important;
}
.lume-conflict__dialog {
  max-height: 90vh;
  overscroll-behavior: contain;
  overflow: auto;
  overflow-wrap: anywhere;
  color: var(--lume-text-primary);
}
.comparing {
  width: min(960px, 100%);
}
.versions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--lume-space-3);
  margin-top: var(--lume-space-3);
}
.versions pre {
  white-space: pre-wrap;
  overscroll-behavior: contain;
  overflow: auto;
  height: 42vh;
  background: var(--lume-bg-surface-raised);
  padding: var(--lume-space-2);
}
.lume-conflict button:hover {
  border-color: var(--lume-border-strong);
}
.lume-conflict button:focus-visible {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 2px;
}
</style>
