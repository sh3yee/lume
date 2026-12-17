import { createApp } from 'vue'
import App from './App.vue'
import './styles/index.css'

import { initializeDocumentSession } from '@/features/documents/model/useDocument'
import { showWindow } from '@/platform/tauri/window'
import { t } from '@/app/i18n'

initializeDocumentSession()
  .then(() => createApp(App).mount('#app'))
  .catch((error) => {
    console.error(error)
    const retry = document.createElement('button')
    retry.textContent = t('无法恢复会话，点击重试')
    retry.onclick = () => location.reload()
    document.getElementById('app')?.replaceChildren(retry)
    void showWindow()
  })
