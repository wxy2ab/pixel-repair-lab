import { arenaBoardSurface } from './arenaBoardVisibility'

export type MissionLanding = 'heading' | 'map'

export function scrollToMissionLanding(content: HTMLElement, landing: MissionLanding) {
  let observer: MutationObserver | undefined
  function place() {
    const header = content.querySelector<HTMLElement>('.mission-heading')
    const heading = header?.querySelector('h1')
    if (!header || !heading?.getClientRects().length) return false
    const surface = landing === 'map' ? arenaBoardSurface(content) ?? content.querySelector<HTMLElement>(
      '.runner-field, .tower-board-scene, .ferry-board, .mirror-map, .flight-field, .pin-vault-board',
    ) : null
    const map = surface?.getClientRects().length ? surface : null
    if (!map && landing === 'map' && content.querySelector('.loading')) return false
    const target = map ?? header
    if (target.closest('[data-map-fullscreen], [data-runner-fullscreen], [data-tower-fullscreen], [data-flight-fullscreen]')) return true
    const focus = map?.closest('.warehouse-challenge')?.querySelector<HTMLElement>('.warehouse-pad')
      ?? map?.closest<HTMLElement>('[tabindex]') ?? map?.querySelector<HTMLElement>('button:enabled:not([tabindex="-1"])') ?? heading
    focus.focus({ preventScroll: true })
    const pinned = map && content.querySelector<HTMLElement>('.mission-brief[data-pinned]')
    const inset = pinned ? pinned.offsetHeight + parseFloat(getComputedStyle(pinned).top) : 0
    window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - inset - 8, behavior: 'instant' })
    return true
  }
  // The new map can mount later than its heading when a game is loaded on demand.
  const frame = requestAnimationFrame(() => {
    if (place()) return
    observer = new MutationObserver(() => { if (place()) observer?.disconnect() })
    observer.observe(content, { childList: true, subtree: true })
  })
  return () => { cancelAnimationFrame(frame); observer?.disconnect() }
}
