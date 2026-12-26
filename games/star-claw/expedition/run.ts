// The present voyage and all that is left of the earlier ones. Every step is written down at once, so it can be left at any point.
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import type { Witness } from '../afterwards'
import type { Cause, Report } from '../chronicle'
import { part, type Save } from '../store'
import type { Order } from '../war'
import { drawBoosts } from './boosts'
import { eventById, type Deal, type Happening, type Perk } from './events'
import { battleAt, STEPS, type Battlefield } from './foes'
import { ahead, makeRoute, nextStops, stopById, type NodeKind, type Route, type Stop } from './route'

/** Goes up when a voyage of an older edition could not be carried on. */
export const RUN_VERSION = 1
export type Phase = 'map' | 'event' | 'fight' | 'boost' | 'over'
export type Result = 'won' | 'lost' | 'left'
export interface Tally { battles: number; seconds: number; made: number; lost: number; felled: number; razed: number; taken: number; tactics: number; earned: number; units: Record<string, number> }
/** One stop that lies behind. */
export interface Mark { id: string; x: number; y: number; kind: NodeKind; name: Stop['name']; foe?: RaceId; won?: boolean; seconds?: number; core: number; option?: number; boost?: string; /** A lost friendly: the voyage went on all the same. */ gentle?: true }
/** Why the last battle ended the way it did, in ids and numbers. */
export interface Last { won: boolean; cause: Cause; seconds: number; foe: RaceId; ace: string; ram: string; harm: number; ratio: number; held: [number, number]; core: number }
export interface Run {
  v: number; id: string; seed: number; begun: number; race: RaceId; step: number
  route: Route; phase: Phase
  /** The stop behind and the one under way. */
  at: string | null; goal: string | null
  /** How much of the core is left, as a share. */
  wear: number; hull: number; cargo: number; spare: number; tries: number
  boosts: string[]; offer: string[]; perks: Perk[]
  /** What was chosen at a quiet stop, and how it went. `gain` is a boost that came with it. */
  choice: { option: number; luck: boolean; gain?: string } | null
  /** What the page still has to tell: a spare core went, a friendly match was lost. */
  news: 'spare' | 'friendly' | null
  path: Mark[]; tally: Tally; last: Last | null; fought: string[]
  /** False once the hidden chest was opened in one of its battles. */
  official: boolean
  result: Result | null; ended: number
}
/** A voyage that is over, small enough to keep twenty of them. */
export interface Log { id: string; at: number; race: RaceId; step: number; seed: number; result: Result; reached: number; columns: number; nodes: Mark[]; boosts: string[]; tally: Tally; seconds: number; last: Last | null; core: number; official: boolean; finale: RaceId; spare: number }
export interface Book { runs: number; wins: number; bestNode: number; races: Record<RaceId, number>; hardest: number; log: Log[] }
const store = part<{ run: Run | null; /** When it last moved on. */ at: number }>('expedition', () => ({ run: null, at: 0 }))
export const book = part<Book>('expedition-book', () => ({ runs: 0, wins: 0, bestNode: 0, races: { human: 0, swarm: 0, radiant: 0, dark: 0, meteor: 0 }, hardest: 0, log: [] }))
export const current = (): Run | null => { const { run } = store.read(); return run && run.v === RUN_VERSION && Array.isArray(run.route?.stops) ? run : null }
/** Whether there is one that this edition cannot read. */
export const stale = () => { const { run } = store.read(); return !!run && !current() }
/** The voyage that can be carried on, and when it was last touched. */
export const under = (): { run: Run; at: number } | null => { const run = current(); return run && run.phase !== 'over' ? { run, at: store.read().at } : null }
const keep = (run: Run): Run => { store.write({ run, at: Date.now() }); return run }
export const forget = () => { store.write({ run: null }) }

export const FULL = 1, LEAST = .12, AFTER_SPARE = .6
/** Crystals instead of a boost, and what comes into the hold after a won battle. */
export const INSTEAD = 60
export const PRIZE: Partial<Record<NodeKind, number>> = { battle: 25, elite: 55, sky: 50 }
const hold = (v: number) => Math.max(LEAST, Math.min(FULL, Math.round(v * 1000) / 1000))
const clone = <T,>(o: T): T => structuredClone(o)

export function makeRun(race: RaceId, step: number, seed: number, now = Date.now()): Run {
  const { columns, spare, cargo } = STEPS[step]
  return { v: RUN_VERSION, id: now.toString(36) + '-' + seed.toString(36), seed, begun: now, race, step, route: makeRoute(seed, columns, race), phase: 'map', at: null, goal: null, wear: 1, hull: 0, cargo, spare, tries: 0,
    boosts: [], offer: [], perks: [], choice: null, news: null, path: [], tally: { battles: 0, seconds: 0, made: 0, lost: 0, felled: 0, razed: 0, taken: 0, tactics: 0, earned: 0, units: {} }, last: null, fought: [], official: true, result: null, ended: 0 }
}
export const begin = (race: RaceId, step: number, seed: number) => keep(makeRun(race, step, seed))

// ---- on the way ---------------------------------------------------------------------------------
export const goalOf = (run: Run) => stopById(run.route, run.goal)
export const happeningOf = (stop?: Stop): Happening | undefined => stop?.what ? eventById.get(stop.what) : undefined
const brawlOf = (run: Run, stop: Stop) => run.choice ? happeningOf(stop)?.options[run.choice.option]?.brawl : undefined
/** The battle at a stop, as it would be right now; for the one under way, exactly as it will be. */
export const fieldOf = (run: Run, stop: Stop): Battlefield => battleAt(run.goal === stop.id ? run : { ...run, wear: arrive(run, stop) }, stop, run.goal === stop.id ? brawlOf(run, stop) : undefined)
/** A jump wears the core, one through the wormhole twice as much. */
export const jumpCost = (run: Run, stop: Stop) => STEPS[run.step].jump * (stopById(run.route, run.at)?.leap === stop.id ? 2 : 1)
export const arrive = (run: Run, stop: Stop) => hold(run.wear - jumpCost(run, stop))
export function orderOf(run: Run): Order | null {
  const stop = goalOf(run)
  if (run.phase !== 'fight' || !stop) return null
  const { title, config, wit, doctrine, seed } = fieldOf(run, stop)
  return { kind: 'expedition', run: run.id, node: stop.id, title, config, wit, doctrine, seed }
}
/** Whether a saved battle is the one this voyage is in the middle of. */
export const belongs = (run: Run, save: Pick<Save, 'order' | 'slot'>) => { const order = orderOf(run); return !!order && order.kind === 'expedition' && save.order.kind === 'expedition' && save.order.run === order.run && save.order.node === order.node && save.order.seed === order.seed }

/** Sets out for a stop. */
export function travelTo(old: Run, id: string): Run {
  const stop = stopById(old.route, id)
  if (old.phase !== 'map' || !stop || !nextStops(old.route, old.at).includes(id)) return old
  const run = clone(old)
  run.wear = arrive(old, stop); run.goal = id; run.choice = null; run.news = null
  run.phase = happeningOf(stop) && !['battle', 'elite', 'sky', 'finale'].includes(stop.kind) ? 'event' : 'fight'
  return run
}
const luckOf = (run: Run, stop: Stop, extra: number) => seeded(run.seed * 131 + stop.seed * 17 + extra)()
const offerFor = (run: Run, stop: Stop, luck: number) => drawBoosts(run.seed * 97 + stop.seed * 3 + run.boosts.length, run.race, run.boosts, luck)
export const affordable = (run: Run, deal?: Deal) => !deal?.cargo || deal.cargo > 0 || run.cargo + deal.cargo >= 0
/** Takes one of the choices at a quiet stop. What comes of it is settled right here, so nobody can roll twice. */
export function decide(old: Run, option: number): Run {
  const stop = goalOf(old), pick = happeningOf(stop)?.options[option]
  if (old.phase !== 'event' || old.choice || !stop || !pick || !affordable(old, pick.deal)) return old
  const run = clone(old), luck = pick.odds === undefined || luckOf(run, stop, option) < pick.odds
  run.choice = { option, luck }
  if (pick.brawl) return run
  const deal = (luck ? pick.deal : pick.slip) ?? {}
  if (deal.wear) run.wear = hold(run.wear + deal.wear)
  if (deal.hull) run.hull = Math.round((run.hull + deal.hull) * 1000) / 1000
  if (deal.cargo) run.cargo = Math.max(0, run.cargo + deal.cargo)
  if (deal.spare) run.spare += deal.spare
  if (deal.perk) run.perks.push(clone(deal.perk))
  if (deal.boost) { const [gain] = drawBoosts(run.seed * 89 + stop.seed, run.race, run.boosts, .2, deal.boost === 'any' ? undefined : deal.boost, 1); if (gain) { run.boosts.push(gain); run.choice.gain = gain } }
  if (deal.draw) run.offer = offerFor(run, stop, deal.draw === 2 ? 1 : .25)
  return run
}
/** On from the outcome of a quiet stop: into a battle, to a choice of boosts, or back to the map. */
export function proceed(old: Run): Run {
  const stop = goalOf(old)
  if (old.phase !== 'event' || !old.choice || !stop) return old
  const run = clone(old), pick = happeningOf(stop)!.options[old.choice.option]
  if (pick.brawl) { run.phase = 'fight'; return run }
  run.path.push({ id: stop.id, x: stop.x, y: stop.y, kind: stop.kind, name: stop.name, core: run.wear, option: old.choice.option, ...old.choice.gain && { boost: old.choice.gain } })
  return run.offer.length ? { ...run, phase: 'boost' } : land(run)
}
const land = (run: Run): Run => ({ ...run, phase: 'map', at: run.goal, goal: null, choice: null, offer: [], tries: 0 })
/** Takes one of three boosts, or crystals instead. */
export function take(old: Run, id: string | null): Run {
  if (old.phase !== 'boost' || id !== null && !old.offer.includes(id)) return old
  const run = clone(old)
  if (id) { run.boosts.push(id); const mark = run.path[run.path.length - 1]; if (mark) mark.boost = id } else run.cargo += INSTEAD
  return land(run)
}
/** What the core of this voyage left a won battle with. That need not be what it had when the battle ended. */
export function leftWith({ id, order, won }: Pick<Report, 'id' | 'order' | 'won'>): number | null {
  const run = order.kind === 'expedition' && won ? current() : null
  if (!run || order.kind !== 'expedition' || run.id !== order.run || !run.fought.includes(id)) return null
  return run.path.find(mark => mark.id === order.node && mark.won)?.core ?? null
}
/** What a battle does to the voyage. Pure, and without effect for any battle but the one under way. */
export function settle(old: Run, report: Pick<Report, 'id' | 'order' | 'won' | 'time' | 'cause' | 'chest' | 'sides'>): Run {
  const { order } = report, stop = goalOf(old), due = orderOf(old)
  if (order.kind !== 'expedition' || !stop || due?.kind !== 'expedition' || order.run !== old.id || order.node !== old.goal || order.seed !== due.seed || old.fought.includes(report.id)) return old
  const run = clone(old), [own, foe] = report.sides, { tally } = run, brawl = brawlOf(old, stop), best = report.won ? own : foe, worst = report.won ? foe : own
  run.fought.push(report.id)
  if (report.chest) run.official = false
  tally.battles++; tally.seconds += Math.round(report.time); tally.made += own.made; tally.lost += own.lost; tally.felled += foe.lost; tally.razed += own.razed; tally.taken += own.taken; tally.tactics += own.tactics; tally.earned += own.earned
  for (const { id, harm, siege } of [...own.units, ...own.towers]) tally.units[id] = (tally.units[id] ?? 0) + harm + siege
  const helpers = [...best.units, ...best.towers], ram = [...helpers].sort((a, b) => b.siege - a.siege)[0], ace = helpers.sort((a, b) => b.harm + b.siege - a.harm - a.siege)[0]
  run.last = { won: report.won, cause: report.cause, seconds: Math.round(report.time), foe: foe.race, ace: ace?.id ?? '', harm: ace ? ace.harm + ace.siege : 0, ram: ram?.siege ? ram.id : '', ratio: Math.round(best.earned / Math.max(1, worst.earned) * 100) / 100, held: [own.held, foe.held], core: own.core }
  // What was patched up in the middle of a battle stays behind on the field, so a core never leaves better than it came.
  const left = Math.min(run.wear, own.core), friendly = !!brawl?.gentle && !report.won
  run.path.push({ id: stop.id, x: stop.x, y: stop.y, kind: stop.kind, name: stop.name, foe: foe.race, won: report.won, seconds: Math.round(report.time), core: friendly || !report.won && run.spare > 0 ? run.wear : hold(report.won ? left : 0), ...run.choice && { option: run.choice.option }, ...friendly && { gentle: true } })
  run.perks = run.perks.map(o => ({ ...o, left: o.left - 1 })).filter(o => o.left > 0)
  if (friendly) return { ...land(run), news: 'friendly' }
  if (!report.won) {
    if (run.spare <= 0) return { ...run, wear: 0, phase: 'over', result: 'lost', ended: Date.now() }
    return { ...run, spare: run.spare - 1, wear: AFTER_SPARE, phase: 'map', goal: null, choice: null, offer: [], tries: run.tries + 1, news: 'spare' }
  }
  run.wear = hold(left)
  if (stop.kind === 'finale') return { ...run, phase: 'over', result: 'won', ended: Date.now(), at: run.goal, goal: null }
  run.cargo += PRIZE[stop.kind] ?? 25
  run.offer = offerFor(run, stop, stop.kind === 'elite' ? 1 : .16 + .16 * stop.col / run.route.columns)
  return run.offer.length ? { ...run, phase: 'boost' } : land(run)
}
/** The stops that were really left behind, in order. */
export const walked = (path: readonly Mark[]) => path.filter(o => o.won !== false || o.gentle)
/** Every stop once, the way it ended, with the battles that were lost there. */
export function visits(path: readonly Mark[]): (Mark & { losses: number })[] {
  const all = new Map<string, Mark & { losses: number }>()
  for (const o of path) { const losses = (all.get(o.id)?.losses ?? 0) + Number(o.won === false); all.delete(o.id); all.set(o.id, { ...o, losses }) }
  return [...all.values()]
}
export type Standing = 'next' | 'passed' | 'open' | 'lost'
/** How the stops look from where the voyage stands. What is within reach comes first, because a stop where a battle was lost can be tried again. */
export function standings({ route, at, goal, path, phase }: Pick<Run, 'route' | 'at' | 'goal' | 'path' | 'phase'>): (id: string) => Standing {
  // Whoever loses a battle is thrown back to the stop before it, so the other ways are not gone yet.
  const next = new Set(goal ? [goal] : nextStops(route, at)), seen = new Set(path.map(o => o.id)), alive = ahead(route, phase === 'fight' ? at : goal ?? at)
  return id => next.has(id) ? 'next' : seen.has(id) ? 'passed' : alive.has(id) ? 'open' : 'lost'
}
/** The furthest column that has been passed, counted from 1. */
export const reached = (run: Pick<Run, 'path'>) => walked(run.path).reduce((far, { id }) => Math.max(far, Number(id.split('-')[0]) + 1), 0)
export const logOf = (run: Run): Log => ({ id: run.id, at: run.ended || Date.now(), race: run.race, step: run.step, seed: run.seed, result: run.result ?? 'left', reached: reached(run), columns: run.route.columns, nodes: run.path, boosts: run.boosts, tally: run.tally, seconds: run.tally.seconds, last: run.last, core: run.wear, official: run.official, finale: run.route.finale, spare: run.spare })
/** Enters a finished voyage into the book. The same one twice changes nothing. */
export function enter(old: Book, log: Log): Book {
  if (old.log.some(o => o.id === log.id)) return old
  const won = log.official && log.result === 'won'
  return { runs: old.runs + 1, wins: old.wins + Number(won), bestNode: log.official ? Math.max(old.bestNode, log.reached) : old.bestNode, hardest: won ? Math.max(old.hardest, log.step + 1) : old.hardest, races: { ...old.races, [log.race]: (old.races[log.race] ?? 0) + Number(won) }, log: [log, ...old.log].sort((a, b) => b.at - a.at).slice(0, 20) }
}
/** Writes a step down, and closes the book on a voyage that is over. */
export function commit(run: Run): Run { keep(run); if (run.phase === 'over') book.write(enter(book.read(), logOf(run))); return run }
export const abandon = (run: Run): Run => commit({ ...run, phase: 'over', result: 'left', ended: Date.now() })
/** Among finished voyages of the same step: the best one before this. */
export const bestBefore = (log: Log, all: readonly Log[]) => all.filter(o => o.id !== log.id && o.at < log.at && o.step === log.step && o.official).sort((a, b) => Number(b.result === 'won') - Number(a.result === 'won') || b.reached - a.reached || a.seconds - b.seconds)[0]
/** Hangs in the settlement of every battle and looks only at its own. */
export const travel: Witness = report => {
  if (report.order.kind !== 'expedition') return
  const run = current()
  if (!run) return
  const next = settle(run, report)
  if (next !== run) commit(next)
}
