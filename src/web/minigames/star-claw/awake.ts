// Keeps the screen lit while a battle fights by itself. Nobody touches the phone for minutes, and it would go dark in the middle.
import { useEffect } from 'react'

let wanted = 0, asking = false, lock: WakeLockSentinel | null = null, film: HTMLVideoElement | null = null

/** A home network speaks plain http, and there the browser hands out no lock. A picture that keeps playing has the same effect, as long as it is large; nobody sees it. */
function roll() {
  if (film) { void film.play().catch(() => {}); return }
  const sheet = document.createElement('canvas'), brush = sheet.getContext('2d')
  sheet.width = sheet.height = 2
  if (!brush || !sheet.captureStream) return
  film = document.createElement('video'); film.muted = true; film.playsInline = true; film.setAttribute('aria-hidden', 'true')
  film.style.cssText = 'position: fixed; inset: 0; z-index: -1; width: 100%; height: 100%; object-fit: fill; opacity: 0; pointer-events: none'
  film.srcObject = sheet.captureStream(); document.body.prepend(film)
  brush.fillRect(0, 0, 2, 2); void film.play().catch(() => {})
}
function dark() {
  void lock?.release(); lock = null
  if (film) { film.pause(); film.srcObject = null; film.remove(); film = null }
}
/** The browser takes the lock back whenever the page is hidden, so it is asked for again when somebody returns. */
async function light() {
  if (!wanted || document.hidden) return
  if (!('wakeLock' in navigator)) { roll(); return }
  if (lock || asking) return
  asking = true
  try { const got = lock = await navigator.wakeLock.request('screen'); got.addEventListener('release', () => { if (lock === got) lock = null }) } catch { /* A phone that saves power may say no. */ }
  asking = false
  if (!wanted) dark()
}
/** Returns how to let go of it. Whoever asks last turns the light off. */
export function awake(): () => void {
  if (!wanted++) document.addEventListener('visibilitychange', light)
  void light()
  let over = false
  return () => { if (over) return; over = true; if (--wanted) return; document.removeEventListener('visibilitychange', light); dark() }
}
export const useAwake = (on: boolean) => useEffect(() => on ? awake() : undefined, [on])
