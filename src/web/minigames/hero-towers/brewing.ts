// Spells the old casters throw by the clock: a healing wave, two more skeletons, silence for the towers. With `veterans` the last
// second before one is a windup like the drilled troops have: a circle under the caster shows the reach, a ring over the head fills,
// and a stun or one hard blow spoils it. The clock waits for somebody to cast at, so the sign never promises what does not come.
import type { EnemyGlyph } from './enemyGlyphs'
import type { Enemy } from './engine'
import type { EnemyDef } from './types'

/** Seconds of windup. */
export const BREW = 1
/** One blow of this share of its full health spoils a windup, for spells as for tactics. */
export const HARD_BLOW = .12
const SPELLS = {
  heal: { glyph: 'heal', reach: d => d.heal!.r },
  disable: { glyph: 'hush', reach: d => d.disable!.r },
  summon: { glyph: 'call', reach: () => 1.6 },
  haste: { glyph: 'march', reach: d => d.haste!.r },
  fortify: { glyph: 'bastion', reach: d => d.fortify!.r },
  stomp: { glyph: 'stamp', reach: d => d.stomp!.r },
  shield: { glyph: 'bastion', reach: () => 1.4 },
  drop: { glyph: 'call', reach: () => 1.8 },
} satisfies Partial<Record<keyof EnemyDef, { glyph: EnemyGlyph; reach: (def: EnemyDef) => number }>>
export type Brewed = keyof typeof SPELLS
const KINDS = Object.keys(SPELLS) as Brewed[]
/** Duels have windups of their own for these, and a mender's beam is its own sign. */
const casts = (e: Enemy, kind: Brewed) => !!e.def[kind] && !(kind === 'heal' && e.def.heal!.beam) && !(e.duel && (kind === 'disable' || kind === 'stomp'))

/** Whether this kind throws spells with a windup. */
export const brews = (def: EnemyDef) => !def.boss && KINDS.some(kind => !!def[kind] && !(kind === 'heal' && def.heal!.beam))
export interface Brew { kind: Brewed; glyph: EnemyGlyph; left: number; r: number }
const _brew: Brew = { kind: 'heal', glyph: 'heal', left: 0, r: 0 }
/** The spell it is about to throw. Shares one object, so read it before asking again. */
export function brewing(e: Enemy): Brew | null {
  if (e.dead || e.duel?.cast || e.combat?.cast) return null
  let found: Brewed | null = null
  for (const kind of KINDS) if (casts(e, kind) && e.cds[kind] < BREW && (!found || e.cds[kind] < e.cds[found])) found = kind
  if (!found) return null
  _brew.kind = found
  _brew.glyph = SPELLS[found].glyph
  _brew.left = Math.max(0, e.cds[found])
  _brew.r = SPELLS[found].reach(e.def)
  return _brew
}

/** So many men he called himself may follow him at a time. With more behind him nobody could ever clear the road, and one slow
 * moment would decide the battle. */
export const RETINUE = 6
/** Whether a caller has the breath for another call, and nobody missing it. */
export function callsAgain(e: Enemy, enemies: readonly Enemy[]) {
  let men = 0
  for (const o of enemies) if (!o.dead && o.caller === e.id) men++
  return !e.weary && men < RETINUE
}
/** So many a thrower has in his basket. After the last one he can only walk on. */
export const BASKET = 6
interface Spot { x: number; z: number }
/** The parts of a battle these spells look at. */
export interface BrewField {
  readonly enemies: readonly Enemy[]
  readonly towers: readonly ((Spot & { disabledT: number }) | null)[]
  readonly units: readonly (Spot & { dead: boolean })[]
}
function aimed(e: Enemy, kind: Brewed, f: BrewField): boolean {
  const near = (o: Spot, r: number) => (o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= r * r
  switch (kind) {
    case 'heal': return f.enemies.some(o => !o.dead && o.hp < o.maxHp * .95 && near(o, e.def.heal!.r))
    case 'disable': return f.towers.some(t => t && t.disabledT <= 0 && near(t, e.def.disable!.r))
    case 'fortify': { let n = 0; for (const o of f.enemies) if (!o.dead && near(o, e.def.fortify!.r) && ++n >= 4) return true; return false }
    case 'summon': return callsAgain(e, f.enemies)
    case 'stomp': return f.units.some(u => !u.dead && near(u, e.def.stomp!.r))
    default: return true
  }
}
/** Holds a spell at the start of its windup as long as there is nobody to cast it at. */
export function poise(e: Enemy, dt: number, f: BrewField) {
  for (const kind of KINDS) if (casts(e, kind) && e.cds[kind] - dt < BREW && !aimed(e, kind, f)) e.cds[kind] = BREW + dt
}
/** A stun or a hard blow in the last second: the spell is lost, and the next one takes its time. Returns what it was. */
export function spoil(e: Enemy): Brewed | null {
  const brew = brewing(e)
  if (!brew) return null
  for (const kind of KINDS) if (casts(e, kind) && e.cds[kind] < BREW) e.cds[kind] = Math.max(BREW, e.def[kind]!.cd * .6)
  return brew.kind
}
