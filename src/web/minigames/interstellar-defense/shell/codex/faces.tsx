// Portraits of everybody for the book: one's own in blue, enemies in red, as in every battle. The sheets are the very ones the battles use,
// one for every pair of peoples. Five of them in a ring hold everybody in both colours. They are drawn one after the other, and only while
// somebody of them is close to the visible part of the page.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { Pic } from '../../desk'
import { klassGlyph, type GlyphName } from '../../glyphs'
import { face, portraits, type Portraits } from '../../portraits'
import { NEUTRAL, type RaceId, type UnitDef } from '../../types'

const RING: readonly RaceId[] = ['human', 'swarm', 'radiant', 'dark', 'meteor'], after = (k: number, step: number) => (k + step + RING.length) % RING.length
/** How much a picture is wanted: not at all, soon because it is just outside the visible part of the page, or now because somebody looks at its place. */
export type Want = boolean | 'soon'
const shelf = new Map<number, Portraits | null>(), waiting = new Map<number, number>(), readers = new Set<() => void>()
let busy = false
/** One sheet after the other. Whichever the most pictures in sight are waiting for comes first; one nobody waits for any more is not drawn. */
async function draw() {
  if (busy) return
  busy = true
  for (;;) {
    // Everybody on the page has to have said what he waits for, and whoever has just been served that he does not wait any longer.
    await new Promise(next => setTimeout(next))
    const [next] = [...waiting].filter(([k, much]) => much > 0 && !shelf.has(k)).sort((a, b) => b[1] - a[1])
    if (!next) break
    shelf.set(next[0], await portraits([RING[next[0]], RING[after(next[0], 1)]]))
    for (const read of readers) read()
  }
  busy = false
}
function wait(k: number, much: number) {
  waiting.set(k, (waiting.get(k) ?? 0) + much); void draw()
  return () => { waiting.set(k, waiting.get(k)! - much) }
}
const listen = (read: () => void) => { readers.add(read); return () => { readers.delete(read) } }
/** The sheet somebody's pictures are on. Null while it is being drawn. What belongs to nobody is on all of them, so the first one will do. */
export function useSheet(race: RaceId | 'neutral', side: 0 | 1 = 0, wanted: Want = true): Portraits | null {
  const free = race === 'neutral', k = free ? 0 : after(RING.indexOf(race), -side), look = useCallback(() => (free ? [...shelf.values()].find(sheet => !!sheet) : shelf.get(k)) ?? null, [free, k]), sheet = useSyncExternalStore(listen, look, look), there = !!sheet
  useEffect(() => wanted && !there ? wait(k, wanted === 'soon' ? 1 : 1000) : undefined, [k, wanted, there])
  return sheet
}
/** Somebody's portrait in the gear of a level from 1 to 4. `side` 1 shows him as an enemy. */
export function Portrait({ unit, level = 1, side = 0, wanted = true }: { unit: UnitDef; level?: number; side?: 0 | 1; wanted?: Want }) {
  const sheet = useSheet(unit.race, side, wanted), free = unit.race === 'neutral'
  return <Pic sheet={sheet} id={face(free ? NEUTRAL : side, unit.id, free ? 1 : level)} fallback={klassGlyph(unit.klass)} />
}
/** A building, a core or a place. */
export function Model({ race, id, level = 1, fallback, wanted = true }: { race: RaceId | 'neutral'; id: string; level?: number; fallback: GlyphName; wanted?: Want }) {
  const sheet = useSheet(race, 0, wanted)
  return <Pic sheet={sheet} id={face(race === 'neutral' ? NEUTRAL : 0, id, level)} fallback={fallback} />
}
/** How much something is wanted: now while it is in sight, soon when it is or was close to that, and otherwise not at all. */
export function useNear<T extends Element>(): [ref: RefObject<T | null>, want: Want] {
  const ref = useRef<T | null>(null), [want, setWant] = useState<Want>(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const close = new IntersectionObserver(all => { if (all[all.length - 1].isIntersecting) setWant(want => want || 'soon') }, { rootMargin: '320px' }), sight = new IntersectionObserver(all => { const seen = all[all.length - 1].isIntersecting; setWant(want => seen || want && 'soon') })
    close.observe(node); sight.observe(node)
    return () => { close.disconnect(); sight.disconnect() }
  }, [])
  return [ref, want]
}
