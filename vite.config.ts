import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { DEFAULT_CHANGELOG_PATH, extractReleaseNotes } from './scripts/release-notes.mjs'

const VIRTUAL_RELEASE_NOTES_ID = 'virtual:release-notes'
const RESOLVED_RELEASE_NOTES_ID = `\0${VIRTUAL_RELEASE_NOTES_ID}`
const PACKAGE_JSON_PATH = fileURLToPath(new URL('./package.json', import.meta.url))

function releaseNotesPlugin(): Plugin {
  return {
    name: 'lume-release-notes',
    resolveId(id) {
      if (id === VIRTUAL_RELEASE_NOTES_ID) return RESOLVED_RELEASE_NOTES_ID
    },
    load(id) {
      if (id !== RESOLVED_RELEASE_NOTES_ID) return
      this.addWatchFile(PACKAGE_JSON_PATH)
      this.addWatchFile(DEFAULT_CHANGELOG_PATH)
      const pkg = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')) as { version?: string }
      const { notes } = extractReleaseNotes(pkg.version ?? '')
      return `export default ${JSON.stringify(notes)}\n`
    },
    handleHotUpdate({ file, server }) {
      const normalized = file.replace(/\\/g, '/')
      if (
        normalized === DEFAULT_CHANGELOG_PATH.replace(/\\/g, '/') ||
        normalized === PACKAGE_JSON_PATH.replace(/\\/g, '/')
      ) {
        const mod = server.moduleGraph.getModuleById(RESOLVED_RELEASE_NOTES_ID)
        if (mod) {
          server.moduleGraph.invalidateModule(mod)
          return [mod]
        }
      }
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss(), releaseNotesPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@components': fileURLToPath(new URL('./src/components', import.meta.url)),
      '@composables': fileURLToPath(new URL('./src/composables', import.meta.url)),
      '@stores': fileURLToPath(new URL('./src/stores', import.meta.url)),
      '@styles': fileURLToPath(new URL('./src/styles', import.meta.url)),
      '@utils': fileURLToPath(new URL('./src/utils', import.meta.url)),
      '@types': fileURLToPath(new URL('./src/types', import.meta.url)),
    },
  },
  // Tauri 期望前端开发服务器运行在固定端口
  server: {
    port: 1420,
    strictPort: true,
  },
  // Tauri 构建产物输出目录约定
  build: {
    target: 'es2021',
    outDir: 'dist',
    emptyOutDir: true,
  },
  // Tauri WebView 环境兼容
  clearScreen: false,
})