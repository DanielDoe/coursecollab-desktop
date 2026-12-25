import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { installDesktopRefreshFetchBridge } from '@/lib/desktop-refresh-token'
import { installSessionExpiryFetchGuard } from '@/lib/session-expiry-logout'
import { RecoveryBoundary } from './router/Recovery'
import App from './App'
import './router/desktop-motion.css'

if (typeof window !== 'undefined') {
  window.__COURSE_COLLAB_DESKTOP__ = true
  document.documentElement.dataset.desktopApp = 'true'
  document.body.classList.add('cc-desktop-app')
  installDesktopRefreshFetchBridge()
  installSessionExpiryFetchGuard()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RecoveryBoundary><App /></RecoveryBoundary>
  </StrictMode>,
)
