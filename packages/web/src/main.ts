import { JIconPlugin } from '@jannchie/icons-vue'
import { createApp } from 'vue'

import App from './App.vue'
import { i18n } from './i18n'
import router from './router'
import { initTheme } from './lib/theme'
import './style.css'
import 'uno.css'

function applyPlatformClass(): void {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') {
    return
  }

  const userAgent = navigator.userAgent
  const isWindows = userAgent.includes('Windows')
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)

  if (isWindows && !isMobile) {
    document.documentElement.classList.add('platform-windows')
  }
}

applyPlatformClass()
initTheme()

const app = createApp(App)

app.use(i18n)
app.use(JIconPlugin, { size: 18, radius: 2, weight: 'regular' })
app.use(router)
app.mount('#app')
