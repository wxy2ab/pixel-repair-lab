import { useCallback, useEffect, useRef, type PointerEvent } from 'react'

type Stick = {
  id: number; field: HTMLDivElement; bounds: DOMRect
  x: number; y: number; dx: number; dy: number
  touch: boolean; fixed: boolean
}

export function useSurvivalStick(enabled: boolean) {
  const stick = useRef<Stick | undefined>(undefined)
  const marker = useRef<HTMLSpanElement>(null)
  const clearStick = useCallback(() => {
    const active = stick.current
    stick.current = undefined
    if (marker.current) marker.current.hidden = true
    if (active?.field.hasPointerCapture(active.id)) active.field.releasePointerCapture(active.id)
  }, [])

  useEffect(() => {
    if (!enabled) return
    window.addEventListener('resize', clearStick)
    window.addEventListener('orientationchange', clearStick)
    return () => {
      window.removeEventListener('resize', clearStick)
      window.removeEventListener('orientationchange', clearStick)
      clearStick()
    }
  }, [enabled, clearStick])

  function update(active: Stick, clientX: number, clientY: number) {
    const dx = clientX - active.x, dy = clientY - active.y
    const distance = Math.hypot(dx, dy)
    const reach = active.touch ? 34 : 32
    const deadZone = active.touch ? 6 : 0
    const speed = distance <= deadZone ? 0 : Math.min(1, (distance - deadZone) / (reach - deadZone)) / distance
    active.dx = dx * speed
    active.dy = dy * speed
    // Move the floating base with an extended thumb so reversing never requires a long drag back.
    if (active.touch && !active.fixed && distance > reach) {
      active.x = clientX - active.dx * reach
      active.y = clientY - active.dy * reach
    }
    const disk = marker.current
    if (!disk) return
    const { left, top, width, height } = active.bounds
    const inset = active.touch ? 36 : 0
    disk.style.left = Math.min(width - inset, Math.max(inset, active.x - left)) + 'px'
    disk.style.top = Math.min(height - inset, Math.max(inset, active.y - top)) + 'px'
    disk.style.setProperty('--sx', (24 * active.dx) + 'px')
    disk.style.setProperty('--sy', (24 * active.dy) + 'px')
  }

  function startStick(e: PointerEvent<HTMLDivElement>) {
    if (!enabled || !e.isPrimary || e.button !== 0 || stick.current) return
    const field = e.currentTarget
    const touch = e.pointerType !== 'mouse'
    const pad = touch && e.target instanceof Element ? e.target.closest('.survival-stick-home')?.getBoundingClientRect() : undefined
    field.focus({ preventScroll: true })
    field.setPointerCapture(e.pointerId)
    const active: Stick = { id: e.pointerId, field, bounds: field.getBoundingClientRect(), touch, fixed: Boolean(pad),
      x: pad ? pad.left + pad.width / 2 : e.clientX, y: pad ? pad.top + pad.height / 2 : e.clientY, dx: 0, dy: 0 }
    stick.current = active
    if (marker.current) marker.current.hidden = false
    update(active, e.clientX, e.clientY)
  }
  function moveStick(e: PointerEvent<HTMLDivElement>) {
    const active = stick.current
    if (active?.id === e.pointerId) update(active, e.clientX, e.clientY)
  }
  function releaseStick(e: PointerEvent<HTMLDivElement>) {
    if (stick.current?.id === e.pointerId) clearStick()
  }
  return { stick, marker, clearStick, startStick, moveStick, releaseStick }
}
