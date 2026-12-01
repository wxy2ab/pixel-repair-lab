import { useEffect, useRef, type RefObject } from 'react'

/** A presentation-only clock. Hidden time never accumulates or reaches the simulation. */
export function useSceneIdle(surface: RefObject<HTMLElement | null>, enabled: boolean, draw: RefObject<((seconds: number) => void) | undefined>) {
  const seconds = useRef(0)
  useEffect(() => {
    const element = surface.current
    if (!element || !enabled) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let timer: number | undefined
    function sync() {
      window.clearInterval(timer)
      if (!visible || document.hidden) return
      if (motion.matches) {
        draw.current?.(0)
        return
      }
      let last = performance.now()
      timer = window.setInterval(() => {
        const now = performance.now()
        seconds.current += Math.min(.25, (now - last) / 1000)
        last = now
        draw.current?.(seconds.current)
      }, 100)
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)
    motion.addEventListener('change', sync)
    return () => {
      window.clearInterval(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', sync)
    }
  }, [surface, enabled, draw])
}
