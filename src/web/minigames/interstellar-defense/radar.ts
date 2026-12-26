// What the radar makes of the battlefield: what the enemy has sent out, which of it hurts most, and what to send against it.
// The player reads it on the screen, the generals use the same words.
import { outputOf, squadPower, unitIndex, UNITS } from './content'
import { BEATS, edge } from './counters'
import { LIVING } from './crowd'
import type { Battle, Struct } from './engine'
import { KLASSES, WHY } from './klass'
import { t, type BuildDef, type Crew, type Klass, type Side, type Text } from './types'

/** Seconds the ring needs from one end of the map to the other, before and after the drill for it. */
export const SWEEP = 14, FAST_SWEEP = 7
/** For how long somebody who has been caught by a sweep can be seen. */
export const EXPOSED = 7
export interface Sighting { klass: Klass; power: number; share: number; heads: number; /** The kind of unit that makes up most of it. */ unit: number }
export interface Report {
  at: number
  /** Strength of everything the enemy has out there, and how many heads that is. */
  power: number; heads: number
  /** Share of every kind of unit in what the enemy has, or will have if the forecast is known. */
  mix: Float32Array
  /** The same by what they are for, the biggest group first. */
  seen: readonly Sighting[]
  /** What the enemy's camps are set to, for whoever can tell. */
  camps: readonly { def: BuildDef; crew: Crew; level: number; changing: boolean }[] | null
  /** What hurts the own troops most, and whom. */
  threat: { unit: number; victim: number } | null
}
/** One piece of advice: switch a camp over, or put something up. */
export interface Advice { k: 'crew' | 'build'; def: BuildDef; struct: number; crew: number; gain: number; /** Who beats whom, by number of the unit; -1 for a tower. */ unit: number; against: number; why: Text }

const share = (list: Float32Array) => { const all = list.reduce((a, b) => a + b, 0); return all > 0 ? list.map(v => v / all) : list }
/** Strength of everybody a side has on the field, by kind. */
function census(battle: Battle, side: Side) {
  const { crowd } = battle, list = new Float32Array(UNITS.length)
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side) list[crowd.type[i]] += crowd.strength(i)
  return list
}
/** What the camps of a side send every second, by kind. */
function pipeline(battle: Battle, side: Side) {
  const list = new Float32Array(UNITS.length)
  for (const s of battle.structs) if (s.side === side && s.def?.crews && s.alive) {
    const crew = s.def.crews[s.retool?.crew ?? s.crew], rate = outputOf(s.def, s.level) / squadPower(crew)
    for (const { unit, count } of crew.troops) { const k = unitIndex.get(unit)!; list[k] += rate * count * UNITS[k].power }
  }
  return list
}
/** Looks at a side's enemy. With a forecast, what is on its way counts as much as what is there. */
export function look(battle: Battle, side: Side, forecast: boolean): Report {
  const foe = 1 - side as Side, out = census(battle, foe), power = out.reduce((a, b) => a + b, 0), now = share(out), next = share(pipeline(battle, foe)), known = power > 25
  const mix = forecast ? known ? now.map((v, k) => (v + next[k]) / 2) : next : now, groups = new Map<Klass, Sighting>()
  let heads = 0
  for (let k = 0; k < UNITS.length; k++) {
    if (!mix[k]) continue
    const { klass } = UNITS[k], n = battle.crowd.census[foe][k], seen = groups.get(klass) ?? { klass, power: 0, share: 0, heads: 0, unit: k }
    if (mix[k] > (seen.unit === k ? 0 : mix[seen.unit])) seen.unit = k
    seen.power += out[k]; seen.share += mix[k]; seen.heads += n; heads += n
    groups.set(klass, seen)
  }
  // ---- what hurts most: counted by how much there is of it and of whom it beats
  const coming = pipeline(battle, side), own = share(census(battle, side).map((v, k) => v + coming[k] * 12))
  let threat: Report['threat'] = null, worst = .012
  for (let k = 0; k < UNITS.length; k++) if (mix[k]) for (let j = 0; j < UNITS.length; j++) if (own[j]) { const harm = mix[k] * own[j] * edge(k, j); if (harm > worst) { worst = harm; threat = { unit: k, victim: j } } }
  return { at: battle.time, power, heads, mix, seen: [...groups.values()].sort((a, b) => b.share - a.share), threat,
    camps: forecast ? battle.structs.filter(s => s.side === foe && s.def?.crews).map(s => ({ def: s.def!, crew: s.def!.crews![s.retool?.crew ?? s.crew], level: s.level, changing: !!s.retool })) : null }
}
/** How much better than usual a squad does against such an army. */
export function judge(mix: Float32Array, crew: Crew) {
  const all = squadPower(crew)
  let sum = 0
  for (const { unit, count } of crew.troops) { const k = unitIndex.get(unit)!, part = count * UNITS[k].power / all; for (let j = 0; j < mix.length; j++) if (mix[j]) sum += part * mix[j] * edge(k, j) }
  return sum
}
/** How far an opening tells what is still to come: the rest is anybody's guess. */
const OPENING = .5
/** What a side knows about the army it is up against, by kind: the latest report of its radar, or else what it has been told before the
 * battle. Null while it can only guess. */
export function known(battle: Battle, side: Side): Float32Array | null {
  const { report, expects } = battle.sides[side], { config } = battle
  if (expects) return expects
  if (report && report.power > 20) return report.mix
  const list = new Float32Array(UNITS.length), { builds } = battle.sides[1 - side].race
  for (const { role, crew: id, level = 1 } of config.briefed && side === 0 && config.sides[1].ready || []) {
    const def = builds.find(o => o.role === role)!, crew = def.crews?.find(o => o.id === id) ?? def.crews?.[0]
    if (crew) for (const { unit, count } of crew.troops) { const k = unitIndex.get(unit)!; list[k] += outputOf(def, level) * count * UNITS[k].power / squadPower(crew) }
  }
  return list.some(v => v > 0) ? share(list).map(v => v * OPENING) : null
}
/** Whether a building is a good answer to what is known of the enemy. */
export function favours(battle: Battle, side: Side, def: BuildDef) {
  const mix = known(battle, side)
  if (!mix) return false
  return def.crews ? Math.max(...def.crews.map(crew => judge(mix, crew))) >= .1 : def.role === 'flak' && mix.reduce((sum, v, k) => sum + (UNITS[k].armor === 'air' ? v : 0), 0) > .2
}
/** Whom a camp has to fear most, by number, if even the better one of its squads comes off badly against what is known of the enemy. */
export function dreads(battle: Battle, side: Side, def: BuildDef): number | null {
  const mix = known(battle, side)
  if (!mix || !def.crews) return null
  const value = def.crews.slice(0, battle.lacks('crews') ? 1 : 2).map(crew => judge(mix, crew)), best = Math.max(...value)
  if (best > -.08) return null
  const { troops } = def.crews[value.indexOf(best)], harm = [...mix].map((v, k) => v && troops.reduce((sum, { unit, count }) => { const own = unitIndex.get(unit)!; return sum - count * UNITS[own].power * v * edge(own, k) }, 0))
  return harm.indexOf(Math.max(...harm))
}
/** The squad a new camp starts with, if not the usual one: whoever does clearly better against what is known, whom it beats and why. */
export function starter(battle: Battle, side: Side, def: BuildDef): { crew: number; against: number; why: Text } | null {
  const mix = battle.lacks('crews') ? null : known(battle, side)
  if (!mix || !def.crews || def.crews.length < 2) return null
  const value = def.crews.map(crew => judge(mix, crew)), crew = value.indexOf(Math.max(...value))
  return value[crew] > value[0] + .12 ? { ...reason(mix, def.crews[crew], def.crews[0]), crew } : null
}
/** The same as a bare number, for everybody who puts up a camp. */
export const firstCrew = (battle: Battle, side: Side, def: BuildDef) => starter(battle, side, def)?.crew ?? 0
/** Whom of a squad to name, and against whom: the pair that brings in the most. A soldier who marches with the squad `now` as well is
 * no reason to change over; if the new ones beat nobody, it is because somebody of the old squad has met his nemesis. */
function reason(mix: Float32Array, crew: Crew, now?: Crew): { unit: number; against: number; why: Text } {
  const parts = (squad?: Crew) => new Map(squad?.troops.map(({ unit, count }) => { const k = unitIndex.get(unit)!; return [k, count * UNITS[k].power / squadPower(squad)] })), fresh = parts(crew), old = parts(now)
  /** The pair that weighs most among those who are more in one squad than in the other. */
  const weighed = (more: Map<number, number>, less: Map<number, number>, beats: (k: number, j: number) => number, least = BEATS) => {
    let best = 0, pair: [unit: number, foe: number] | null = null
    for (const [k, part] of more) for (let j = 0; j < mix.length; j++) { const gain = (part - (less.get(k) ?? 0)) * mix[j] * beats(k, j); if (gain > best && beats(k, j) >= least) { best = gain; pair = [k, j] } }
    return pair as [number, number] | null
  }
  const good = weighed(fresh, old, edge)
  if (good) return { unit: good[0], against: good[1], why: whyOf(...good) }
  const [main] = [...fresh].sort((a, b) => b[1] - a[1] || (old.has(a[0]) ? 1 : -1))[0], bad = weighed(old, fresh, (k, j) => edge(j, k), .03)
  if (!bad) return { unit: main, against: -1, why: t('眼下最稳的选择', 'The safest choice right now') }
  const [mine, foe] = bad.map(k => UNITS[k].name), name = UNITS[main].name
  return { unit: main, against: -1, why: edge(bad[1], bad[0]) >= BEATS ? t(`${foe.zh}克制${mine.zh}，先把${mine.zh}换下来`, `${foe.en}: just what your ${mine.en} should not meet, so send somebody else`)
    : t(`${mine.zh}打${foe.zh}有点吃亏，${name.zh}更稳`, `Your ${mine.en} comes off worse against the ${foe.en}. The ${name.en} is the safer choice`) }
}
/** Why one kind of unit beats another one, in a sentence. */
export function whyOf(unit: number, foe: number): Text {
  const a = UNITS[unit], b = UNITS[foe]
  return WHY[a.klass]?.[b.klass] ?? (edge(unit, foe) >= BEATS ? t(`${KLASSES[a.klass].name.zh}打${KLASSES[b.klass].name.zh}很划算`, `${KLASSES[a.klass].name.en} troops do well against ${KLASSES[b.klass].name.en.toLowerCase()} troops`) : t('眼下最稳的选择', 'The safest choice right now'))
}
/** A camp that sends what all the others send already adds less: nobody wants to be answered by one single kind of unit. */
const CROWDED = .3
/** What a side should change so its camps answer such an army, the most rewarding change first. `lean` makes it think twice before it leaves something that works. */
export function advise(battle: Battle, side: Side, mix: Float32Array, lean = .12): Advice[] {
  const camps = battle.structs.filter((s): s is Struct & { def: BuildDef } => s.side === side && !!s.def?.crews && s.alive), have = new Map<Klass, number>(), list: Advice[] = []
  const main = (crew: Crew) => [...crew.troops].sort((a, b) => b.count * UNITS[unitIndex.get(b.unit)!].power - a.count * UNITS[unitIndex.get(a.unit)!].power)[0].unit, klass = (crew: Crew) => UNITS[unitIndex.get(main(crew))!].klass
  const all = camps.reduce((sum, s) => sum + outputOf(s.def, s.level), 0) || 1, part = (s: Struct & { def: BuildDef }) => outputOf(s.def, s.level) / all
  for (const s of camps) { const k = klass(s.def.crews![s.retool?.crew ?? s.crew]); have.set(k, (have.get(k) ?? 0) + part(s)) }
  // ---- the biggest camps decide first, the others see what they have chosen
  for (const s of [...camps].sort((a, b) => part(b) - part(a))) {
    const crews = s.def.crews!, now = s.retool?.crew ?? s.crew
    if (crews.length < 2) continue
    const own = part(s), old = klass(crews[now])
    have.set(old, have.get(old)! - own)
    const value = crews.map(crew => judge(mix, crew) - CROWDED * (have.get(klass(crew)) ?? 0)), best = value.indexOf(Math.max(...value)), gain = value[best] - value[now], pick = best !== now && gain > lean ? best : now
    have.set(klass(crews[pick]), (have.get(klass(crews[pick])) ?? 0) + own)
    if (pick !== now) list.push({ k: 'crew', def: s.def, struct: s.id, crew: pick, gain: gain * (.4 + own * 2), ...reason(mix, crews[pick], crews[now]) })
  }
  // ---- whatever is missing altogether
  const { race } = battle.sides[side], flying = mix.reduce((sum, v, k) => sum + (UNITS[k].armor === 'air' ? v : 0), 0), foes = battle.structs.filter(s => s.side !== side)
  for (const def of race.builds) {
    if (battle.structs.some(s => s.side === side && s.def === def) || battle.unlocked(side, def.id) !== null) continue
    if (def.crews) {
      const value = def.crews.map(crew => judge(mix, crew) - CROWDED * (have.get(klass(crew)) ?? 0)), best = value.indexOf(Math.max(...value))
      if (value[best] > .08) list.push({ k: 'build', def, struct: -1, crew: best, gain: value[best] * .8, ...reason(mix, def.crews[best]) })
    } else if (def.role === 'flak' && flying > .2) {
      const against = [...mix.keys()].filter(k => UNITS[k].armor === 'air').sort((a, b) => mix[b] - mix[a])[0]
      list.push({ k: 'build', def, struct: -1, crew: -1, gain: flying * .5, unit: -1, against, why: t('只打天上的，飞行单位最怕它', 'It only shoots at the sky, and fliers fear nothing more') })
    } else if (def.role === 'dome' && foes.some(s => s.def?.role === 'mortar' || s.def?.role === 'doom'))
      list.push({ k: 'build', def, struct: -1, crew: -1, gain: .12, unit: -1, against: -1, why: t('挡住从天上砸下来的炮弹', 'It stops the shells that come down from above') })
  }
  return list.sort((a, b) => b.gain - a.gain)
}
/** Every kind of soldier a side can send in this battle, by number: lessons and the first battles of a campaign keep some at home. */
export function castOf(battle: Battle, side: Side): ReadonlySet<number> {
  const fixed = battle.lacks('crews'), crews = [
    ...battle.sides[side].race.builds.flatMap(def => battle.lacks(def.role) ? [] : def.crews?.slice(0, fixed ? 1 : 2) ?? []),
    ...battle.structs.flatMap(s => s.side === side && s.def?.crews ? fixed ? [s.def.crews[s.crew]] : s.def.crews : []),
  ]
  return new Set(crews.flatMap(crew => crew.troops.map(({ unit }) => unitIndex.get(unit)!)))
}
