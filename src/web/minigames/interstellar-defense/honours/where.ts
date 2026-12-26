// The way to an achievement: where it can best be earned from here on. A task if there is one that has whatever it takes, otherwise an
// ordinary free battle or the watch without an end. The original 55 levels never change, so what is written down about them here stays true.
import { raceById, UNITS, unitById, unitIndex } from '../content'
import { beats } from '../counters'
import { getLevel, LESSONS, LEVEL_COUNT } from '../levels'
import type { FreeRules } from '../plan'
import { FINALE, open, TASK_COUNT, type Won } from '../tasks'
import type { Feature, Klass, RaceId, SiteKind, UnitDef } from '../types'
import { BY_STARS, COLLECTED, isEarned, piecesOf, type Collection, type Laurels } from './laurels'
import { honourById, isRace } from './list'

/** A task that is open, a free battle under certain rules (whatever they leave out is up to the player), or the watch at the gate. */
export type Where = { at: 'task'; task: number } | { at: 'free'; rules: Partial<FreeRules> } | { at: 'endless'; race?: RaceId }

const range = (from: number, till: number) => Array.from({ length: till - from + 1 }, (_, k) => from + k)
/** Levels on whose maps there is such a place. Worked out once from the maps themselves: building one takes far too long for a page. */
export const PLACES: Readonly<Record<SiteKind, readonly number[]>> = {
  ore: range(1, LEVEL_COUNT),
  well: [1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 33, 35, 36, 37, 38, 39, 40, 41, 44, 48, 49, 51, 52, 54, 55],
  salvage: [1, 4, 5, 6, 7, 8, 9, 11, 13, 14, 15, 17, 18, 21, 22, 25, 26, 30, 31, 32, 34, 36, 37, 42, 43, 46, 47, 49, 51, 55],
  arsenal: [1, 4, 10, 17, 19, 21, 24, 27, 31, 39, 40, 44, 45, 46, 49, 50, 51, 54],
  gate: [8, 12, 14, 16, 17, 18, 23, 24, 29, 36, 39, 40, 42, 51, 52],
  aegis: [2, 7, 10, 20, 22, 23, 25, 26, 29, 31, 32, 34, 35, 43, 48],
  pulsar: [3, 5, 13, 14, 15, 16, 17, 19, 25, 26, 27, 28, 30, 32, 33, 35, 38, 39, 41, 43, 44, 45, 46, 47, 50, 53],
  nano: [2, 4, 6, 7, 9, 10, 11, 15, 17, 18, 20, 21, 22, 23, 24, 26, 29, 34, 35, 38, 39, 41, 43, 45, 46, 47, 48, 50, 51, 53, 54],
  skygun: [5, 8, 9, 18, 21, 33, 36, 41, 47, 55],
  mercs: [1, 2, 3, 8, 9, 13, 14, 15, 19, 20, 21, 24, 27, 28, 29, 31, 32, 33, 34, 36, 37, 40, 41, 44, 45, 48, 50, 51, 52, 53, 54, 55],
  wrecks: [3, 4, 6, 11, 12, 13, 15, 16, 28, 30, 37, 38, 42, 44, 53, 54],
  drones: [1, 2, 5, 8, 10, 12, 14, 16, 17, 19, 20, 23, 27, 30, 31, 32, 33, 34, 35, 40, 42, 43, 44, 46, 47, 48, 49, 52, 53, 55],
}

/** What an achievement asks of a battle. */
interface Need {
  /** What must not be closed. */
  open?: readonly Feature[]
  /** Somebody of one's own who has to be there. */
  own?: string
  /** Somebody the other side opens with, and goes on sending. */
  foe?: (unit: UnitDef) => boolean
  /** Places of these kinds, one of which is enough. */
  place?: readonly SiteKind[]
  /** Whether the gate has to be held; `false` where only the enemy's core will do. */
  hold?: boolean
  map?: readonly string[]
  /** It takes its time, so those battles come first in which the gate has to be held: they go on for four minutes and longer. */
  long?: true
  /** The opponent has to be able to hurt. */
  hard?: true
  /** From which battle of a campaign on, and the lessons that will do as well. */
  from?: number; lessons?: readonly number[]
}
const klass = (...list: Klass[]) => (unit: UnitDef) => list.includes(unit.klass)
const RADAR = { open: ['radar', 'crews'], lessons: [2] } as const satisfies Need
const ANY: Need = {}, SOME: Need = { from: 5 }
/** The achievements that a single battle proves. Those of one people need its own battles in any case. */
const NEEDS: Readonly<Record<string, Need>> = {
  A21: RADAR, A22: RADAR, A23: RADAR, A24: { ...RADAR, lessons: [], from: 5 }, A25: { ...RADAR, lessons: [], from: 2 }, A26: { ...RADAR, lessons: [], from: 2 },
  A27: { ...RADAR, lessons: [], foe: unit => unit.id === 'shade' }, A28: { ...RADAR, lessons: [], from: 2 }, A29: { ...RADAR, lessons: [], from: 2, long: true }, A30: { ...RADAR, lessons: [], from: 2, long: true },
  A31: { ...RADAR, lessons: [], hard: true, long: true }, A32: SOME, A33: { ...RADAR, foe: klass('air') }, A34: { ...RADAR, lessons: [5], from: 2 },
  A36: { hold: true }, A37: { hold: true }, A38: { hold: true, hard: true },
  A40: { lessons: [3] }, A41: { from: 2 }, A42: SOME, A43: { from: 2, long: true }, A44: { from: 2, long: true }, A45: { place: ['mercs', 'wrecks', 'drones'] }, A46: { place: ['nano'] }, A47: { place: ['gate'] }, A48: ANY,
  A51: { own: 'aegis' }, A52: { own: 'medic', long: true }, A53: { own: 'cannon' }, A54: { open: ['dome'], long: true }, A55: { own: 'rocketeer', foe: unit => unit.id === 'sunship' },
  A56: ANY, A57: { own: 'digger' }, A58: { own: 'popper' }, A59: { own: 'brood', long: true }, A60: { own: 'wasp', foe: unit => unit.id === 'cannon' },
  A61: { own: 'mirror', foe: klass('shooter') }, A62: { own: 'monk' }, A63: ANY, A64: { own: 'sunship' }, A65: { own: 'kindler' },
  A66: { own: 'hacker' }, A67: { own: 'hacker' }, A68: { own: 'stasis', foe: klass('giant') }, A69: { own: 'shade' }, A70: ANY,
  A71: { own: 'roller', open: ['drill'] }, A72: { own: 'raiser', foe: klass('armour', 'giant') }, A73: { own: 'ember', foe: klass('shield') }, A74: ANY, A75: { own: 'splitter' },
  A76: ANY, A77: { map: ['shards', 'crater'] }, A78: ANY, A79: { foe: klass('shield') }, A80: { foe: klass('diver'), lessons: [5] },
  A81: { open: ['drill'], lessons: [4] }, A82: { open: ['drill'], from: 5, long: true }, A83: { open: ['drill'] }, A84: { open: ['drill'], from: 5, long: true }, A85: { from: 10 }, A86: ANY,
  // Where two narrow roads lead across, armies slip past each other, and a battle can still turn after a core has been hit hard.
  A88: ANY, A89: { map: ['shards'], hold: false, from: 5 }, A90: { ...RADAR, lessons: [], from: 2 },
}

interface Level { n: number; race: RaceId; index: number; hold: boolean; hard: boolean; map: string; sky?: string; closed: ReadonlySet<Feature>; foes: readonly UnitDef[]; mine: ReadonlySet<string> }
let levels: readonly Level[] | null = null
/** What there is to know about the 55 levels, looked up once. */
const all = () => levels ??= range(1, LEVEL_COUNT).map((n): Level => {
  const { race, foe, grade, index, config } = getLevel(n), closed = new Set(config.closed), crews = raceById.get(foe)!.builds.flatMap(def => def.crews ?? [])
  // A camp that cannot be set to another squad sends its first one.
  const mine = raceById.get(race)!.builds.flatMap(def => closed.has(def.role) ? [] : (def.crews ?? []).slice(0, closed.has('crews') ? 1 : undefined)).flatMap(crew => crew.troops.map(o => o.unit))
  return { n, race, index, hold: !!config.hold, hard: grade === 'hard' || grade === 'expert', map: config.map, sky: config.sky, closed, mine: new Set(mine), foes: (config.sides[1].ready ?? []).flatMap(o => crews.find(crew => crew.id === o.crew)?.troops ?? []).map(o => unitById.get(o.unit)!) }
})
/** Levels that have whatever it takes, the best first. */
function fitting({ open, own, foe, place, hold, map, long, hard, from = 1, lessons = [] }: Need, race?: RaceId): number[] {
  const fit = all().filter(o => (o.n <= LESSONS ? lessons.includes(o.n) : o.index >= from) && (!race || o.race === race) && (!open || open.every(what => !o.closed.has(what))) && (!own || o.mine.has(own))
    && (!foe || o.foes.some(foe)) && (!place || place.some(kind => PLACES[kind].includes(o.n))) && (hold === undefined || o.hold === hold) && (!hard || o.hard) && (!map || map.includes(o.map)))
  return (long ? [...fit.filter(o => o.hold), ...fit.filter(o => !o.hold)] : fit).map(o => o.n)
}
/** Somewhere new if there is such a level, so that a star comes along as well. */
const pick = (won: Won, tasks: readonly number[]): Where | null => tasks.length ? { at: 'task', task: tasks.find(n => !won[n]) ?? tasks[0] } : null

/** An ordinary free battle, the only kind that counts. */
const free = (rules: Partial<FreeRules>): Where => ({ at: 'free', rules: { ...rules, sky: 'none', doctrine: 'any', layout: null } })
/** Where one word of a collection comes from. */
const WORD: Partial<Record<Collection, (won: Won, word: string) => Where | null>> = {
  answers: (won, race) => pick(won, fitting({ ...RADAR, lessons: [2] }, race as RaceId)), gates: (won, race) => pick(won, fitting({ hold: true }, race as RaceId)), watches: (_, race) => ({ at: 'endless', race: race as RaceId }),
  maps: (_, map) => free({ map }), peoples: (_, race) => free({ race: race as RaceId }), bands: (_, band) => free({ band }),
  places: (won, kind) => pick(won, fitting({ place: [kind as SiteKind], lessons: [3] })), skies: (won, sky) => pick(won, all().filter(o => o.sky === sky).map(o => o.n)),
  units: (won, unit) => pick(won, fitting({ own: unit }, unitById.get(unit)!.race as RaceId)),
  tactics: (won, tactic) => { const race = UNITS.find(unit => unit.race !== 'neutral' && raceById.get(unit.race)!.tactics.some(o => o.id === tactic))!.race as RaceId; return pick(won, fitting({ open: [raceById.get(race)!.tactics.find(o => o.id === tactic)!.effect], lessons: [5] }, race)) },
  // Somebody of this class, and whoever he is good against among those the other side opens with.
  classes: (won, id) => pick(won, all().filter(o => o.n > LESSONS && [...o.mine].some(unit => unitById.get(unit)!.klass === id && o.foes.some(foe => beats(unitIndex.get(unit)!, unitIndex.get(foe.id)!)))).map(o => o.n)),
}

/** The mission in which three stone children are brought home. */
const CHILDREN = 65
/** Where it can best be earned from here on. Null once it has been earned. */
export function whereTo(laurels: Laurels, won: Won, id: string): Where | null {
  const honour = honourById.get(id)
  if (!honour || isEarned(laurels, won, id)) return null
  const rule = BY_STARS[id], shelf = COLLECTED[id]
  if (rule) {
    const [what, tasks] = rule, lacking = tasks.filter(n => !won[n] || what === 'stars' && won[n]!.stars < 3), ready = lacking.filter(n => open(won, n))
    // Behind a door that is still shut there is always something to win first.
    return { at: 'task', task: ready.find(n => !won[n]) ?? ready[0] ?? [...range(LESSONS + 1, LEVEL_COUNT), ...range(FINALE, TASK_COUNT)].find(n => !won[n])! }
  }
  if (shelf) {
    let first: Where | null = null
    for (const { id: word, done } of piecesOf(laurels, id)!) if (!done) { const way = WORD[shelf]!(won, word); if (way && (way.at !== 'task' || !won[way.task])) return way; first ??= way }
    return first
  }
  if (id === 'A49') return { at: 'task', task: CHILDREN }
  const need = NEEDS[id]
  return need ? pick(won, fitting(need, isRace(honour.series) ? honour.series : undefined)) : { at: 'endless' }
}
