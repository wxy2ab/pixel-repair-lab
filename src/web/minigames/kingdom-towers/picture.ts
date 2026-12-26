// How finely everything is drawn. The graphics card decides until the player does.
import { cardless, fittingQuality } from '../interstellar-defense/quality'
import type { Quality } from './scene/stage'

const KEY = 'kingdom-towers-picture-v1', ears = new Set<() => void>()
let kept: Quality | null | undefined
/** What the player has asked for, or null as long as the card may decide. */
export function asked(): Quality | null {
  if (kept === undefined) { kept = null; try { const q = localStorage.getItem(KEY); if (q && /^[0-3]$/.test(q)) kept = Number(q) as Quality } catch { /* Then the card decides. */ } }
  return kept
}
export function ask(q: Quality | null) {
  kept = q; try { if (q === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(q)) } catch { /* It holds for this visit. */ }
  for (const ear of ears) ear()
}
export const listen = (ear: () => void) => { ears.add(ear); return () => { ears.delete(ear) } }
/** An address with `?quality=` goes before everything, and nobody gets more than the least where the processor has to paint every pixel. */
export function picture(): Quality { const fits = fittingQuality(); return cardless() || new URLSearchParams(location.search).has('quality') ? fits : asked() ?? fits }
