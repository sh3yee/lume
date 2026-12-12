/**
 * useFileDrop - 应用文件拖放生命周期
 *
 * 区分拖入编辑器的图片与拖入应用的 Markdown 文件，并串行处理文件打开任务。
 */
import { t } from '@/app/i18n'
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { onFileDragDrop, type FileDragDropEvent } from '@/platform/tauri/window'
import { isTauri } from '@/platform/tauri/client'
import { startupFilePaths, onOpenFileRequest } from '@/platform/tauri/system'

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'svg', 'ico'])

export function useFileDrop(
  viewMode: Ref<'wysiwyg' | 'source'>,
  openFilesFromPaths: (paths: string[]) => Promise<{
    opened: number
    rejected: Array<{ path: string; message: string }>
  }>,
  showMessage: (message: string) => void,
  dismissMessage: () => void,
) {
  const fileDragPaths = ref<string[]>([])
  let unlistenFileDragDrop: (() => void) | null = null
  let unlistenOpenRequest: (() => void) | null = null
  let fileDropQueue = Promise.resolve()

  async function handleDroppedFiles(paths: string[]) {
    const result = await openFilesFromPaths(paths)
    if (result.rejected.length === 0) return

    const prefix = result.opened > 0 ? t('已打开 {0} 个文件；', result.opened) : ''
    const firstError = result.rejected[0].message
    const remaining =
      result.rejected.length > 1 ? t('，另有 {0} 个文件未打开', result.rejected.length - 1) : ''
    showMessage(`${prefix}${firstError}${remaining}`)
  }

  function queueDroppedFiles(paths: string[]) {
    fileDragPaths.value = []
    fileDropQueue = fileDropQueue
      .then(() => handleDroppedFiles(paths))
      .catch(() => showMessage(t('打开拖入文件失败')))
  }

  function isImagePath(path: string) {
    const extension = path.split('.').at(-1)?.toLowerCase()
    return extension ? IMAGE_EXTENSIONS.has(extension) : false
  }

  function getDropPoint(position: { x: number; y: number }) {
    const scale = window.devicePixelRatio || 1
    return { x: position.x / scale, y: position.y / scale }
  }

  function handleFileDragDrop(event: FileDragDropEvent) {
    if (event.type === 'enter') {
      dismissMessage()
      fileDragPaths.value = event.paths
      return
    }
    if (event.type === 'drop') {
      const point = getDropPoint(event.position)
      const editorBounds = document
        .querySelector(viewMode.value === 'wysiwyg' ? '.lume-wysiwyg-pane' : '.text-editor')
        ?.getBoundingClientRect()
      const droppedInEditor =
        editorBounds &&
        point.x >= editorBounds.left &&
        point.x <= editorBounds.right &&
        point.y >= editorBounds.top &&
        point.y <= editorBounds.bottom
      const imagePaths =
        droppedInEditor && viewMode.value === 'wysiwyg' ? event.paths.filter(isImagePath) : []
      const otherPaths = event.paths.filter((path) => !imagePaths.includes(path))

      fileDragPaths.value = []
      if (imagePaths.length > 0) {
        window.dispatchEvent(
          new CustomEvent('lume:image-drop', {
            detail: { paths: imagePaths, x: point.x, y: point.y },
          }),
        )
      }
      if (otherPaths.length > 0) queueDroppedFiles(otherPaths)
      return
    }
    if (event.type === 'leave') fileDragPaths.value = []
  }

  onMounted(async () => {
    unlistenFileDragDrop = await onFileDragDrop(handleFileDragDrop).catch(() => null)
    // 第二次启动由单实例插件转交路径；已有标签会被激活，不会重复打开。
    unlistenOpenRequest = await onOpenFileRequest((paths) => queueDroppedFiles(paths)).catch(
      () => null,
    )
    if (isTauri()) {
      const startupPaths = await startupFilePaths().catch(() => [])
      if (startupPaths.length > 0) await handleDroppedFiles(startupPaths)
    }
  })

  onBeforeUnmount(() => {
    unlistenFileDragDrop?.()
    unlistenOpenRequest?.()
  })

  return { fileDragPaths }
}
