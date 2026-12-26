// Which piece of music fits what happens, and how one gives way to the next. Nothing in here knows of files or loudspeakers.
import { ACT_START, LATE_START } from '../hero-towers/acts'
import type { Engine } from '../hero-towers/engine'

/** The title and its books; the map, and every battle before the first wave and after the last; three pieces for the road from one boss
 * to the next; a boss; the last wave. */
export const PIECES = ['title', 'plan', 'early', 'middle', 'siege', 'boss', 'last'] as const
export type Piece = (typeof PIECES)[number]
/** What the music looks at. */
export type Field = Pick<Engine, 'phase' | 'wave' | 'waveCount' | 'level' | 'bossOn' | 'upcoming'>

/** How far a battle has come: 0 up to its first boss, 1 up to the next, and so on. Bosses in waves that follow each other count as one. */
function part({ level: { waves, endless }, wave }: Field) {
  if (endless) return Math.floor(wave / 5)
  let n = 0
  for (let i = 0; i < wave; i++) if (waves[i]?.boss && !waves[i - 1]?.boss) n++
  return n
}
/** The campaign sets out on the open road and ends among siege engines, and so does every battle in it. */
const ROAD: readonly Piece[] = ['early', 'middle', 'middle'], WALLS: readonly Piece[] = ['early', 'middle', 'siege', 'siege'], SIEGE: readonly Piece[] = ['middle', 'siege', 'middle', 'siege']
const WITHOUT_END: readonly Piece[] = ['middle', 'siege', 'last']
export function themeOf(field: Field): Piece {
  const n = part(field), { endless, number } = field.level
  if (endless) return n ? WITHOUT_END[(n - 1) % 3] : 'early'
  const list = number < ACT_START ? ROAD : number < LATE_START ? WALLS : SIEGE
  return list[Math.min(n, list.length - 1)]
}
/** What fits a battle now, given what is being played. */
export function cueOf(field: Field, now: Piece | null): Piece {
  if (field.phase !== 'play') return 'plan'
  if (field.wave >= field.waveCount) return 'last'
  // With another boss in the next wave it is not worth going back to the road for half a minute.
  if (field.bossOn || now === 'boss' && field.upcoming()?.boss) return 'boss'
  return themeOf(field)
}
/** The piece that is likely to come next, so that it can be fetched in time. */
export function nextOf(field: Field, now: Piece | null): Piece | null {
  if (field.phase === 'prep') return themeOf(field)
  if (field.phase !== 'play') return null
  if (field.wave >= field.waveCount) return 'plan'
  if (field.upcoming()?.boss) return field.wave + 1 >= field.waveCount ? 'last' : 'boss'
  return now === 'boss' ? themeOf(field) : null
}

/** Why the music changes: somebody has turned a page, or the battle has come that far. */
export type Cause = 'page' | 'battle' | 'won' | 'lost'
export const causeOf = ({ phase }: Field): Cause => phase === 'won' || phase === 'lost' ? phase : phase === 'prep' ? 'page' : 'battle'
/** The old piece dies away within `out` seconds, and the first note of `to` sounds after `wait`. */
export interface Change { to: Piece; out: number; wait: number }
/** The pieces are in different keys, so the old one is all but gone before the new one enters. */
function passage(from: Piece | null, to: Piece, cause: Cause): Omit<Change, 'to'> {
  if (!from) return { out: 0, wait: .1 }
  // The horn that announces a boss needs two seconds for itself.
  if (to === 'boss' || to === 'last') return { out: 1.6, wait: 1.9 }
  if (cause === 'won') return { out: 2.6, wait: 3.4 }
  if (cause === 'lost') return { out: 1.8, wait: 3 }
  if (cause === 'battle') return from === 'boss' ? { out: 2.8, wait: 2.4 } : { out: 1, wait: .7 }
  return { out: 1.2, wait: .8 }
}
/** Seconds for which there has to be peace before a boss's piece ends, and seconds for which it is played at least. */
export const CALM = 3, HOLD = 14
/** Keeps in mind what is being played, and decides when to change it. */
export class Conductor {
  now: Piece | null = null
  private since = 0; private wish: Piece | null = null; private asked = 0
  /** To be told again and again what would fit; answers with a change when its time has come. `t` counts seconds. */
  ask(wish: Piece, t: number, cause: Cause = 'battle'): Change | null {
    if (wish !== this.wish) { this.wish = wish; this.asked = t }
    if (wish === this.now) return null
    if (cause === 'battle' && this.now === 'boss' && wish !== 'last' && (t - this.asked < CALM || t - this.since < HOLD)) return null
    const change = { to: wish, ...passage(this.now, wish, cause) }
    this.now = wish; this.since = t
    return change
  }
}
