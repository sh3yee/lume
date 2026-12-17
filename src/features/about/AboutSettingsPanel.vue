<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  ChevronRight,
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  RotateCw,
} from 'lucide-vue-next'
import MarkdownIt from 'markdown-it'
import { appInfo } from '@/app/appInfo'
import { t } from '@/app/i18n'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'
import { GlassActionButton } from '@/ui/glass/components'
import appLogoLight from '@/assets/lume-logo-light.png'
import appLogoDark from '@/assets/lume-logo-dark-v2.png'
import { isTauri } from '@/platform/tauri/client'
import { openWebUrl } from '@/platform/tauri/system'
import { useAppUpdater } from './useAppUpdater'

// 更新说明来自远程，仅解析 Markdown，不执行原始 HTML。
const releaseNotesMarkdown = new MarkdownIt({ html: false, linkify: true })

const { supported, status, update, error, busy, downloadPercent, check, download, install } =
  useAppUpdater()
const linkError = shallowRef('')
const glassRunning = shallowRef(false)

const updateStage = computed<'check' | 'download' | 'install'>(() => {
  if (status.value === 'ready' || status.value === 'installing') return 'install'
  if (status.value === 'available' || status.value === 'downloading') return 'download'
  return 'check'
})

const glassActionMeta = computed(() => {
  if (updateStage.value === 'install') {
    return {
      icon: 'restart' as const,
      label: t('安装并重启'),
      pendingLabel: t('正在安装…'),
      successLabel: t('即将重启…'),
      errorLabel: t('安装并重启'),
    }
  }
  if (updateStage.value === 'download') {
    return {
      icon: 'download' as const,
      label: t('下载更新'),
      pendingLabel: t('正在下载…'),
      successLabel: t('安装并重启'),
      errorLabel: t('下载更新'),
    }
  }
  return {
    icon: 'refresh' as const,
    label: t('检查更新'),
    pendingLabel: t('正在检查…'),
    successLabel: t('已是最新'),
    errorLabel: t('检查更新'),
  }
})

const handleGlassUpdateAction = async () => {
  const stage = updateStage.value
  glassRunning.value = true
  try {
    if (stage === 'install') await install()
    else if (stage === 'download') await download()
    else await check()
    if (error.value) throw new Error(error.value)
  } finally {
    glassRunning.value = false
  }
}

const renderedReleaseNotes = computed(() => releaseNotesMarkdown.render(update.value?.notes ?? ''))

const statusMessage = computed(() => {
  if (!supported) return t('在线更新仅适用于桌面应用。')
  if (status.value === 'checking') return t('正在检查更新…')
  if (status.value === 'latest') return t('当前已是最新版本。')
  if (status.value === 'available') return t('发现新版本 v{0}', update.value?.version ?? '')
  if (status.value === 'downloading') {
    return downloadPercent.value === null
      ? t('正在下载更新…')
      : t('正在下载更新… {0}%', downloadPercent.value)
  }
  if (status.value === 'ready') return t('更新已下载，可以安装并重启。')
  if (status.value === 'installing') return t('正在安装更新，即将重启…')
  return t('检查是否有可用的新版本。')
})

const handleOpenUrl = async (url: string) => {
  linkError.value = ''
  try {
    if (isTauri()) await openWebUrl(url)
    else window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    linkError.value = t('无法打开网页，请稍后重试。')
  }
}

const handleReleaseNotesClick = (event: MouseEvent) => {
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null
  if (!(link instanceof HTMLAnchorElement)) return
  event.preventDefault()
  if (link.protocol !== 'https:' && link.protocol !== 'http:') return
  void handleOpenUrl(link.href)
}
</script>

<template>
  <div class="lume-about">
    <header class="lume-about__brand">
      <img
        class="lume-about__logo lume-about__logo--light"
        :src="appLogoLight"
        alt=""
        aria-hidden="true"
      />
      <img
        class="lume-about__logo lume-about__logo--dark"
        :src="appLogoDark"
        alt=""
        aria-hidden="true"
      />
      <div>
        <h3 class="lume-about__name">{{ appInfo.name }}</h3>
        <p class="lume-about__tagline">{{ t('为文字留一束安静的光。') }}</p>
      </div>
    </header>

    <dl class="lume-about__metadata">
      <div class="lume-about__row">
        <dt>{{ t('版本') }}</dt>
        <dd>v{{ appInfo.version }}</dd>
      </div>
      <div class="lume-about__row">
        <dt>{{ t('作者') }}</dt>
        <dd>
          <a
            :href="appInfo.authorUrl"
            target="_blank"
            rel="noopener noreferrer"
            @click.prevent="handleOpenUrl(appInfo.authorUrl)"
          >
            {{ appInfo.author }}
            <ExternalLink :size="12" aria-hidden="true" />
          </a>
        </dd>
      </div>
      <div class="lume-about__row">
        <dt>{{ t('许可证') }}</dt>
        <dd>
          <a
            :href="`${appInfo.repositoryUrl}/blob/main/LICENSE.md`"
            target="_blank"
            rel="noopener noreferrer"
            @click.prevent="handleOpenUrl(`${appInfo.repositoryUrl}/blob/main/LICENSE.md`)"
          >
            {{ appInfo.license }}
          </a>
          <span class="lume-about__license-hint">{{ t('仅限非商业用途') }}</span>
        </dd>
      </div>
    </dl>

    <section class="lume-about__updates" aria-labelledby="app-update-title" :aria-busy="busy">
      <h4 id="app-update-title" class="lume-about__section-title">{{ t('软件更新') }}</h4>
      <div class="lume-about__update-content">
        <div class="lume-about__update-controls">
          <p class="lume-about__status" role="status" aria-live="polite">{{ statusMessage }}</p>
          <GlassActionButton
            v-if="glassEnabled"
            :label="glassActionMeta.label"
            :pending-label="glassActionMeta.pendingLabel"
            :success-label="glassActionMeta.successLabel"
            :error-label="glassActionMeta.errorLabel"
            :icon="glassActionMeta.icon"
            :disabled="(busy && !glassRunning) || (updateStage === 'check' && !supported)"
            :reset-after="updateStage === 'check' ? 2400 : 0"
            :reset-key="updateStage"
            :action="handleGlassUpdateAction"
          />
          <button
            v-else-if="status === 'ready' || status === 'installing'"
            class="lume-about__button"
            type="button"
            :disabled="busy"
            @click="install"
          >
            <LoaderCircle v-if="status === 'installing'" class="lume-about__spinner" :size="14" />
            <RotateCw v-else :size="14" />
            {{ status === 'installing' ? t('正在安装…') : t('安装并重启') }}
          </button>
          <button
            v-else-if="status === 'available' || status === 'downloading'"
            class="lume-about__button"
            type="button"
            :disabled="busy"
            @click="download"
          >
            <LoaderCircle v-if="status === 'downloading'" class="lume-about__spinner" :size="14" />
            <Download v-else :size="14" />
            {{ status === 'downloading' ? t('正在下载…') : t('下载更新') }}
          </button>
          <button
            v-else
            class="lume-about__button"
            type="button"
            :disabled="busy || !supported"
            @click="check"
          >
            <RefreshCw :size="14" :class="{ 'lume-about__spinner': status === 'checking' }" />
            {{ status === 'checking' ? t('正在检查…') : t('检查更新') }}
          </button>
        </div>
        <div
          v-if="status === 'downloading'"
          class="lume-about__progress"
          role="progressbar"
          :aria-label="t('更新下载进度')"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="downloadPercent ?? undefined"
        >
          <span
            class="lume-about__progress-fill"
            :class="{ 'lume-about__progress-fill--indeterminate': downloadPercent === null }"
            :style="downloadPercent === null ? undefined : { width: `${downloadPercent}%` }"
          ></span>
        </div>
        <p v-if="error" class="lume-about__error" role="alert">{{ error }}</p>
        <p v-if="status === 'ready' || status === 'installing'" class="lume-about__hint">
          {{ t('下载完成后可安装并重启，当前编辑会话将在重启后恢复。') }}
        </p>
        <details v-if="update?.notes" class="lume-about__release-notes">
          <summary class="lume-about__release-summary">
            <ChevronRight class="lume-about__release-icon" :size="14" aria-hidden="true" />
            {{ t('更新说明') }}
          </summary>
          <div
            class="lume-about__notes lume-markdown-content"
            @click="handleReleaseNotesClick"
            v-html="renderedReleaseNotes"
          ></div>
        </details>
      </div>
    </section>

    <div class="lume-about__row">
      <h4 class="lume-about__section-title">{{ t('相关链接') }}</h4>
      <nav class="lume-about__links" :aria-label="t('相关链接')">
        <a
          :href="appInfo.repositoryUrl"
          target="_blank"
          rel="noopener noreferrer"
          @click.prevent="handleOpenUrl(appInfo.repositoryUrl)"
        >
          {{ t('项目主页') }}
          <ExternalLink :size="12" aria-hidden="true" />
        </a>
        <a
          :href="appInfo.releasesUrl"
          target="_blank"
          rel="noopener noreferrer"
          @click.prevent="handleOpenUrl(appInfo.releasesUrl)"
        >
          {{ t('发布页面') }}
          <ExternalLink :size="12" aria-hidden="true" />
        </a>
      </nav>
    </div>
    <p v-if="linkError" class="lume-about__error" role="alert">{{ linkError }}</p>
  </div>
</template>

<style scoped>
.lume-about {
  --about-label-width: 72px;
  --about-column-gap: var(--lume-space-5);
  display: grid;
  gap: var(--lume-space-5);
  padding-block: var(--lume-space-3);
  font-size: var(--lume-font-size-sm);
}

.lume-about__brand,
.lume-about__row,
.lume-about__updates {
  display: grid;
  grid-template-columns: var(--about-label-width) minmax(0, 1fr);
  column-gap: var(--about-column-gap);
}

.lume-about__brand {
  align-items: center;
  margin-bottom: var(--lume-space-2);
}

.lume-about__logo {
  display: block;
  width: 64px;
  height: 64px;
  object-fit: contain;
  transform: translateX(-10px);
}

.lume-about__logo--dark {
  width: 66px;
  height: 66px;
  transform: translateX(-11px);
}

.lume-about__logo--dark,
:root[data-theme='dark'] .lume-about__logo--light {
  display: none;
}

:root[data-theme='dark'] .lume-about__logo--dark {
  display: block;
}

.lume-about__name {
  margin: 0 0 var(--lume-space-2);
  font-size: var(--lume-font-size-2xl);
  font-weight: var(--lume-font-weight-semibold);
}

.lume-about__tagline,
.lume-about__status {
  margin: 0;
  color: var(--lume-text-secondary);
  line-height: var(--lume-line-height-relaxed);
}

.lume-about__metadata {
  display: grid;
  gap: var(--lume-space-4);
  margin: 0;
}

.lume-about__row {
  line-height: var(--lume-line-height-relaxed);
}

.lume-about__row dt {
  color: var(--lume-text-secondary);
}

.lume-about__row dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.lume-about__license-hint {
  display: block;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
}

.lume-about__updates {
  align-items: start;
  padding-block: var(--lume-space-5);
  border-top: 1px solid var(--lume-border-subtle);
  border-bottom: 1px solid var(--lume-border-subtle);
}

.lume-about__update-content {
  display: grid;
  min-width: 0;
  gap: var(--lume-space-3);
}

.lume-about__section-title {
  margin: 0;
  color: var(--lume-text-secondary);
  font-size: inherit;
  font-weight: var(--lume-font-weight-regular);
  line-height: 32px;
}

.lume-about__update-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--lume-space-4);
}

.lume-about__status {
  min-width: 0;
  overflow-wrap: anywhere;
}

.lume-about__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: var(--lume-space-3);
  min-height: 32px;
  padding: var(--lume-space-3) var(--lume-space-4);
  border: 1px solid transparent;
  border-radius: 999px;
  font: inherit;
  cursor: pointer;
  background: var(--lume-apple-accent);
  color: #ffffff;
}

.lume-about__button:hover:not(:disabled) {
  background: var(--lume-apple-accent-hover);
}

.lume-about__button:disabled {
  cursor: default;
  opacity: 0.6;
}

.lume-about a {
  display: inline-flex;
  align-items: center;
  gap: var(--lume-space-2);
  color: var(--lume-accent-default);
  text-decoration: none;
}

.lume-about a:hover {
  text-decoration: underline;
}

.lume-about :is(a, button, summary):focus-visible,
.lume-about__notes :deep(a:focus-visible) {
  outline: 2px solid var(--lume-accent-default);
  outline-offset: 3px;
}

.lume-about__hint {
  margin: 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: var(--lume-line-height-relaxed);
}

.lume-about__error {
  margin: 0;
  color: var(--lume-color-danger);
  line-height: var(--lume-line-height-relaxed);
  overflow-wrap: anywhere;
}

.lume-about__progress {
  position: relative;
  width: 100%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--lume-border-subtle);
}

.lume-about__progress-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--lume-accent-default);
  transition: width 0.2s ease;
}

.lume-about__progress-fill--indeterminate {
  width: 40%;
  animation: lume-about-indeterminate 1.2s ease-in-out infinite;
}

@keyframes lume-about-indeterminate {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(250%);
  }
}

.lume-about__release-notes {
  width: 100%;
  color: var(--lume-text-secondary);
}

.lume-about__release-summary {
  display: flex;
  align-items: center;
  gap: var(--lume-space-2);
  list-style: none;
  cursor: pointer;
}

.lume-about__release-summary::-webkit-details-marker {
  display: none;
}

.lume-about__release-icon {
  flex-shrink: 0;
}

.lume-about__release-notes[open] .lume-about__release-icon {
  transform: rotate(90deg);
}

.lume-about__notes {
  min-width: 0;
  margin: var(--lume-space-4) 0 0;
  overflow-x: auto;
  overflow-wrap: anywhere;
  line-height: var(--lume-line-height-relaxed);
  user-select: text;
}

.lume-about__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--lume-space-3) var(--lume-space-5);
  min-height: 32px;
}

/* 更新进度在系统关闭动画时仍保留旋转，覆盖玻璃组件默认的呼吸效果。 */
.lume-about__update-controls :deep([data-glass-spin]),
.lume-about__spinner {
  animation: lume-about-spin 1s linear infinite;
}

@keyframes lume-about-spin {
  to {
    transform: rotate(360deg);
  }
}

@container lume-settings-content (max-width: 440px) {
  .lume-about__update-controls {
    flex-wrap: wrap;
  }
}
</style>
