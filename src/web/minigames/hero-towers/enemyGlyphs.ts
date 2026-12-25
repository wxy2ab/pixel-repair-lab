import type { Enemy } from './engine'
import { TEMPER } from './rivalArts'

// The battle and field guide use the same silhouettes. Fill these 20×20 paths with even-odd winding.
export const ENEMY_GLYPHS = {
  focus:     { color: '#ffdb62', path: 'M8 0h4v3a7.4 7.4 0 0 1 5 5h3v4h-3a7.4 7.4 0 0 1-5 5v3H8v-3a7.4 7.4 0 0 1-5-5H0V8h3a7.4 7.4 0 0 1 5-5ZM10 5a5 5 0 1 0 .01 0ZM8 8h4v4H8Z' },
  warcry:    { color: '#ff654b', path: 'M1 3l6 6 3-9 3 9 6-6-2 12H3ZM4 17h12v3H4Z' },
  bastion:   { color: '#69c7ff', path: 'M10 0l9 4v5q0 7-9 11Q1 16 1 9V4Zm0 4v12q6-4 6-8V6Z' },
  purge:     { color: '#67ffcf', path: 'M9 0l3 7 7 3-7 3-3 7-3-7-6-3 6-3ZM17 0l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z' },
  veil:      { color: '#ce9cff', path: 'M10 0l9 10-9 10L1 10ZM10 5l-4 5 4 5 4-5Z' },
  march:     { color: '#53f8ed', path: 'M2 7l8-7 8 7v5l-8-6-8 6Zm0 9 8-7 8 7v4l-8-5-8 5Z' },
  heal:      { color: '#67f689', path: 'M7 1h6v6h6v6h-6v6H7v-6H1V7h6Z' },
  stun:      { color: '#fff266', path: 'M10 0l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z' },
  slow:      { color: '#7de4ff', path: 'M8 0h4v6l5-3 2 4-5 3 5 3-2 4-5-3v6H8v-6l-5 3-2-4 5-3-5-3 2-4 5 3Z' },
  root:      { color: '#a8f956', path: 'M2 0q8 0 8 6 1-5 8-5 0 6-6 7v3h3V8h4v7h-5l3 5h-4l-3-5-3 5H3l3-5H1V8h4v3h3V8Q2 7 2 0Z' },
  mark:      { color: '#ff72b8', path: 'M0 0h8v4H4v4H0Zm12 0h8v8h-4V4h-4ZM0 12h4v4h4v4H0Zm16 0h4v8h-8v-4h4ZM10 5l5 5-5 5-5-5Z' },
  shred:     { color: '#ffad53', path: 'M10 0l2 1-6 10h4l-4 6Q1 14 1 8V4Zm5 2 4 2v5q0 7-10 11l6-11h-4Z' },
  sunder:    { color: '#f58cfd', path: 'M9 0 1 10l5 6 4-5H6l5-9Zm5 4-4 5h4L9 18l2 2 8-10Z' },
  burn:      { color: '#ff8736', path: 'M8 0q8 5 6 11l3-4q5 10-5 13 2-5-2-8l-2 8Q-2 17 4 5l2 5Q10 7 8 0Z' },
  poison:    { color: '#b3f635', path: 'M10 0Q2 9 2 13a8 7 0 1 0 16 0Q18 9 10 0ZM6 12h2q0 3 3 3v2q-5 0-5-5Z' },
  shock:     { color: '#6baaff', path: 'M9 0h8l-6 8h7L5 20l3-9H2Z' },
  interrupt: { color: '#ff505a', path: 'M1 5l4-4 5 5 5-5 4 4-5 5 5 5-4 4-5-5-5 5-4-4 5-5Z' },
  // Stances of the rivals: proof against weapons, spells or pure force, a pole at the ready, a lit mirror, a drawn sword, an opening.
  proofWeapon: { color: '#57a8ff', path: 'M10 0l9 4v5q0 7-9 11Q1 16 1 9V4ZM6 4L4 6l4 4-4 4 2 2 4-4 4 4 2-2-4-4 4-4-2-2-4 4Z' },
  proofSpell: { color: '#bd7bff', path: 'M10 0l9 4v5q0 7-9 11Q1 16 1 9V4ZM10 3L8 8l-5 2 5 2 2 5 2-5 5-2-5-2Z' },
  proofForce: { color: '#ffd25e', path: 'M10 0l9 4v5q0 7-9 11Q1 16 1 9V4ZM10 5a5 5 0 1 0 .01 0Z' },
  vault:     { color: '#ffd98a', path: 'M1 18Q2 2 10 2q6 0 7 8h3l-5 7-5-7h3q-1-4-3-4-4 0-5 12Z' },
  mirror:    { color: '#dcb8ff', path: 'M10 0a7 7 0 0 1 2 13.7V20H8v-6.300A7 7 0 0 1 10 0ZM10 3a4 4 0 1 0 .01 0Z' },
  guard:     { color: '#ffe9a8', path: 'M10 0l2 3v8h5v3h-5v6H8v-6H3v-3h5V3Z' },
  // Old spells in the making: more of them, silence for the towers, a foot that comes down.
  call:      { color: '#c58bff', path: 'M10 0l6 7h-4v6H8V7H4ZM1 11h4v5h10v-5h4v9H1Z' },
  hush:      { color: '#d58cff', path: 'M4 0h3v3h2V0h2v3h2V0h3v6l-2 2v9h2v3H4v-3h2V8L4 6ZM1 16 16 1l3 3L4 19Z' },
  stamp:     { color: '#e8bd84', path: 'M6 0h6v8l7 4v4H6ZM0 18h20v2H0Z' },
  opening:   { color: '#ff7a5c', path: 'M3 0h14v3H3ZM7 5h6v5h6L10 20 1 10h6Z' },
} as const

export type EnemyGlyph = keyof typeof ENEMY_GLYPHS

export interface Stance { glyph: EnemyGlyph; ring: number }
const PROOF: Partial<Record<string, EnemyGlyph>> = { physical: 'proofWeapon', magic: 'proofSpell', true: 'proofForce' }
const _stance: Stance = { glyph: 'guard', ring: 0 }
/** The stance a rival holds right now and, as a ring from 0 to 1, how much of it is left or how far it has charged. Shares
 * one object, so read it before asking again. */
export function rivalStance(e: Enemy): Stance | null {
  const s = e.rival, art = e.def.art
  if (!s || !art || e.dead) return null
  const is = (glyph: EnemyGlyph, ring: number) => { _stance.glyph = glyph; _stance.ring = Math.max(0, Math.min(1, ring)); return _stance }
  switch (art.kind) {
    case 'vault': return s.leapT > 0 ? null : is('vault', s.on ? 1 : (e.dist - s.a) / art.run)
    case 'rod': return s.n ? is('shock', s.n / art.load) : null
    case 'temper': return s.n ? is(PROOF[TEMPER[s.n]!]!, 1 - s.b / (e.maxHp * art.forget)) : null
    case 'mirror': return s.on && e.stunT <= 0 ? is('mirror', s.t / art.up) : null
    case 'flawless': return s.on ? is('guard', s.t / art.guard) : is('opening', s.t / art.open)
    default: return null
  }
}

/** Read live timers, including effects already in progress when a save is loaded.
 * Supply a scratch array in the renderer to avoid allocating for each soldier. */
export function enemyStatuses(e: Enemy, out: EnemyGlyph[] = []): EnemyGlyph[] {
  out.length = 0
  if (e.dead) return out
  const c = e.combat
  if (e.stunT > 0) out.push('stun')
  if (e.rootT > 0) out.push('root')
  if (e.markT > 0) out.push('mark')
  if (e.slowT > 0 || e.aura < 1) out.push('slow')
  if (e.burnT > 0) out.push('burn')
  if (e.poisonT > 0) out.push('poison')
  if (e.shredT > 0) out.push('shred')
  if (e.mrShredT > 0) out.push('sunder')
  if ((c?.focusT ?? 0) > 0) out.push('focus')
  if (e.raged || (c?.frenzyT ?? 0) > 0) out.push('warcry')
  if ((c?.wardT ?? 0) > 0) out.push('veil')
  if (e.shieldT > 0 || e.guard > 0 || e.wardT > 0 || (c?.barrierT ?? 0) > 0 ||
      (e.stunT <= 0 && (e.reserve > 0 || e.def.ward || e.def.guard))) out.push('bastion')
  if (e.chargeT > 0 || e.hasteT > 0) out.push('march')
  if (e.mendT > 0 || (e.def.regen && e.hp < e.maxHp && e.burnT <= 0 && e.poisonT <= 0)) out.push('heal')
  return out
}
