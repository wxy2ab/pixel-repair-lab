// Writes down what happens in a battle while it happens: a row of numbers every few seconds, the moments that matter, and at the
// end a report made of nothing else. It only reads the battle.
import { UNITS } from '../../src/web/minigames/star-claw/content'
import { GUNS, gunNumber } from '../../src/web/minigames/star-claw/crowd'
import type { Duties } from '../../src/web/minigames/star-claw/commander'
import type { Battle, Fx } from '../../src/web/minigames/star-claw/engine'
import { TURRET } from '../../src/web/minigames/star-claw/sites'
import type { RaceId, Side } from '../../src/web/minigames/star-claw/types'
import type { Order } from './war'

/** Seconds between two rows, and what a row holds. */
export const EVERY = 3
export const COLUMNS = ['time', 'heads0', 'heads1', 'power0', 'power1', 'core0', 'core1', 'earned0', 'earned1', 'income0', 'income1', 'places0', 'places1', 'front'] as const
export type Column = typeof COLUMNS[number]
export type MomentKind = 'fire' | 'capture' | 'lost' | 'cast' | 'giant' | 'resort' | 'storm' | 'burning' | 'coreup' | 'raze' | 'crate' | 'colossus' | 'chest' | 'coreDown' | 'mission'
/** `side` is whose doing it was; `id` names the tactic, unit, place or building. */
export interface Moment { t: number; k: MomentKind; side: number; id: string; n: number }
export interface ChronicleState {
  /** Names this battle for good: taken up again out of a save, it is still the same one. */
  id: string
  rows: number[]; moments: Moment[]
  peak: [number, number]; upgrades: [number, number]; built: [number, number]
  /** Place-seconds each side has held, and the most places at once. */
  held: [number, number]; most: [number, number]
  giants: number[]
  /** The hidden chest was opened: such a battle counts for nothing but itself. */
  chest: boolean
  /** Seconds the steward has had everything in hand. */
  handed: number
  /** Least the own army ever was of all troops while there were many, and least of the own core: for turning battles around. */
  brink: number
  /** Every kind of building either side has had: `0:id`. */
  raised: string[]
  marks: number; learned: [number, number]
}
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36)
/** Buildings fall by the hundred in a long war, so the list stops telling of them at some point. Everything else is rare enough to be told to the end. */
const ENOUGH: Partial<Record<MomentKind, number>> = { raze: 260 }, MOST = 5000
const blank = (): ChronicleState => ({ id: newId(), rows: [], moments: [], peak: [0, 0], upgrades: [0, 0], built: [0, 0], held: [0, 0], most: [0, 0], giants: [], chest: false, handed: 0, brink: 1, raised: [], marks: 0, learned: [0, 0] })

export class Chronicle {
  constructor(private readonly battle: Battle, readonly state: ChronicleState = blank()) { if (!state.rows.length) this.row() }
  private mark(k: MomentKind, side: number, id = '', n = 0) { const { moments } = this.state; if (moments.length < (ENOUGH[k] ?? MOST)) moments.push({ t: Math.round(this.battle.time * 10) / 10, k, side, id, n }) }
  private once(k: MomentKind, side: number, id = '', n = 0) { if (!this.state.moments.some(m => m.k === k)) this.mark(k, side, id, n) }
  hear(events: readonly Fx[]) {
    const { state, battle } = this
    for (const { k, side, a, id, n } of events) {
      const own = side as Side
      if (k === 'capture') { this.mark('capture', side, id, n); if (a < 2 && a !== side) this.mark('lost', a, id, n) }
      else if (k === 'cast') this.mark('cast', side, id)
      else if (k === 'resort') this.mark('resort', side, id)
      else if (k === 'chest') { state.chest = true; this.mark('chest', side) }
      else if (k === 'crate') this.mark('crate', side, id, a)
      else if (k === 'build') { if (own < 2) state.built[own]++ }
      else if (k === 'learn') { if (own < 2) state.learned[own]++ }
      else if (k === 'upgrade') { if (own < 2) state.upgrades[own]++; if (id === 'core') this.mark('coreup', side, id, a) }
      else if (k === 'raze') { if (id === 'core') this.mark('coreDown', side, id); else if (id !== 'turret' && own < 2) this.mark('raze', 1 - side, id) }
      else if (k === 'omen' && id === 'colossus') this.mark('colossus', battle.config.colossus!.side)
    }
  }
  /** Call after every step. */
  stepped(duties?: Duties) {
    const { battle, state } = this, { sides, contest, time, sky, crowd } = battle, [a, b] = sides
    if (crowd.shots) this.once('fire', 2)
    if (time > sky.storm) this.once('storm', 2)
    if (time > sky.burning) this.once('burning', 2)
    if (battle.config.mission && battle.mission >= battle.config.mission.seconds) this.once('mission', 0)
    state.peak[0] = Math.max(state.peak[0], a.count); state.peak[1] = Math.max(state.peak[1], b.count)
    if (duties?.base && duties.sites && duties.tactics) state.handed += 1 / 15
    if (battle.ticks % 15 === 0) {
      for (const side of [0, 1] as const) { const n = contest.held(side).length; state.held[side] += n; state.most[side] = Math.max(state.most[side], n) }
      if (a.count + b.count > 80) state.brink = Math.min(state.brink, a.power / (a.power + b.power || 1), a.core.hp / a.core.max)
      const { made } = crowd.tally
      UNITS.forEach((unit, type) => { if (unit.giant) for (const side of [0, 1]) { const key = side * UNITS.length + type; if (made[key] && !state.giants.includes(key)) { state.giants.push(key); this.mark('giant', side, unit.id) } } })
    }
    if (time >= state.marks + EVERY || battle.winner !== null) this.row()
  }
  private row() {
    const { battle, state } = this, { sides: [a, b], contest, time } = battle, tidy = (v: number) => Math.round(v * 1000) / 1000
    state.marks = time
    for (const s of battle.structs) if (s.def) { const key = s.side + ':' + s.def.id; if (!state.raised.includes(key)) state.raised.push(key) }
    state.rows.push(...[time, a.count, b.count, a.power, b.power, Math.max(0, a.core.hp / a.core.max), Math.max(0, b.core.hp / b.core.max), a.stats.earned, b.stats.earned, battle.income(0), battle.income(1), contest.held(0).length, contest.held(1).length, battle.front].map(tidy))
  }
}
/** One column of a report, for a chart. */
export const column = (rows: readonly number[], name: Column) => { const at = COLUMNS.indexOf(name), out: number[] = []; for (let i = at; i < rows.length; i += COLUMNS.length) out.push(rows[i]); return out }

// ---- the report ---------------------------------------------------------------------------------
export interface UnitScore { id: string; made: number; lost: number; kills: number; harm: number; siege: number }
export interface SideReport {
  race: RaceId; core: number; coreLevel: number; made: number; lost: number; peak: number; razed: number; ruined: number; earned: number; spent: number; tactics: number; taken: number; lostSites: number
  built: number; upgrades: number; learned: number; held: number; mostPlaces: number
  /** Every kind of troops it fielded, the one that did most first; `towers` sums up its buildings. */
  units: UnitScore[]; towers: UnitScore[]
}
/** Why it is over: the core was shot down, burned up in the storm, or the task was done. */
export type Cause = 'core' | 'burned' | 'mission'
export interface Report {
  id: string; /** The battle it is about. Two reports share it when a battle was taken up again after its end. */ battle?: string; at: number; order: Order; won: boolean; cause: Cause; time: number
  /** Stars of a level, whether the core and the time were good enough, and the quickest win before. */
  stars?: number; whole?: boolean; fast?: boolean; before?: number; record?: boolean
  chest: boolean; handed: number; brink: number
  /** Kinds of buildings that stood: `0:id`. Ids of tactics the player cast are in the moments. */
  raised: string[]
  sides: [SideReport, SideReport]; rows: number[]; moments: Moment[]
  /** Achievements that came with it. */
  honours: string[]
}
/** Which soldier or building every gun belongs to. */
export const OWNER = (() => {
  const own: ({ unit: number } | { build: string } | null)[] = GUNS.map(() => null)
  UNITS.forEach((unit, n) => { for (const gun of unit.guns) own[gunNumber(gun)] = { unit: n } })
  return own
})()
function sideReport(battle: Battle, state: ChronicleState, side: Side): SideReport {
  const { race, core, stats } = battle.sides[side], { tally } = battle.crowd, units = new Map<number, UnitScore>(), towers = new Map<string, UnitScore>(), at = side * UNITS.length
  UNITS.forEach((unit, n) => { if (tally.made[at + n] || tally.lost[at + n]) units.set(n, { id: unit.id, made: tally.made[at + n], lost: tally.lost[at + n], kills: 0, harm: 0, siege: 0 }) })
  GUNS.forEach((gun, n) => {
    const key = side * GUNS.length + n, kills = tally.kills[key], harm = tally.harm[key], siege = tally.siege[key], owner = OWNER[n]
    if (!kills && !harm && !siege) return
    let score: UnitScore
    if (owner && 'unit' in owner) { score = units.get(owner.unit) ?? { id: UNITS[owner.unit].id, made: 0, lost: 0, kills: 0, harm: 0, siege: 0 }; units.set(owner.unit, score) }
    else { const id = race.builds.find(b => b.gun === gun)?.id ?? (race.core.gun === gun ? 'core' : gun === TURRET ? 'turret' : 'gift'); score = towers.get(id) ?? { id, made: 0, lost: 0, kills: 0, harm: 0, siege: 0 }; towers.set(id, score) }
    score.kills += kills; score.harm += harm; score.siege += siege
  })
  const sorted = (all: Iterable<UnitScore>) => [...all].sort((a, b) => b.harm + b.siege - a.harm - a.siege).map(o => ({ ...o, harm: Math.round(o.harm), siege: Math.round(o.siege) }))
  return { race: race.id, core: Math.max(0, core.hp / core.max), coreLevel: core.level, made: stats.made, lost: stats.lost, peak: state.peak[side], razed: stats.razed, ruined: stats.ruined, earned: Math.round(stats.earned), spent: Math.round(stats.spent), tactics: stats.tactics, taken: stats.taken, lostSites: stats.lostSites,
    built: state.built[side], upgrades: state.upgrades[side], learned: state.learned[side], held: Math.round(state.held[side]), mostPlaces: state.most[side], units: sorted(units.values()), towers: sorted(towers.values()) }
}
export function reportOf(battle: Battle, { state }: Chronicle, order: Order): Report {
  const won = battle.winner === 0, { mission } = battle.config, loser = battle.sides[won ? 1 : 0]
  return { id: newId(), battle: state.id, at: Date.now(), order, won, time: battle.time,
    cause: won && mission && battle.mission >= mission.seconds ? 'mission' : battle.time > battle.sky.burning && battle.time - loser.core.hurtAt > 1.5 ? 'burned' : 'core',
    chest: state.chest, handed: state.handed, brink: state.brink, raised: state.raised, sides: [sideReport(battle, state, 0), sideReport(battle, state, 1)], rows: state.rows, moments: state.moments, honours: [] }
}
