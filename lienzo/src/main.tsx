import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Development-only handle for automated tests (perf, e2e). Not present in production builds.
if (import.meta.env.DEV) {
  void Promise.all([import('./store/appStore'), import('./store/boardStore'), import('./model/factory')]).then(([a, b, f]) => {
    ;(window as unknown as Record<string, unknown>).__lienzo = { useApp: a.useApp, useBoard: b.useBoard, factory: f }
  })
}
