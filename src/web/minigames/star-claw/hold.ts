// Fingers cannot hover. Resting on anything that carries an explanation, one brings up what a mouse would read there; what has no use of its own answers to a tap as well.
import { useEffect } from 'react'
import './hold.css'

/** Milliseconds a finger has to rest, and pixels it may wander meanwhile. */
const PATIENCE = 420, SLACK = 10
/** Keys in brackets are of no use to a finger. */
const KEYS = / ?[（(](?:[A-Z\d+−]|Esc|空格|space)[）)]/g

function listen() {
  const bubble = document.createElement('div'), off = new AbortController(), on = { capture: true, signal: off.signal }
  bubble.className = 'sc-bubble'; bubble.popover = 'manual'; bubble.ariaHidden = 'true'
  let finger: { id: number; x: number; y: number; node: HTMLElement } | null = null, waiting = 0, leaving = 0, told = false, mute = false
  const hide = () => { clearTimeout(waiting); clearTimeout(leaving); told = false; bubble.remove() }
  const tell = (node: HTMLElement) => {
    const text = node.title.replace(KEYS, '')
    // Nothing that is not written on it already.
    if (!text || text === node.innerText.trim() || !node.isConnected) return
    // Measured in the corner: a bubble that reaches past the edge even for a moment makes a phone widen the whole page.
    bubble.textContent = text; bubble.style.left = bubble.style.top = '0'; document.body.append(bubble); bubble.showPopover(); told = true
    const box = node.getBoundingClientRect(), { offsetWidth: wide, offsetHeight: high } = bubble, above = box.top - high - 12
    bubble.style.left = Math.max(10, Math.min(innerWidth - wide - 10, box.left + (box.width - wide) / 2)) + 'px'
    bubble.style.top = (above >= 8 ? above : Math.max(8, Math.min(innerHeight - high - 8, box.bottom + 12))) + 'px'
  }
  addEventListener('pointerdown', event => {
    hide(); mute = false; finger = null
    const target = event.target as Element
    if (event.pointerType === 'mouse' || !event.isPrimary || !target.closest?.('.star-claw, .sl-root')) return
    // The gift of a race is a small sign; the whole block around it speaks for it.
    const node = target.closest<HTMLElement>('[title]') ?? target.closest('.sc-army')?.querySelector<HTMLElement>('[title]')
    if (!node) return
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY, node }
    waiting = window.setTimeout(tell, PATIENCE, node)
  }, on)
  addEventListener('pointermove', event => { if (finger?.id === event.pointerId && Math.hypot(event.clientX - finger.x, event.clientY - finger.y) > SLACK) { finger = null; hide() } }, on)
  const lift = (event: PointerEvent) => {
    if (finger?.id !== event.pointerId) return
    const { node } = finger, idle = !node.closest('button, a, input, select, label')
    clearTimeout(waiting); finger = null
    if (event.type === 'pointercancel') { hide(); return }
    // Having read what a button does is no order yet.
    if (told) mute = !idle; else if (idle) tell(node)
    if (told) leaving = window.setTimeout(hide, 1400 + bubble.textContent!.length * 70)
  }
  addEventListener('pointerup', lift, on); addEventListener('pointercancel', lift, on)
  addEventListener('click', event => { if (mute && event.detail) { event.preventDefault(); event.stopPropagation() } mute = false }, on)
  // A phone would answer a resting finger with its own menu.
  addEventListener('contextmenu', event => { if (finger || told) event.preventDefault() }, on)
  return () => { hide(); off.abort() }
}
let users = 0, stop = () => {}
/** As long as somebody uses it, resting fingers are answered. */
export function useHold() { useEffect(() => { if (!users++) stop = listen(); return () => { if (!--users) stop() } }, []) }
