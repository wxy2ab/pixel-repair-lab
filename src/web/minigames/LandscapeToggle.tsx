import { useLayoutEffect, useState } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { useGameFullscreen } from '../useGameFullscreen'

// Landscape is an explicit choice within one fullscreen session. The CSS stage
// also works in WebViews and browsers that cannot lock the device orientation.
export function useMiniGameView() {
  const view = useGameFullscreen()
  const [landscape, setLandscape] = useState(false)
  useLayoutEffect(() => {
    if (!landscape) return
    if (!view.fullscreen) {
      setLandscape(false)
      return
    }
    const orientation = screen.orientation as ScreenOrientation & { lock?(mode: 'landscape'): Promise<void> }
    if (!orientation?.lock || !orientation.unlock) return
    let requested = true
    try {
      void orientation.lock('landscape').catch(() => { requested = false })
    } catch {
      return
    }
    return () => {
      // The browser may already have released the lock on system Back.
      try { if (requested) orientation.unlock() } catch { /* The document is no longer active. */ }
    }
  }, [landscape, view.fullscreen])
  return { ...view, landscape: view.fullscreen && landscape, setLandscape }
}

export function LandscapeToggle({ locale, landscape, setLandscape }: {
  locale: Locale; landscape: boolean; setLandscape: (active: boolean) => void
}) {
  const zh = locale === 'zh'
  return <button type="button" className="subtle-button mini-landscape-toggle" aria-pressed={landscape}
    onClick={() => setLandscape(!landscape)}>
    <Icon name="landscape" size={19} />
    {landscape ? (zh ? '退出横屏' : 'Exit landscape') : (zh ? '横屏' : 'Landscape')}
  </button>
}
