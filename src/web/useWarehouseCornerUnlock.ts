import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { Position } from '../shared/types'

export function useWarehouseCornerUnlock(host: RefObject<HTMLElement | null>) {
  const count = useRef(0)
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const [unlocked, setUnlocked] = useState(false)
  useLayoutEffect(() => {
    if (unlocked) return
    function reset() {
      count.current = 0
      press.current = null
    }
    function down(event: PointerEvent) {
      // A press with no matching board tap was a drag, a miss, or another control.
      if (press.current) reset()
      const target = event.target
      if (!event.isPrimary || event.button !== 0 || !(target instanceof Element) || !host.current?.contains(target)
        || !target.closest('.station-flat-board, .station-viewport canvas')) { reset(); return }
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }
    function move(event: PointerEvent) {
      const start = press.current
      if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) reset()
    }
    function click(event: MouseEvent) {
      // A keyboard/assistive activation has no preceding pointer gesture.
      if (event.detail === 0) reset()
    }
    const listeners = new AbortController()
    const options = { capture: true, passive: true, signal: listeners.signal }
    window.addEventListener('pointerdown', down, options)
    window.addEventListener('pointermove', move, options)
    window.addEventListener('click', click, options)
    for (const type of ['pointercancel', 'keydown', 'wheel', 'contextmenu', 'input']) {
      window.addEventListener(type, reset, options)
    }
    // Only losing the window interrupts the streak; cell focus may change during a tap.
    window.addEventListener('blur', reset, { signal: listeners.signal })
    document.addEventListener('visibilitychange', reset, options)
    return () => listeners.abort()
  }, [unlocked, host])

  const onCellTap = useCallback(({ x, y }: Position) => {
    if (!press.current) return
    // 2D mouse confirms at click; touch and 3D mouse confirm at pointerup.
    // Consume this press once even if the browser follows it with a native click.
    press.current = null
    count.current = x === 0 && y === 0 ? count.current + 1 : 0
    if (count.current === 11) setUnlocked(true)
  }, [])
  return { unlocked, onCellTap }
}
