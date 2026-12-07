import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

type ActionTap = { id: number; button: HTMLButtonElement; x: number; y: number; time: number; cancelled: boolean }

/** Keep short control taps reliable during steering and immediately after aiming a turret. */
export function useSurvivalActionTap(mode: 'playing' | 'placing' | null, isSteering: () => boolean) {
  const tap = useRef<ActionTap | null>(null)
  const handled = useRef<{ id: number; time: number; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!mode) return
    const reset = () => { tap.current = null }
    window.addEventListener('blur', reset)
    return () => { reset(); window.removeEventListener('blur', reset) }
  }, [mode])
  function cancel(e: PointerEvent<HTMLElement>) {
    if (tap.current?.id === e.pointerId) tap.current = null
  }
  return {
    onPointerDownCapture(e: PointerEvent<HTMLElement>) {
      handled.current = null
      if ((e.pointerType !== 'touch' && e.pointerType !== 'pen') || tap.current || !mode) return
      const button = (e.target as Element).closest('button')
      if (!button || button.disabled) return
      const permitted = mode === 'placing' ? e.isPrimary && button.closest('.survival-placement')
        : !e.isPrimary && isSteering() && button.closest('.survival-field-actions, .survival-toolbar')
      if (!permitted) return
      tap.current = { id: e.pointerId, button, x: e.clientX, y: e.clientY, time: e.timeStamp, cancelled: false }
      e.preventDefault()
    },
    onPointerMoveCapture(e: PointerEvent<HTMLElement>) {
      const active = tap.current
      if (active?.id !== e.pointerId || active.cancelled) return
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      active.cancelled = Math.hypot(e.clientX - active.x, e.clientY - active.y) > 12 || !active.button.contains(hit)
    },
    onPointerCancelCapture: cancel,
    onLostPointerCaptureCapture: cancel,
    onPointerUpCapture(e: PointerEvent<HTMLElement>) {
      const active = tap.current
      if (active?.id !== e.pointerId) return
      tap.current = null
      handled.current = { id: active.id, time: e.timeStamp, x: e.clientX, y: e.clientY }
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      if (!active.cancelled && e.timeStamp - active.time < 500 && Math.hypot(e.clientX - active.x, e.clientY - active.y) <= 12 &&
        mode && active.button.isConnected && active.button.contains(hit) && !active.button.disabled) active.button.click()
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      const previous = handled.current
      if (!previous || !e.nativeEvent.isTrusted || !e.detail || e.timeStamp - previous.time > 700) return
      // WebKit can send a click with a different pointer ID to the button now under the finger.
      // A fresh pointerdown has already cleared this record before any separate tap.
      const samePointer = 'pointerId' in e.nativeEvent && e.nativeEvent.pointerId === previous.id
      if (!samePointer && Math.hypot(e.clientX - previous.x, e.clientY - previous.y) > 12) return
      handled.current = null
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
