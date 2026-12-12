const storageKey = 'pixel-repair-lab:card-motion'
const changes = new EventTarget()
const reduce = typeof window === 'undefined' ? undefined : window.matchMedia?.('(prefers-reduced-motion: reduce)')
let enabled = true
try { enabled = localStorage.getItem(storageKey) !== 'off' } catch { /* Optional preference. */ }

export const motionReduced = () => !!reduce?.matches
export const motionEnabled = () => enabled && !motionReduced() && typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function'

export function toggleCardMotion() {
  enabled = !enabled
  try { localStorage.setItem(storageKey, enabled ? 'on' : 'off') } catch { /* Keep the in-memory choice. */ }
  changes.dispatchEvent(new Event('change'))
}

export function subscribeCardMotion(update: () => void) {
  changes.addEventListener('change', update)
  reduce?.addEventListener('change', update)
  return () => {
    changes.removeEventListener('change', update)
    reduce?.removeEventListener('change', update)
  }
}
