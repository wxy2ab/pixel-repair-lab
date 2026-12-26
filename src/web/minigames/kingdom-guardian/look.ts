// The battle in numbers, as the page shows them: read off nine times a second and handed to every panel.
import type { Battle, Phase } from './engine'
import { JAMMED, linkTime } from './maneuvers'
import { COMMANDS, isGrand, type Command } from './tactics'
import { heroKit } from './tech'
import { SAY } from './text'
import type { FoeKind, Text } from './types'

export interface Ui {
  phase: Phase
  gold: number
  core: number
  coreMax: number
  wave: number
  nextIn: number
  bonus: number
  clock: number
  /** Everybody in the field, and how many of the horde are shut in so tightly that they reach nobody. */
  foes: number
  allies: number
  shut: number
  slain: number
  hero: { hp: number; max: number; away: number; busy: number; /** Which of its looks the hero wears. */ kit: number }
  walls: number
  mines: number
  /** Breath in the war horn, from 0 to 1, and gold on the heads of waves that were called early. */
  horn: number
  owed: number
  cracks: number
  /** Metres between the core and whoever is nearest to it. */
  closest: number
  /** The commands known here: how far each has recovered, seconds until it has, and seconds it still goes on. */
  orders: { k: Command; ready: number; wait: number; live: number }[]
  /** Feats that followed one another, and the time left for the next one, from 1 down to 0. */
  chain: { n: number; left: number }
  boss: { kind: FoeKind; name: Text; hint: Text; share: number; more: number; i: number } | null
  mouths: number
  fed: number
  raids: { gate: number; left: number; place: Text }[]
}
/** What a way in is called. */
export const placeOf = (b: Battle, entry: number) => SAY.entry(entry, b.map.gates.length, b.door(entry).x < b.map.w / 2)
/** Seconds a command still has an effect in the field. */
function going(b: Battle, k: Command) {
  if (k === 'focus') return b.focus?.left ?? 0
  if (k === 'drums') return Math.max(0, b.drums)
  // A manoeuvre is over when its people are free again, which nobody knows beforehand.
  if (isGrand(k)) return b.feats.some(f => f.side && f.kind === k) ? 1 : 0
  let left = 0
  for (const q of b.squads.list) if (q.levy && q.count) left = Math.max(left, q.levy)
  return left
}
export function look(b: Battle): Ui {
  const { crowd: c, hero: h, links } = b, { count } = c, chiefs = b.bosses, first = chiefs[0], room = linkTime(links.n)
  let shut = 0
  for (let i = 0; i < c.n; i++) if (c.alive[i] && !(c.layer[i] & 1) && c.jam[i] > JAMMED) shut++
  return {
    phase: b.phase, gold: Math.floor(b.gold), core: Math.ceil(b.core.hp), coreMax: Math.round(b.core.max), wave: b.wave, nextIn: b.nextIn, bonus: b.callBonus(), clock: b.clock,
    foes: count[0] + count[2], allies: count[1] + count[3] - (h.i >= 0 ? 1 : 0), shut, slain: b.tally.slain,
    hero: { hp: h.i >= 0 ? c.hp[h.i] : 0, max: h.max, away: h.away, busy: h.work.length, kit: heroKit(b.studies) }, walls: b.walls.length, mines: b.mines.length,
    horn: b.horn, owed: b.purses.reduce((n, p) => n + p.gold, 0), cracks: b.core.cracks, closest: b.closest, orders: COMMANDS.filter(k => b.can(k)).map(k => ({ k, ready: b.readiness(k), wait: b.wait[k], live: going(b, k) })),
    chain: { n: links.n, left: links.n ? Math.max(0, 1 - (b.clock - links.t) / room) : 0 },
    boss: first ? { kind: first.kind, name: first.name, hint: first.hint, share: first.hp / first.max, more: chiefs.length - 1, i: first.i } : null,
    mouths: b.mouths, fed: b.fed, raids: b.raids.map(r => ({ ...r, place: placeOf(b, r.gate) })),
  }
}
export const ended = (ui: Ui) => ui.phase === 'won' || ui.phase === 'lost'
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
