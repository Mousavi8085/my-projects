import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

class Boundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  async refresh() {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations()
      await Promise.all((regs ?? []).map((r) => r.unregister()))
      await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
    } catch {
      /* ignore */
    }
    window.location.reload()
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, background: '#06191d', color: '#eaf6f4', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <div>
          <h2>Something went wrong / مشکلی پیش آمد</h2>
          <p dir="ltr" style={{ opacity: 0.7, fontSize: 13, wordBreak: 'break-word' }}>{this.state.error.message}</p>
          <button onClick={() => this.refresh()} style={{ marginTop: 16, padding: '12px 22px', borderRadius: 999, border: 0, background: '#d9b86c', color: '#06191d', fontWeight: 700, fontSize: 16 }}>
            Reload / بارگذاری دوباره
          </button>
        </div>
      </div>
    )
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </React.StrictMode>,
)

import { isNative } from "./native"
if ("serviceWorker" in navigator && import.meta.env.PROD && !isNative) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}))
}

// Stop pinch / double-tap page zoom (the map handles its own gestures)
for (const ev of ["gesturestart", "gesturechange", "gestureend"])
  document.addEventListener(ev, (e) => e.preventDefault())
let lastTouch = 0
document.addEventListener(
  "touchend",
  (e) => {
    const now = Date.now()
    if (now - lastTouch < 300 && !(e.target as HTMLElement).closest(".leaflet-container")) e.preventDefault()
    lastTouch = now
  },
  { passive: false },
)

// Track the truly visible height (Safari's floating toolbar can cover the bottom of the page),
// so the bottom bar and map controls always stay on screen.
function syncViewport() {
  const vv = window.visualViewport
  const h = vv ? vv.height + vv.offsetTop : window.innerHeight
  document.documentElement.style.setProperty("--vvh", `${Math.round(h)}px`)
}
syncViewport()
window.visualViewport?.addEventListener("resize", syncViewport)
window.visualViewport?.addEventListener("scroll", syncViewport)
window.addEventListener("resize", syncViewport)
