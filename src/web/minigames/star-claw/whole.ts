// A browser can enlarge a whole page with two fingers. That helps with the small type of a menu. Over a field, though, two fingers move the camera, and a page that came in enlarged could never be made whole again.
import { useEffect } from 'react'

/** Measured against the page, since a phone that asks for the computer version of a site starts far below 1. */
const large = () => (window.visualViewport?.width ?? Infinity) < document.documentElement.clientWidth * .99
let pending = false

/** Shows the page whole. Phones take the limit from the line in which a page states its size; computers do not read that line. */
export function whole() {
  const line = document.querySelector<HTMLMetaElement>('meta[name=viewport]')
  if (!line || pending || !large()) return
  const said = line.content
  pending = true; line.content = said + ', maximum-scale=1'
  setTimeout(() => { line.content = said; pending = false }, 300)
}

/** For everything with a camera: the page comes in whole. Where that cannot be done for the player, `data-large` leaves two fingers to the browser until the page is whole. */
export function useWhole() {
  useEffect(() => {
    const root = document.documentElement, view = window.visualViewport, look = () => { root.toggleAttribute('data-large', large()) }
    whole(); look(); view?.addEventListener('resize', look)
    return () => { view?.removeEventListener('resize', look); root.removeAttribute('data-large') }
  }, [])
}

/** How much closer the wheel brings a camera; 1 when the browser is to have it. Two fingers on a trackpad arrive as a wheel with the control key down, in steps of their own. */
export function roll(event: WheelEvent, rate = .0016) {
  const step = Math.max(-240, Math.min(240, event.deltaY * (event.deltaMode === 1 ? 33 : 1)))
  if (event.ctrlKey && step > 0 && large()) return 1
  event.preventDefault()
  return Math.exp(event.ctrlKey ? -Math.max(-20, Math.min(20, step)) * .01 : -step * rate)
}
