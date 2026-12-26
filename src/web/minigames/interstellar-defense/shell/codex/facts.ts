// What there is to know about a soldier, in numbers. All of them come from the tables the battle itself is fought with, so the book
// cannot say anything else than what happens on the field.
import { coreForLevel, DEARER, drillId, GEAR_DAMAGE, GEAR_HP, LEVEL_OUTPUT, MAX_RANK, periodOf, raceById, RACES, researchById, squadPower, UNITS, unitById, unitIndex } from '../../content'
import { edge, rivals } from '../../counters'
import { TALES } from '../../levels'
import { GUARDS } from '../../sites'
import type { BuildDef, Crew, Prey, RaceDef, RaceId, ResearchDef, SiteKind, UnitDef } from '../../types'

/** The five peoples in the order of their campaigns, as on the map. */
export const PEOPLES: readonly RaceId[] = TALES.map(tale => tale.race)
/** The fifty who march out of a camp, ten of every people. */
export const FIFTY: readonly UnitDef[] = PEOPLES.flatMap(race => UNITS.filter(unit => unit.race === race && !unit.minor))
/** Whoever hatches, splits off, is hired, or was here before. They never count towards the fifty. */
export const OTHERS: readonly UnitDef[] = UNITS.filter(unit => unit.minor || unit.race === 'neutral')
export const isMain = (unit: UnitDef) => !unit.minor && unit.race !== 'neutral'
export const troopsOf = (race: RaceId) => FIFTY.filter(unit => unit.race === race)
/** How many of the fifty are among those a player has met. */
export const known = (met: readonly string[]) => { const all = new Set(met); return FIFTY.filter(unit => all.has(unit.id)).length }

/** Damage a second against one target of average armour. */
export const punch = (unit: UnitDef) => unit.arms.reduce((sum, arm) => sum + arm.damage * (arm.burst ?? 1) / arm.every, 0)
export interface Numbers { health: number; /** What the shield in his hand takes. */ guard: number; /** What the light around every Radiant takes. */ halo: number; damage: number; range: number; near: number; speed: number; mass: number; power: number; prey: Prey }
/** What somebody has and does in the gear of a level, from 0 to 3. */
export function numbersOf(unit: UnitDef, gear = 0): Numbers {
  const race = unit.race === 'neutral' ? null : raceById.get(unit.race)!, health = unit.hp * GEAR_HP[gear], armed = unit.arms.filter(arm => arm.damage > 0), far = armed.reduce((best, arm) => arm.range > (best?.range ?? -1) ? arm : best, armed[0])
  return { health, guard: (unit.guard?.points ?? 0) * GEAR_HP[gear] * (unit.guard ? unit.skill.amount?.[0] ?? 1 : 1), halo: race?.gift.kind === 'halo' ? health * race.gift.share : 0, damage: punch(unit) * GEAR_DAMAGE[gear], range: far?.range ?? 0, near: far?.near ?? 0,
    speed: unit.speed, mass: unit.mass, power: unit.power, prey: armed.some(arm => arm.prey === 'both') || new Set(armed.map(arm => arm.prey)).size > 1 ? 'both' : unit.arms[0].prey }
}

/** A squad that has somebody in it, and the camp that sends it. */
export interface Post { def: BuildDef; crew: Crew; at: number; count: number }
export const postsOf = (unit: UnitDef): Post[] => unit.race === 'neutral' ? [] : raceById.get(unit.race)!.builds.flatMap(def => (def.crews ?? []).flatMap((crew, at) => crew.troops.filter(squad => squad.unit === unit.id).map(({ count }) => ({ def, crew, at, count }))))
/** Seconds from one squad to the next, out of a camp of a level from 1 to 4. */
export const secondsOf = ({ def, crew }: Pick<Post, 'def' | 'crew'>, level = 1) => periodOf(def, crew) / LEVEL_OUTPUT[level - 1]
/** What one squad takes up of everything an army may have on the field. */
export const berthsOf = (crew: Crew) => squadPower(crew)
export const headsOf = (crew: Crew) => crew.troops.reduce((sum, { count }) => sum + count, 0)
/** What the third step of a drill costs, and the two before it. */
export const drillsOf = (unit: UnitDef): ResearchDef[] => Array.from({ length: MAX_RANK }, (_, k) => researchById.get(drillId(unit.id, k + 1))).filter(def => !!def)
/** The level a core must have reached before a camp can be raised to a level. */
export const coreFor = (def: BuildDef, level: number) => Math.max(def.core, coreForLevel(level))
export const nextPrice = (def: BuildDef, there: number) => Math.round(def.cost * (def.limit ? 1 : DEARER ** there) / 5) * 5

/** Whom somebody beats and whom he fears, among all fifty, with how clear it is. */
export function matches(unit: UnitDef): { good: { unit: UnitDef; edge: number }[]; bad: { unit: UnitDef; edge: number }[] } {
  const k = unitIndex.get(unit.id)!, { good, bad } = rivals(k), list = (all: readonly number[]) => all.map(j => ({ unit: UNITS[j], edge: edge(k, j) }))
  return { good: list(good), bad: list(bad) }
}
/** Whose squad brings the little ones along. */
export function broodOf(unit: UnitDef): UnitDef[] {
  if (!unit.minor || unit.race === 'neutral') return []
  return troopsOf(unit.race).filter(({ skill }) => skill.kind === (unit.id === 'shard' ? 'split' : 'brood'))
}
/** Which place sends the hired ones and the old machines, and in which task somebody else turns up. The tables of the battle do not name the last three. */
export const SENT_BY: Readonly<Record<string, SiteKind>> = { merc: 'mercs', raider: 'mercs', ancient: 'wrecks', drone: 'drones' }
export const SEEN_IN: Readonly<Record<string, number>> = { shuttle: 56, ferry: 60, child: 65 }
/** Whether somebody watches over the places nobody has taken yet. */
export const isGuard = (unit: UnitDef) => GUARDS.some(list => list.some(squad => squad.unit === unit.id))
export const raceOf = (unit: UnitDef): RaceDef | null => unit.race === 'neutral' ? null : raceById.get(unit.race)!
export { RACES, unitById }
