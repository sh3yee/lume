<script setup lang="ts">
import { t } from '@/app/i18n'
import { computed, ref, watch } from 'vue'
import { open } from '@tauri-apps/plugin-dialog'
import { FolderOpen } from 'lucide-vue-next'
import { uploadImageFiles } from '@/platform/tauri/images'
import SettingsSelect from '@/components/SettingsSelect.vue'
import SettingsSwitch from '@/components/SettingsSwitch.vue'
import SettingsGroup from '@/components/settings/SettingsGroup.vue'
import SettingsButton from '@/components/settings/SettingsButton.vue'
import { imageSettings } from '../model/imageSettings'

defineProps<{
  container?: HTMLDialogElement | null
}>()

const validating = ref(false)
const validationResult = ref('')
const validationFailed = ref(false)
const argsText = ref(imageSettings.uploader.args.join('\n'))

const insertionOptions = computed(
  () =>
    [
      { value: 'original', label: t('保留图片原始位置') },
      { value: 'copy', label: t('复制图片到指定文件夹') },
      { value: 'upload', label: t('上传图片') },
    ] as const,
)
const insertionRules = computed(
  () =>
    [
      { key: 'applyToLocal', label: t('对本地图片应用上述规则') },
      { key: 'applyToRemote', label: t('对网络图片应用上述规则') },
      { key: 'allowYamlCopy', label: t('允许根据 YAML 设置复制图片到指定文件夹') },
      { key: 'allowYamlUpload', label: t('允许根据 YAML 设置自动上传图片') },
    ] as const,
)
const syntaxOptions = computed(
  () =>
    [
      { key: 'preferRelative', label: t('尽可能使用相对路径') },
      { key: 'ensureDotSlash', label: t('为相对路径添加 ./ 前缀') },
      { key: 'escapePath', label: t('插入时自动转义图片路径') },
    ] as const,
)

const handleChooseCopyFolder = async () => {
  try {
    const selected = await open({
      directory: true,
      multiple: false,
      title: t('选择图片复制文件夹'),
    })
    if (typeof selected === 'string') imageSettings.copyTo = selected
  } catch (error) {
    validationFailed.value = true
    validationResult.value = error instanceof Error ? error.message : String(error)
  }
}

const handleChooseUploader = async () => {
  try {
    const selected = await open({ multiple: false, title: t('选择图片上传程序') })
    if (typeof selected === 'string') imageSettings.uploader.program = selected
  } catch (error) {
    validationFailed.value = true
    validationResult.value = error instanceof Error ? error.message : String(error)
  }
}

const handleValidateUploader = async () => {
  if (validating.value || !imageSettings.uploader.program.trim()) return
  validationResult.value = ''
  validationFailed.value = false
  try {
    const selected = await open({
      multiple: false,
      title: t('选择一张图片验证上传器（将实际上传）'),
      filters: [
        {
          name: t('图片'),
          extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'],
        },
      ],
    })
    if (typeof selected !== 'string') return
    validating.value = true
    const assets = await uploadImageFiles([selected], null, 'uploader-validation', {
      program: imageSettings.uploader.program.trim(),
      args: [...imageSettings.uploader.args],
    })
    validationResult.value = t(
      '上传成功\n{0}',
      assets.map((asset) => asset.markdownPath).join('\n'),
    )
  } catch (error) {
    validationFailed.value = true
    validationResult.value = t(
      '上传失败：{0}',
      error instanceof Error ? error.message : String(error),
    )
  } finally {
    validating.value = false
  }
}

watch(argsText, (value) => {
  imageSettings.uploader.args = value.split(/\r?\n/).filter((arg) => arg.length > 0)
})
</script>

<template>
  <div class="lume-settings-panel">
    <SettingsGroup
      heading-id="image-insertion-label"
      :title="t('插入图片时')"
      :hint="t('适用于粘贴、拖放和从本地选择图片。')"
    >
      <SettingsSelect
        id="image-insert-action"
        :label="t('插入图片时的处理方式')"
        :value="imageSettings.insertAction"
        :options="insertionOptions"
        :container="container ?? null"
        @change="imageSettings.insertAction = $event"
      />
      <div v-if="imageSettings.insertAction === 'copy'" class="image-settings__field">
        <label for="image-copy-folder">{{ t('复制目标文件夹') }}</label>
        <div class="image-settings__input-row">
          <input
            id="image-copy-folder"
            v-model="imageSettings.copyTo"
            class="lume-settings-input"
            type="text"
            spellcheck="false"
            placeholder="${filename}.assets"
          />
          <button
            class="image-settings__icon-btn"
            type="button"
            :aria-label="t('选择图片复制文件夹')"
            @click="handleChooseCopyFolder"
          >
            <FolderOpen :size="15" />
          </button>
        </div>
        <p class="image-settings__note">
          {{ t('相对路径以文档所在文件夹为基准；') }}<code>${filename}</code>
          {{ t('代表文档名（不含扩展名）。') }}
          {{ t('保存时会将文档中的本地图片复制到此目录；分享文档时请同时带上图片文件夹。') }}
        </p>
      </div>
      <SettingsSwitch
        v-for="rule in insertionRules"
        :key="rule.key"
        v-model="imageSettings[rule.key]"
        :label="rule.label"
      />
      <template #footer>
        <p class="image-settings__footer-note">
          {{ t('文档中的') }} <code>typora-copy-images-to</code>
          {{ t('可单独指定复制目录，设置为') }} <code>upload</code> {{ t('时自动上传。') }}
        </p>
      </template>
    </SettingsGroup>

    <SettingsGroup
      heading-id="image-syntax-label"
      :title="t('图片路径格式')"
      :hint="t('转义会将空格等字符编码为 URL 格式，便于其他 Markdown 工具读取。')"
    >
      <SettingsSwitch
        v-for="option in syntaxOptions"
        :key="option.key"
        v-model="imageSettings[option.key]"
        :label="option.label"
        :disabled="option.key === 'ensureDotSlash' && !imageSettings.preferRelative"
      />
    </SettingsGroup>

    <SettingsGroup
      heading-id="image-uploader-label"
      :title="t('图片上传器')"
      :hint="t('使用已安装的 PicGo-Core、Upgit 或自定义上传程序。')"
    >
      <div class="image-settings__field">
        <label for="image-uploader-program">{{ t('程序路径或名称') }}</label>
        <div class="image-settings__input-row">
          <input
            id="image-uploader-program"
            v-model="imageSettings.uploader.program"
            class="lume-settings-input"
            type="text"
            spellcheck="false"
            :placeholder="t('例如 C:\\Tools\\picgo.exe')"
          />
          <button
            class="image-settings__icon-btn"
            type="button"
            :aria-label="t('选择图片上传程序')"
            @click="handleChooseUploader"
          >
            <FolderOpen :size="15" />
          </button>
        </div>
      </div>
      <div class="image-settings__field">
        <label for="image-uploader-args">{{ t('程序参数（每行一个）') }}</label>
        <textarea
          id="image-uploader-args"
          v-model="argsText"
          class="lume-settings-input image-settings__textarea"
          rows="3"
          spellcheck="false"
          placeholder="upload"
        />
        <p class="image-settings__note">
          {{ t('图片路径会自动追加到参数末尾。参数支持') }} <code>${filename}</code> {{ t('和') }}
          <code>${filepath}</code>{{ t('；含空格的参数无需加引号。') }}
        </p>
      </div>
      <div class="image-settings__validation">
        <SettingsButton
          :icon="validating ? 'spinner' : undefined"
          :label="validating ? t('正在上传…') : t('选择图片验证上传器')"
          :disabled="validating || !imageSettings.uploader.program.trim()"
          @click="handleValidateUploader"
        />
        <p class="image-settings__note">{{ t('验证会将所选图片实际上传到当前配置的图床。') }}</p>
      </div>
      <template v-if="validationResult" #footer>
        <pre
          class="image-settings__result"
          :class="{ 'image-settings__result--failed': validationFailed }"
          role="status"
          >{{ validationResult }}</pre
        >
      </template>
    </SettingsGroup>
  </div>
</template>

<style scoped>
.image-settings__field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}

.image-settings__field > label {
  color: var(--lume-text-primary);
  font-size: var(--lume-font-size-sm);
  font-weight: var(--lume-font-weight-medium);
}

.image-settings__input-row {
  display: flex;
  gap: 8px;
}

.image-settings__input-row input {
  flex: 1;
  min-width: 0;
}

.image-settings__icon-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--lume-border-default);
  border-radius: 8px;
  background: var(--lume-bg-surface-raised);
  color: var(--lume-text-secondary);
  cursor: pointer;
  transition:
    border-color var(--lume-transition-fast),
    color var(--lume-transition-fast),
    background-color var(--lume-transition-fast);
}

.image-settings__icon-btn:hover {
  border-color: var(--lume-border-strong);
  color: var(--lume-text-primary);
}

.image-settings__textarea {
  resize: vertical;
  min-height: 70px;
}

.image-settings__note,
.image-settings__footer-note {
  margin: 0;
  color: var(--lume-text-tertiary);
  font-size: var(--lume-font-size-xs);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.image-settings__footer-note {
  padding: 0 4px;
}

.image-settings__validation {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
}

.image-settings__result {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--lume-border-subtle);
  border-radius: 10px;
  background: var(--lume-settings-card-bg, var(--lume-bg-surface));
  color: var(--lume-text-secondary);
  font-size: var(--lume-font-size-xs);
  white-space: pre-wrap;
  word-break: break-all;
}

.image-settings__result--failed {
  border-color: var(--lume-color-danger);
  color: var(--lume-color-danger);
}

code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--lume-code-bg);
  font-family: var(--lume-font-mono);
  font-size: 0.92em;
}
</style>
