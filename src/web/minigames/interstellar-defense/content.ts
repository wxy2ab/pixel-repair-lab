// Everything the armies can field, looked up by id, and the numbers they share.
import { EDGE, KLASSES, LEAN, WANTS } from './klass'
import { NEUTRALS } from './neutrals'
import { DARK } from './races/dark'
import { HUMAN } from './races/human'
import { METEOR } from './races/meteor'
import { RADIANT } from './races/radiant'
import { SWARM } from './races/swarm'
import { TURRET } from './sites'
import { t, type BuildDef, type Crew, type Frame, type Klass, type Mods, type RaceDef, type RaceId, type Ranks, type ResearchDef, type Role, type TacticDef, type UnitDef, type Weapon } from './types'

export const RACES: readonly RaceDef[] = [HUMAN, SWARM, METEOR, RADIANT, DARK]
export const raceById = new Map<RaceId, RaceDef>(RACES.map(race => [race.id, race]))

/** What the balance checks have found: every kind of unit is worth its `power` once its health and its blows are scaled by this. */
export const WORTH: Readonly<Record<string, readonly [hp: number, damage: number]>> = {
// worth:begin
  trooper: [0.785, 0.785], aegis: [1.21, 1.21], sniper: [0.611, 0.611], hammer: [1.693, 1.693], rocketeer: [0.541, 0.541], lynx: [0.806, 0.806], cannon: [0.54, 0.54], titan: [0.592, 0.592], medic: [0.78, 0.78], swift: [0.752, 0.752],
  stinger: [1.157, 1.157], shellback: [1.051, 1.051], popper: [1.72, 1.72], rhino: [1.359, 1.359], mantis: [1.968, 1.968], bloater: [0.501, 0.501], digger: [1.675, 1.675], stag: [0.926, 0.926], brood: [1.334, 1.334], wasp: [0.979, 0.979],
  slinger: [1.085, 1.085], slab: [0.989, 0.989], splitter: [1.582, 1.582], roller: [1.6, 1.6], ember: [0.898, 0.898], volcano: [0.752, 0.752], thorn: [1.311, 1.311], hill: [0.977, 0.977], raiser: [0.67, 0.67], comet: [1.069, 1.069],
  archer: [1.377, 1.377], mirror: [1.34, 1.34], monk: [0.698, 0.698], dancer: [1.872, 1.872], discus: [0.774, 0.774], prism: [0.706, 0.706], beacon: [0.99, 0.99], kindler: [0.56, 0.56], seraph: [0.939, 0.939], sunship: [0.889, 0.889],
  nailer: [1.109, 1.109], magnet: [1.214, 1.214], shade: [2.543, 2.543], saw: [2.154, 2.154], grappler: [0.857, 0.857], gravity: [0.449, 0.449], hacker: [0.705, 0.705], crane: [0.936, 0.936], stasis: [1.205, 1.205], dart: [0.644, 0.644],
// worth:end
}
/** What somebody is on the field for sharpens or blunts his weapons, see `klass.ts`. */
const honed = (klass: Klass, arm: Weapon): Weapon => {
  const vs: Weapon['vs'] = { ...arm.vs }
  for (const [key, value] of Object.entries(EDGE[klass] ?? {}) as [Klass, number][]) vs[key] = (vs[key] ?? 1) * value
  return { ...arm, vs }
}
const scaled = (list: Ranks, by: number) => list.map(v => Math.round(v * by * 10) / 10) as unknown as Ranks
/** What whole battles add to that: skills that only pay in a large army, camps that suit each other. Kept even by `tune-interstellar-defense.mjs vigor`. */
export const VIGOR: Readonly<Record<RaceId, number>> = {
// vigor:begin
  human: 1.056, swarm: 1.072, meteor: 0.969, radiant: 0.953, dark: 0.957,
// vigor:end
}
const weighed = (unit: UnitDef): UnitDef => {
  const all = unit.race === 'neutral' ? 1 : VIGOR[unit.race], [hp, damage] = (WORTH[unit.id] ?? [1, 1]).map(v => v * all), round = (v: number) => Math.round(v * 100) / 100
  return { ...unit, hp: Math.round(unit.hp * hp), guard: unit.guard && { ...unit.guard, points: Math.round(unit.guard.points * hp) }, arms: unit.arms.map(arm => ({ ...honed(unit.klass, arm), damage: round(arm.damage * damage) })),
    skill: { ...unit.skill, ...unit.skill.damage && { damage: scaled(unit.skill.damage, damage) }, ...unit.skill.kind === 'mend' && { amount: scaled(unit.skill.amount!, damage) } } }
}
export const UNITS: readonly UnitDef[] = [...RACES.flatMap(race => race.units), ...NEUTRALS].map(weighed)
export const unitIndex = new Map(UNITS.map((unit, i) => [unit.id, i]))
export const unitById = new Map(UNITS.map(unit => [unit.id, unit]))
/** How much of a weapon's harm reaches each kind of unit. */
export const biteOf = (weapon: Weapon) => weapon.bite ??= Float32Array.from(UNITS, ({ armor, klass }) => (weapon.vs?.[armor] ?? 1) * (weapon.vs?.[klass] ?? 1))
/** How tempting each kind of unit is for whoever holds that weapon. */
export const likeOf = (weapon: Weapon) => weapon.like ??= biteOf(weapon).map(Math.sqrt)
for (const { klass, arms } of UNITS) for (const arm of arms) arm.like = biteOf(arm).map((bite, k) => Math.sqrt(bite) * (WANTS[klass]?.[UNITS[k].klass] ?? 1))

// ---- drills ----------------------------------------------------------------------------------
const ROMAN = ['', ' I', ' II', ' III'], RANKS = [1, 2, 3] as const
/** Compared with the price of the camp that sends the unit. */
const DRILL_PRICE = [0, 1, 1.6, 2.4], DRILL_SECONDS = [0, 12, 18, 26]
export const drillId = (unit: string, rank: number) => `drill-${unit}-${rank}`
/** Everybody a camp can send, whatever it is set to. */
export const sendsOf = (build: BuildDef): readonly string[] => [...new Set((build.crews ?? []).flatMap(crew => crew.troops.map(squad => squad.unit)))]
/** The camp that drills a kind of unit: the first one that can send it. */
export const homeOf = (race: RaceDef, unit: string) => race.builds.find(b => sendsOf(b).includes(unit))
const drillsOf = (race: RaceDef): ResearchDef[] => race.units.flatMap(({ id, skill, minor }) => {
  const camp = homeOf(race, id)
  return skill.kind === 'none' || !camp || minor ? [] : RANKS.map((rank): ResearchDef => ({
    id: drillId(id, rank), name: t(skill.name.zh + ROMAN[rank], skill.name.en + ROMAN[rank]), tip: skill.gives[rank], cost: Math.round((camp.cost * .35 + 25) * DRILL_PRICE[rank] / 5) * 5,
    seconds: DRILL_SECONDS[rank], core: rank, after: rank > 1 ? drillId(id, rank - 1) : undefined, drill: { unit: id, rank } }))
})

const index = <T extends { id: string }>(list: readonly T[]) => new Map(list.map(item => [item.id, item]))
export const buildById: ReadonlyMap<string, BuildDef> = index(RACES.flatMap(race => race.builds))
export const researchById: ReadonlyMap<string, ResearchDef> = index([...RACES.flatMap(race => race.research), ...RACES.flatMap(drillsOf)])
export const tacticById: ReadonlyMap<string, TacticDef> = index(RACES.flatMap(race => race.tactics))
/** The drills a camp offers, one rank after the other. */
export const drillsAt = (build: BuildDef): readonly string[] => sendsOf(build).flatMap(unit => unitById.get(unit)!.skill.kind === 'none' ? [] : RANKS.map(rank => drillId(unit, rank)))

// ---- levels and prices -----------------------------------------------------------------------
export const MAX_LEVEL = 4, MAX_CORE = 6, MAX_RANK = 3
/** Output and durability of a building at levels 1 to 4. */
export const LEVEL_OUTPUT = [1, 1.65, 2.6, 3.9] as const
export const LEVEL_HP = [1, 1.3, 1.65, 2.1] as const
/** What the better gear of a camp at levels 1 to 4 does for each of its soldiers, on top of the bigger squads. */
export const GEAR_HP = [1, 1.1, 1.2, 1.32] as const
export const GEAR_DAMAGE = [1, 1.08, 1.16, 1.25] as const
/** How many soldiers in plain gear one in gear of level 1 to 4 is worth. */
export const GEAR_WORTH: readonly number[] = GEAR_HP.map((hp, k) => Math.sqrt(hp * GEAR_DAMAGE[k]))
export const TOWER_POWER = [.85, 1.46, 2.42, 4] as const
/** Dome generators of level 1 to 4: how much they stop, and how far they reach. */
export const DOME_POWER = [1700, 2700, 4000, 5800] as const, DOME_REACH = [8.5, 9.5, 10.5, 11.5] as const
const LEVEL_COST = [.85, 1.3, 2.1] as const
/** Price of a building compared with the one before it of the same kind. */
export const DEARER = 1.25
export const upgradeCost = (build: BuildDef, level: number) => Math.round(build.cost * LEVEL_COST[level - 1] / 5) * 5
/** The core level needed before a building can reach the given level. */
export const coreForLevel = (level: number) => Math.max(1, level - 1)
export const CORE_INCOME = [9, 13, 18, 24, 31, 40] as const
export const CORE_HP = [42000, 50000, 59000, 70000, 82000, 96000] as const
export const CORE_COST = [240, 460, 780, 1200, 1800] as const
/** How far from the core one can build, at core levels 1 to 6. */
export const CORE_ZONE = [17, 19, 21, 23, 25, 27] as const

export const baseMods = (): Mods => ({ damage: 1, hp: 1, speed: 1, reach: 1, haste: 1, shield: 0, force: 1, footing: 1, muster: 1, income: 1, bounty: 1, tower: 1, build: 1, raze: 1, sites: 1, tactic: 1 })
/** Research halls have no levels. They grow with the projects their race has finished. */
export const hallStage = (build: BuildDef, done: ReadonlySet<string>) => { const n = build.research!.filter(id => done.has(id)).length; return n < 1 ? 1 : n < 2 ? 2 : n < build.research!.length ? 3 : 4 }
/** Strength a new camp sends every second, whichever squad it is set to: a stronger squad takes longer. */
export const RATE: Partial<Record<Role, number>> = { line: 2.5, assault: 3, vehicles: 3.4, giants: 4.1, wings: 3.3 }
/** Seconds a camp needs to change over to another squad. */
export const RETOOL = 5
/** Strength of one squad. */
export const squadPower = ({ troops }: Crew) => troops.reduce((sum, { unit, count }) => sum + unitById.get(unit)!.power * count, 0)
/** Seconds between two squads of a new camp. */
export const periodOf = (build: BuildDef, crew: Crew) => squadPower(crew) / RATE[build.role]!
/** Strength a camp sends per second at a level. */
export const outputOf = (build: BuildDef, level: number) => RATE[build.role]! * LEVEL_OUTPUT[level - 1] * GEAR_WORTH[level - 1]
/** What a camp or a tower of a level does, compared with a new one. */
export const powerOf = (build: BuildDef, level: number) => build.crews ? outputOf(build, level) / outputOf(build, 1) : build.role === 'dome' ? DOME_POWER[level - 1] / DOME_POWER[0] : TOWER_POWER[level - 1] / TOWER_POWER[0]

// ---- the same by number, for the simulation ---------------------------------------------------
const column = (read: (unit: UnitDef) => number) => Float32Array.from(UNITS, read)
export const RADIUS = column(u => u.r), HEIGHT = column(u => u.h), MASS = column(u => u.mass), SPEED = column(u => u.speed)
export const IS_AIR = Uint8Array.from(UNITS, u => Number(u.armor === 'air')), IS_GIANT = Uint8Array.from(UNITS, u => Number(!!u.giant))
/** Fights hand to hand with its main weapon. */
export const IS_MELEE = Uint8Array.from(UNITS, u => Number(u.arms[0].kind === 'swing'))
/** Where somebody walks in a squad: shields first, whoever breaks easily last. */
const PLACES: Partial<Record<Klass, number>> = { shield: 0, armour: 1, breaker: 1, diver: 1, bomber: 1, small: 1, giant: 1, burner: 2, shooter: 3, hunter: 4, control: 4, summoner: 5, support: 5, sniper: 5, siege: 6 }
export const PLACE = Uint8Array.from(UNITS, u => PLACES[u.klass] ?? 3)
/** How much harder whoever strikes hits whoever is struck, by what they are on the field for: `LEANS[STRIKES[type] + STRUCK[foe]]`. */
const KINDS = Object.keys(KLASSES) as Klass[]
export const LEANS = Float32Array.from(KINDS.flatMap(a => KINDS.map(b => LEAN[a]?.[b] ?? 1)))
export const STRIKES = Uint8Array.from(UNITS, u => KINDS.indexOf(u.klass === 'small' ? 'summoner' : u.klass) * KINDS.length), STRUCK = Uint8Array.from(UNITS, u => KINDS.indexOf(u.klass))
/** Cannot be knocked over like somebody on two feet: skids instead. */
export const IS_WHEELED = Uint8Array.from(UNITS, u => Number(u.frame === 'tank'))
/** Every weapon there is, under a number. */
export const ARMS: Weapon[] = []
const numbers = new Map<Weapon, number>()
export function armNumber(weapon: Weapon) {
  let n = numbers.get(weapon)
  if (n === undefined) { n = ARMS.length; ARMS.push(weapon); numbers.set(weapon, n) }
  return n
}
/** The number of the first weapon of every kind of unit; the second one follows it. */
export const FIRST_ARM = UNITS.map(unit => { const first = armNumber(unit.arms[0]); unit.arms.slice(1).forEach(armNumber); return first })
const at = (list: readonly number[] | undefined, rank: number) => list?.[rank] ?? 0
/** The main weapon of every kind of unit at ranks 0 to 3: many drills simply make a better one of it. */
export const MAIN_ARM: readonly (readonly number[])[] = UNITS.map(({ skill, arms: [arm] }) => [0, 1, 2, 3].map(rank => {
  if (rank < (skill.from ?? 0)) return armNumber(arm)
  if (skill.kind === 'salvo') return armNumber({ ...arm, damage: arm.damage * at(skill.amount, rank), burst: at(skill.count, rank) })
  if (skill.kind === 'venom') return armNumber({ ...arm, burn: [at(skill.damage, rank), at(skill.seconds, rank)], slow: [at(skill.amount, rank), at(skill.seconds, rank)] })
  if (skill.kind === 'pin') return armNumber({ ...arm, stun: [at(skill.chance, rank), at(skill.seconds, rank)] })
  if (skill.kind === 'ricochet') return armNumber({ ...arm, bounce: at(skill.count, rank), mark: at(skill.seconds, rank) || undefined })
  if (skill.kind === 'snipe') return armNumber({ ...arm, pierce: at(skill.count, rank), damage: arm.damage * at(skill.amount, rank), breach: rank > 1 || undefined })
  if (skill.kind === 'siege') return armNumber({ ...arm, splash: at(skill.area, rank), burst: at(skill.count, rank), gap: .4, pool: rank > 1 ? [at(skill.area, rank) * .8, 4, at(skill.damage, rank)] : undefined })
  if (skill.kind === 'sunray') return armNumber({ ...arm, burst: at(skill.count, rank), gap: .7 })
  if (skill.kind === 'pierce') return armNumber({ ...arm, pierce: at(skill.count, rank), damage: arm.damage * at(skill.amount, rank) })
  if (skill.kind === 'refract') return armNumber({ ...arm, chain: at(skill.count, rank) })
  if (skill.kind === 'scorch') return armNumber({ ...arm, range: at(skill.reach, rank), burn: [at(skill.damage, rank), at(skill.seconds, rank)], pool: rank > 1 ? [at(skill.area, rank), 3, at(skill.damage, rank)] : undefined })
  return armNumber(arm)
}))
/** The extra weapon that comes with a skill, by rank, or -1. */
export const SKILL_ARM: readonly (readonly number[])[] = UNITS.map(({ skill }) => [0, 1, 2, 3].map(rank => {
  if (rank < (skill.from ?? 0)) return -1
  const common = { every: 1, damage: at(skill.damage, rank), push: at(skill.push, rank), lift: skill.lift, splash: at(skill.area, rank), range: at(skill.reach, rank) }
  if (skill.kind === 'grenade') return armNumber({ ...common, kind: 'lob', look: 'grenade', prey: 'ground', speed: 15, spread: .05, vs: { building: 1.5 } })
  if (skill.kind === 'strafe') return armNumber({ ...common, kind: 'bolt', look: 'missile', prey: 'ground', speed: 27, spread: .09, vs: { building: 1.4 } })
  if (skill.kind === 'vortex') return armNumber({ ...common, kind: 'lob', look: 'gravity', prey: 'ground', speed: 17, spread: .04, splash: .8, damage: 20, push: 0 })
  return -1
}))
/** Whose weapon that is: the number of a kind of unit, or -1 for buildings and whatever falls from above. */
export const OWNER_OF: Int16Array = (() => {
  const owners = new Int16Array(ARMS.length).fill(-1)
  UNITS.forEach((unit, type) => { for (const arm of [...unit.arms.map(armNumber), ...MAIN_ARM[type], ...SKILL_ARM[type]]) if (arm >= 0) owners[arm] = type })
  return owners
})()
/** The small stones a big one bursts into, by who throws it, or -1. */
export const SPARK: readonly number[] = UNITS.map(({ skill, arms: [main] }) => skill.kind === 'cluster' ? armNumber({ ...main, damage: main.damage * .34, splash: 1.3, push: (main.push ?? 0) * .6, speed: 8, spread: 0 }) : -1)
/** Whatever buildings shoot with has its number from the start as well, so that a number in a stored battle always means the same weapon. */
for (const race of RACES) { armNumber(race.core.gun); for (const { gun } of race.builds) if (gun) armNumber(gun) }
armNumber(TURRET)
/** The same as `OWNER_OF`, with the small stones and for the books only. */
export const MAKER_OF: Int16Array = Int16Array.from(ARMS, (_, arm) => { const own = OWNER_OF[arm] ?? -1; return own >= 0 ? own : SPARK.indexOf(arm) })
/** Where shots leave a body, as shares of its radius (ahead, aside) and height, for the first and the second weapon. */
export const MUZZLES: Record<Frame, readonly [ahead: number, aside: number, up: number, ahead2: number, aside2: number, up2: number]> = {
  biped: [1.9, .3, .7, 1.4, .8, .8], crawler: [1.2, 0, .8, 1, .4, .8], roller: [1, 0, .7, 1, 0, .7], tank: [1.5, 0, .82, .5, .5, 1.05], walker: [1.05, .95, .56, .2, .6, .98], flyer: [.9, .4, .2, .6, .5, .1],
}
