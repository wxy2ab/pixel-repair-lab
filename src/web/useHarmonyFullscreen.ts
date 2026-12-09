import { useLayoutEffect } from 'react'

declare global {
  interface Window {
    pixelRepairFullscreen?: { setActive(active: boolean): void }
  }
}

export function useHarmonyFullscreen(active: boolean, leave: () => void) {
  const bridge = window.pixelRepairFullscreen
  useLayoutEffect(() => {
    if (!bridge || !active) return
    const onBack = () => leave()
    window.addEventListener('pixel-repair-exit-fullscreen', onBack)
    bridge.setActive(true)
    return () => {
      window.removeEventListener('pixel-repair-exit-fullscreen', onBack)
      bridge.setActive(false)
    }
  }, [bridge, active, leave])
  return Boolean(bridge)
}
