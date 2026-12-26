// Who beats whom on paper. Only what the tables of the guns say: damage against each kind of armour and what a gun can reach.
import { UNITS } from '../../../src/web/minigames/star-claw/content'
import type { Armor, Gun, UnitDef } from '../../../src/web/minigames/star-claw/types'

export type Target = Armor | 'building'
export const TARGETS: readonly Target[] = ['light', 'heavy', 'air', 'building']
export const reaches = ({ prey }: Pick<Gun, 'prey'>, target: Target) => target === 'air' ? prey !== 'ground' : prey !== 'air'
/** Damage a second of all guns together, plain or against one kind of armour. */
export const punch = (guns: readonly Gun[], target?: Target) => guns.reduce((sum, gun) => sum + gun.damage * (gun.volley ?? 1) / gun.every * (target ? reaches(gun, target) ? gun.vs?.[target] ?? 1 : 0 : 1), 0)
/** What is left or gained of that damage against a kind of armour: 1 is plain, 0 out of reach. */
export const edge = (guns: readonly Gun[], target: Target) => punch(guns, target) / punch(guns)
/** Share of an equally strong group of `b` that a group of `a` shoots down in a second. */
export const pace = (a: UnitDef, b: UnitDef) => punch(a.guns, b.armor) / a.power / (b.hp / b.power)
export type Verdict = 'a' | 'b' | 'even' | 'none'
/** Two groups of the same strength in plain gear. Reach, speed and bursts are not in it. */
export function duel(a: UnitDef, b: UnitDef): { a: number; b: number; verdict: Verdict } {
  const own = pace(a, b), foe = pace(b, a)
  return { a: own, b: foe, verdict: !own && !foe ? 'none' : own > foe * 1.15 ? 'a' : foe > own * 1.15 ? 'b' : 'even' }
}

export interface Match { unit: UnitDef; /** What the stronger one makes of its damage, and the weaker one. */ gives: number; gets: number }
/** Whether `a` has a real edge over `b`: it is made for that armour, or cannot be shot at, and wins on paper too. */
function edgeOver(a: UnitDef, b: UnitDef): Match | null {
  const gives = edge(a.guns, b.armor), gets = edge(b.guns, a.armor)
  return gives > 0 && (gives > 1.05 || gets < .95) && duel(a, b).verdict === 'a' ? { unit: a, gives, gets } : null
}
const worth = ({ gives, gets }: Match) => gives / Math.max(.25, gets)
/** The best of every race, so an answer can be found whoever one plays. */
function bestOfEach(list: { match: Match; race: string }[]): Match[] {
  const best = new Map<string, Match>()
  for (const { match, race } of list) { const known = best.get(race); if (!known || worth(match) > worth(known)) best.set(race, match) }
  return [...best.values()].sort((a, b) => worth(b) - worth(a))
}
export const countersOf = (unit: UnitDef) => bestOfEach(UNITS.flatMap(other => { const match = other === unit ? null : edgeOver(other, unit); return match ? [{ match, race: other.race }] : [] }))
/** The other way round; `unit` of a match is whoever loses. */
export const preyOf = (unit: UnitDef) => bestOfEach(UNITS.flatMap(other => { const match = other === unit ? null : edgeOver(unit, other); return match ? [{ match: { ...match, unit: other }, race: other.race }] : [] }))
