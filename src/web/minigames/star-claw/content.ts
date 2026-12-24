// Everything both armies can field, looked up by id, and the numbers they share.
import { DARK } from './races/dark'
import { HUMAN } from './races/human'
import { METEOR } from './races/meteor'
import { RADIANT } from './races/radiant'
import { SWARM } from './races/swarm'
import { NEUTRALS } from './sites'
import { type BuildDef, type Mods, type RaceDef, type RaceId, type ResearchDef, type Squad, type TacticDef, type UnitDef } from './types'

export const RACES: readonly RaceDef[] = [HUMAN, SWARM, RADIANT, DARK, METEOR]
export const raceById = new Map<RaceId, RaceDef>(RACES.map(race => [race.id, race]))

export const UNITS: readonly UnitDef[] = [...RACES.flatMap(race => race.units), ...NEUTRALS]
export const unitIndex = new Map(UNITS.map((unit, i) => [unit.id, i]))
export const unitById = new Map(UNITS.map(unit => [unit.id, unit]))
const index = <T extends { id: string }>(list: readonly T[]) => new Map(list.map(item => [item.id, item]))
export const buildById: ReadonlyMap<string, BuildDef> = index(RACES.flatMap(race => race.builds))
export const researchById: ReadonlyMap<string, ResearchDef> = index(RACES.flatMap(race => race.research))
export const tacticById: ReadonlyMap<string, TacticDef> = index(RACES.flatMap(race => race.tactics))

export const MAX_LEVEL = 4, MAX_CORE = 6
/** Output and durability of a building at levels 1 to 4. */
export const LEVEL_OUTPUT = [1, 1.65, 2.6, 3.9] as const
export const LEVEL_HP = [1, 1.3, 1.65, 2.1] as const
// Better has to beat more, or nobody would ever upgrade: for the same crystals every level of a camp or a tower gives more than
// a second one of the same kind, and each further one costs a quarter more than the last.
/** What the better gear of a camp at levels 1 to 4 does for each of its soldiers, on top of the bigger squads. */
export const RANK_HP = [1, 1.1, 1.2, 1.32] as const
export const RANK_DAMAGE = [1, 1.08, 1.16, 1.25] as const
/** How many soldiers in plain gear one in gear of level 1 to 4 is worth. */
export const RANK_WORTH: readonly number[] = RANK_HP.map((hp, k) => Math.sqrt(hp * RANK_DAMAGE[k]))
/** How hard towers of level 1 to 4 hit. */
export const TOWER_POWER = [.85, 1.46, 2.42, 4] as const
const LEVEL_COST = [.85, 1.3, 2.1] as const
/** Price of a building compared with the one before it of the same kind. */
export const DEARER = 1.25
/** What it costs to raise a building from the given level to the next one. */
export const upgradeCost = (build: BuildDef, level: number) => Math.round(build.cost * LEVEL_COST[level - 1] / 5) * 5
/** The core level needed before a building can reach the given level. */
export const coreForLevel = (level: number) => Math.max(1, level - 1)
export const CORE_INCOME = [9, 13, 18, 24, 31, 40] as const
export const CORE_HP = [42000, 50000, 59000, 70000, 82000, 96000] as const
export const CORE_COST = [240, 460, 780, 1200, 1800] as const
/** How far from the core one can build, at core levels 1 to 6. */
export const CORE_ZONE = [17, 19, 21, 23, 25, 27] as const

export const baseMods = (): Mods => ({ damage: 1, hp: 1, speed: 1, reach: 1, haste: 1, muster: 1, income: 1, bounty: 1, tower: 1, build: 1, siege: 1, sites: 1, tactic: 1 })
/** The squads a camp sends at its level. */
export const squadsOf = (build: BuildDef, level: number): readonly Squad[] => build.troops ? level >= 3 ? build.troops : [build.troops[0]] : []
/** Research halls have no levels. They grow with the projects their race has finished: the first, the second, all of them. */
export const hallStage = (build: BuildDef, done: ReadonlySet<string>) => { const n = build.research!.filter(id => done.has(id)).length; return n < 1 ? 1 : n < 2 ? 2 : n < Math.min(4, build.research!.length) ? 3 : 4 }
/** Which of its squads a camp sends next. The two kinds take turns; a giant comes along with every third squad only. */
export const squadAt = (build: BuildDef, level: number, batch: number): 0 | 1 => level < 3 ? 0 : GIANT_CAMPS.has(build.role) ? batch % 3 === 2 ? 1 : 0 : batch % 2 ? 1 : 0
const GIANT_CAMPS: ReadonlySet<BuildDef['role']> = new Set(['giants', 'fleet'])
/** Strength a camp sends per second at a level, in riflemen. */
export const outputOf = (build: BuildDef, level: number) => {
  const force = (squad: Squad) => squad.count * unitById.get(squad.unit)!.power, [first, second] = build.troops!, share = level < 3 ? 0 : GIANT_CAMPS.has(build.role) ? 1 / 3 : 1 / 2
  return (force(first) * (1 - share) + force(second) * share) / build.period! * LEVEL_OUTPUT[level - 1] * RANK_WORTH[level - 1]
}
/** What a camp or a tower of a level does, compared with a new one. */
export const powerOf = (build: BuildDef, level: number) => build.troops ? outputOf(build, level) / outputOf(build, 1) : TOWER_POWER[level - 1] / TOWER_POWER[0]
