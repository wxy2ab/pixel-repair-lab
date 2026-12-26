// "I have met somebody": who of one's own people is good against him, which squad of which camp brings them, and from which battle on
// one has them. The words and the order are those of the radar, because it is the radar's own advice that is asked for here.
import { MAX_CORE, raceById, unitById, UNITS, unitIndex } from '../../content'
import { BEATS, edge } from '../../counters'
import { Battle } from '../../engine'
import { getLevel, LESSONS, scouted } from '../../levels'
import { advise, judge, whyOf } from '../../radar'
import { open, storyOf, taskOf, TASKS, type Won } from '../../tasks'
import type { BattleConfig, BuildDef, Crew, Feature, RaceId, Text, UnitDef } from '../../types'
import { PEOPLES } from './facts'

/** The number of a task, or everything open. */
export type Stage = number | 'all'
const lacks = (config: BattleConfig | null, feature: Feature) => !!config?.closed?.includes(feature)
const configOf = (stage: Stage) => stage === 'all' ? null : taskOf(stage).config

// ---- from which battle on there is something --------------------------------------------------------
/** The first battle in which a people has something. Whoever is in the middle of the lessons learns it there; everybody else in the story. */
export function opensAt(race: RaceId, feature: Feature, stage: Stage = 'all'): number | null {
  const lessons = race === 'human' && stage !== 'all' && stage <= LESSONS ? Array.from({ length: LESSONS }, (_, k) => k + 1).filter(n => n > stage) : []
  return [...lessons, ...storyOf(race)].find(n => !lacks(getLevel(n).config, feature)) ?? null
}
/** Whether a side of a battle has a squad: its camp can be put up and set to it, or it stands there from the start. The same rule as `castOf` of the radar. */
function reach({ closed, sides }: BattleConfig, side: 0 | 1, def: BuildDef, at: number): boolean {
  const fixed = !!closed?.includes('crews'), stands = (sides[side].ready ?? []).filter(o => o.role === def.role).map(o => Math.max(0, def.crews?.findIndex(crew => crew.id === o.crew) ?? 0))
  return !closed?.includes(def.role) && (!fixed || at < 1) || stands.some(crew => !fixed || crew === at || at < 0)
}
/** What stands between a player and a squad in a battle: the camp is not there yet, or it cannot change its squads yet. */
export interface Lock { what: 'camp' | 'crews' | 'drill'; n: number }
export function lockOf(race: RaceId, def: BuildDef, at: number, stage: Stage): Lock | null {
  const config = configOf(stage)
  if (!config || reach(config, 0, def, at)) return null
  const camp = lacks(config, def.role) && !config.sides[0].ready?.some(o => o.role === def.role), n = opensAt(race, camp ? def.role : 'crews', stage)
  return n ? { what: camp ? 'camp' : 'crews', n } : null
}
/** Whether a camp can be set to another squad in a battle. */
export const changeable = (stage: Stage) => !lacks(configOf(stage), 'crews')
export const drillLock = (race: RaceId, stage: Stage): Lock | null => { const n = lacks(configOf(stage), 'drill') ? opensAt(race, 'drill', stage) : null; return n ? { what: 'drill', n } : null }

// ---- who is good against somebody -------------------------------------------------------------------
export interface Answer {
  def: BuildDef
  /** The squad and its number in the camp; a tower has none. */
  crew: Crew | null; at: number
  /** Who in it does the work, by number of the unit. -1 for a tower. */
  unit: number
  /** How much better than usual the whole squad does, and how much better he does: the two numbers behind every advice of the radar. */
  value: number; edge: number
  /** Whether the radar itself would say so, and why it works, in its words. */
  told: boolean; why: Text
  lock: Lock | null
}
const only = (foe: number) => { const mix = new Float32Array(UNITS.length); mix[foe] = 1; return mix }
/** Who of a squad does the work against somebody: whoever beats him and makes up most of it, as the radar names him; if nobody does, whoever comes off best. */
function strongest(crew: Crew, foe: number) {
  const all = crew.troops.map(({ unit, count }) => { const k = unitIndex.get(unit)!; return { k, edge: edge(k, foe), part: count * UNITS[k].power } }), good = all.filter(o => o.edge >= BEATS)
  return (good.length ? good.sort((a, b) => b.part * b.edge - a.part * a.edge) : all.sort((a, b) => b.edge - a.edge))[0].k
}
const fields = new Map<string, Battle>()
/** A base with nothing but its core, as high as it goes: whatever the radar advises there is a matter of who beats whom and of nothing else. */
function bare(race: RaceId, closed: readonly Feature[]): Battle {
  const key = race + '|' + closed.join()
  let battle = fields.get(key)
  if (!battle) fields.set(key, battle = new Battle({ map: 'crater', layout: 0, calm: true, closed: [...closed], sides: [{ race, gold: 0, eco: 0, core: MAX_CORE }, { race, gold: 0, eco: 0 }] }, 1))
  return battle
}
/** What the radar would have built in this battle if the enemy sent nobody else. Where there is none yet, or where squads cannot be changed, it keeps quiet, as in the battle itself. */
export function advice(foe: number, race: RaceId, stage: Stage) {
  const config = configOf(stage)
  return lacks(config, 'crews') || lacks(config, 'radar') ? [] : advise(bare(race, config?.closed ?? []), 0, only(foe))
}
/** From here on the radar has a camp built. */
const WORTH = .08
/** Every squad of a people that is good against somebody, the best first: whoever has a soldier in it who beats him, and whomever the radar would send. */
export function answersTo(foe: number, race: RaceId, stage: Stage): Answer[] {
  const mix = only(foe), told = new Map(advice(foe, race, stage).map(o => [o.def.id, o])), all: Answer[] = []
  for (const def of raceById.get(race)!.builds) {
    for (const [at, crew] of (def.crews ?? []).entries()) {
      const best = strongest(crew, foe), value = judge(mix, crew)
      if (value > WORTH || edge(best, foe) >= BEATS) all.push({ def, crew, at, unit: best, value, edge: edge(best, foe), told: told.get(def.id)?.crew === at, why: whyOf(best, foe), lock: lockOf(race, def, at, stage) })
    }
    if (def.role === 'flak' && UNITS[foe].armor === 'air') all.push({ def, crew: null, at: -1, unit: -1, value: 0, edge: 0, told: told.has(def.id), why: told.get(def.id)?.why ?? def.tip, lock: lockOf(race, def, -1, stage) })
  }
  return all.sort((a, b) => Number(!!a.lock) - Number(!!b.lock) || Number(a.unit < 0) - Number(b.unit < 0) || b.value - a.value)
}
/** Where nobody one has is clearly good against him: the squad that comes off best all the same. */
export function leastBad(foe: number, race: RaceId, stage: Stage): Answer | null {
  const mix = only(foe), all = raceById.get(race)!.builds.flatMap(def => (def.crews ?? []).map((crew, at): Answer => { const best = strongest(crew, foe); return { def, crew, at, unit: best, value: judge(mix, crew), edge: edge(best, foe), told: false, why: whyOf(best, foe), lock: lockOf(race, def, at, stage) } }))
  return all.filter(o => !o.lock).sort((a, b) => b.value - a.value)[0] ?? null
}

// ---- battles that fit -------------------------------------------------------------------------------
/** Whether a player has somebody in a task: his camp can be put up, and it can be set to a squad he is in. */
export function fieldedIn(n: number, unit: UnitDef): boolean {
  const { config } = taskOf(n)
  return config.sides[0].race === unit.race && reachable(config, 0, unit)
}
/** Whether the opponent of a task can send somebody, and whether he opens with him. */
export function metIn(n: number, unit: UnitDef): 'sure' | 'maybe' | null {
  const { config } = taskOf(n), foe = config.sides[1]
  if (foe.race !== unit.race) return null
  const opens = (foe.ready ?? []).some(({ role, crew }) => { const def = raceById.get(foe.race)!.builds.find(o => o.role === role)!; return (def.crews?.find(o => o.id === crew) ?? def.crews?.[0])?.troops.some(squad => squad.unit === unit.id) })
  return opens ? 'sure' : reachable(config, 1, unit) ? 'maybe' : null
}
function reachable(config: BattleConfig, side: 0 | 1, unit: UnitDef) {
  return raceById.get(config.sides[side].race)!.builds.some(def => (def.crews ?? []).some((crew, at) => crew.troops.some(squad => squad.unit === unit.id) && reach(config, side, def, at)))
}
export interface Fit { n: number; /** Whether the opponent opens with the soldier in question. */ sure: boolean }
/** The one that shows him for certain, then one that counts already, then one that is still to be won, then the earliest. */
const pick = (list: readonly Fit[], won: Won): Fit | null => [...list].sort((a, b) => Number(b.sure) - Number(a.sure) || Number(open(won, b.n)) - Number(open(won, a.n)) || Number(!!won[a.n]) - Number(!!won[b.n]) || a.n - b.n)[0] ?? null
/** Numbers of the story battles. The missions have goals of their own, so nobody goes there only to try out a soldier. */
const STORY = PEOPLES.flatMap(storyOf)
/** A battle in which one leads somebody oneself: best one whose opponent opens with somebody he is good against, or else the first one that has him. */
export function battleWith(unit: UnitDef, won: Won = {}): Fit | null {
  const k = unitIndex.get(unit.id)!
  return pick(storyOf(unit.race as RaceId).filter(n => fieldedIn(n, unit)).map(n => ({ n, sure: scouted(getLevel(n)).some(o => edge(k, o.unit) >= BEATS) })), won)
}
/** A battle in which one meets somebody. */
export const battleAgainst = (unit: UnitDef, won: Won = {}): Fit | null => pick(STORY.flatMap(n => { const met = metIn(n, unit); return met ? [{ n, sure: met === 'sure' }] : [] }), won)
/** A battle in which one can send a certain squad, or put up a certain tower, and meets somebody: the one that is looked at if it is so there, or else one of the story. */
export function battleOf(def: BuildDef, at: number, foe: UnitDef, won: Won = {}, stage: Stage = 'all'): Fit | null {
  const race = def.race, both = (n: number) => { const { config } = taskOf(n); return config.sides[0].race === race && reach(config, 0, def, at) ? metIn(n, foe) : null }
  if (stage !== 'all' && both(stage)) return { n: stage, sure: both(stage) === 'sure' }
  return pick(storyOf(race).flatMap(n => { const met = both(n); return met ? [{ n, sure: met === 'sure' }] : [] }), won)
}
/** Whom the opponent of a task opens with, the strongest first. */
export function openersOf(n: number): UnitDef[] {
  const { race, ready = [] } = taskOf(n).config.sides[1], main = ready.flatMap(({ role, crew }) => { const def = raceById.get(race)!.builds.find(o => o.role === role)!, squad = def.crews?.find(o => o.id === crew) ?? def.crews?.[0]; return squad ? [[...squad.troops].sort((a, b) => b.count * unitById.get(b.unit)!.power - a.count * unitById.get(a.unit)!.power)[0].unit] : [] })
  return [...new Set(main)].map(id => unitById.get(id)!)
}
/** The tasks a people is led in, for the picker: the lessons, its story, its errands and its trials, and whatever it does at the gate. */
export const stagesOf = (race: RaceId) => TASKS.filter(n => taskOf(n).config.sides[0].race === race)
