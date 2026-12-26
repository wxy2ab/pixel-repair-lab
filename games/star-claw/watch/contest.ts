// The league of the five races and the knockout cup: who meets whom, where, and what follows from the results. Nothing in here
// fights; it is all plain data that can be kept and taken up again.
import { DOCTRINES } from '../../../src/web/minigames/star-claw/commander'
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import { LAYOUTS, MAPS } from '../../../src/web/minigames/star-claw/maps'
import { SKIES } from '../../../src/web/minigames/star-claw/sky'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { RACE_IDS } from '../war'
import type { Bout, Ground, Score } from './bout'

/** `any` plays another doctrine in every match. */
export interface Entrant { race: RaceId; doctrine: string; wild?: true }
/** One battle. `tie` is the meeting it belongs to: both legs of a meeting are fought on the same field with the sides changed. */
export interface Fixture { id: string; round: number; tie: number; leg: 0 | 1; sides: [number, number]; bout: Bout; score?: Score }
export interface Terms { seed: number; band: string; /** Every meeting is fought twice, once from each side. */ full: boolean; skies: boolean }
export interface Contest extends Terms { v: 1; kind: 'league' | 'cup'; entrants: Entrant[]; fixtures: Fixture[] }
/** Points for a win. A battle always has a winner: the star storm sees to it. */
export const WIN = 3

/** Chance of its own for every meeting, so nothing depends on the order they are fought in. */
const dice = (seed: number, tie: number) => { const roll = seeded(seed * 101 + tie * 7717 + 3); roll(); return roll }
function shuffled<T>(list: readonly T[], roll: () => number) { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] } return out }

/** One battle or both legs of a meeting. `a` has the left side first. */
function meet({ seed, band, full, skies }: Terms, entrants: readonly Entrant[], tie: number, round: number, a: number, b: number, back = round): Fixture[] {
  // All maps in turn, in an order of this contest's own.
  const roll = dice(seed, tie), maps = shuffled(MAPS, dice(seed, 99)), any = () => DOCTRINES[Math.floor(roll() * DOCTRINES.length)].id
  const ground: Ground = { map: maps[tie % maps.length].id, layout: Math.floor(roll() * LAYOUTS), sky: skies && roll() < .6 ? SKIES[Math.floor(roll() * SKIES.length)].id : 'none', places: true, storm: true }
  const corner = (n: number) => { const { race, doctrine } = entrants[n], own = any(); return { race, band, doctrine: doctrine === 'any' ? own : doctrine, purse: 'plain' as const } }
  const one = corner(a), two = corner(b), field = 1 + Math.floor(roll() * 999_983), id = `${tie}-`
  const first: Fixture = { id: id + 0, round, tie, leg: 0, sides: [a, b], bout: { corners: [one, two], ground, seed: field } }
  return full ? [first, { id: id + 1, round: back, tie, leg: 1, sides: [b, a], bout: { corners: [two, one], ground, seed: field } }] : [first]
}

export function makeLeague(terms: Terms): Contest {
  const order = shuffled(RACE_IDS, dice(terms.seed, 98)), entrants: Entrant[] = order.map(race => ({ race, doctrine: 'any' })), size = entrants.length, fixtures: Fixture[] = []
  // Five rounds of two meetings, one race rests in each. Whoever is one or two places ahead in the circle has the left side, so
  // everybody has it twice.
  for (let round = 0, tie = 0; round < size; round++) for (const off of [1, 2]) {
    const x = (round + off) % size, y = (round - off + size) % size, left = (y - x + size) % size <= 2 ? [x, y] : [y, x]
    fixtures.push(...meet(terms, entrants, tie++, round, left[0], left[1], round + size))
  }
  return { ...terms, v: 1, kind: 'league', entrants, fixtures: fixtures.sort((a, b) => a.round - b.round || a.tie - b.tie) }
}
/** Meetings of the cup: 0 to 3 are the quarter-finals, 4 and 5 the semi-finals, 6 is the final. */
export const FINAL = 6
export function makeCup(terms: Terms): Contest {
  const roll = dice(terms.seed, 97), races = shuffled(RACE_IDS, roll), styles = shuffled(DOCTRINES, roll).map(d => d.id)
  const main: Entrant[] = races.map((race, n) => ({ race, doctrine: styles[n] })), wild: Entrant[] = races.slice(0, 3).map((race, n) => ({ race, doctrine: styles[(n + 3) % styles.length], wild: true }))
  // Two armies of one race come from different halves and can only meet in the final.
  const upper: Entrant[] = [], lower: Entrant[] = []
  main.forEach((entrant, n) => { const other = wild[n], flip = roll() < .5; if (other) { (flip ? upper : lower).push(entrant); (flip ? lower : upper).push(other) } else (n % 2 ? upper : lower).push(entrant) })
  return advance({ ...terms, v: 1, kind: 'cup', entrants: [...shuffled(upper, roll), ...shuffled(lower, roll)], fixtures: [] })
}
export const legsOf = (contest: Contest, tie: number) => contest.fixtures.filter(f => f.tie === tie)
/** Share of the own core that was left, less that of the other one. */
export const margin = ({ winner, cores }: Score, side: 0 | 1 = winner) => cores[side] - cores[1 - side]
/** Who has won a meeting, or null while it goes on. One win each: more core left over both legs, then the quicker win. */
export function winnerOf(contest: Contest, tie: number): number | null {
  const legs = legsOf(contest, tie)
  if (!legs.length || legs.some(f => !f.score)) return null
  const worth = new Map<number, [wins: number, diff: number, time: number]>()
  for (const { sides, score } of legs) sides.forEach((who, side) => { const sum = worth.get(who) ?? [0, 0, 0], won = score!.winner === side; sum[0] += Number(won); sum[1] += margin(score!, side as 0 | 1); if (won) sum[2] -= score!.time; worth.set(who, sum) })
  return [...worth].sort(([, a], [, b]) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0][0]
}
/** Both entrants of a meeting of the cup, null where that is still open. */
export function pairOf(contest: Contest, tie: number): [number | null, number | null] {
  return tie < 4 ? [tie * 2, tie * 2 + 1] : tie < FINAL ? [winnerOf(contest, tie * 2 - 8), winnerOf(contest, tie * 2 - 7)] : [winnerOf(contest, 4), winnerOf(contest, 5)]
}
/** Draws up every meeting of the cup whose two sides are known by now. */
function advance(contest: Contest): Contest {
  if (contest.kind === 'league') return contest
  const fixtures = [...contest.fixtures]
  for (let tie = 0; tie <= FINAL; tie++) {
    const [a, b] = pairOf(contest, tie)
    if (a === null || b === null || fixtures.some(f => f.tie === tie)) continue
    const turn = (tie + contest.seed) % 2 === 1
    fixtures.push(...meet(contest, contest.entrants, tie, tie < 4 ? 0 : tie < FINAL ? 1 : 2, turn ? b : a, turn ? a : b))
  }
  return { ...contest, fixtures }
}
export const nextOf = (contest: Contest) => contest.fixtures.find(f => !f.score) ?? null
/** Enters a result. One that is there already stays. */
export function settle(contest: Contest, id: string, score: Score): Contest {
  if (!contest.fixtures.some(f => f.id === id && !f.score)) return contest
  return advance({ ...contest, fixtures: contest.fixtures.map(f => f.id === id ? { ...f, score } : f) })
}
export const totalOf = ({ kind, full }: Contest) => (kind === 'league' ? 10 : 7) * (full ? 2 : 1)
export const playedOf = ({ fixtures }: Contest) => fixtures.filter(f => f.score).length
export const doneOf = (contest: Contest) => playedOf(contest) === totalOf(contest)

export interface Row { entrant: number; played: number; won: number; points: number; /** Sum of the margins, 1 is a whole core. */ diff: number; /** Seconds of all wins. */ time: number; form: string }
/** The table: points, then the difference of the cores, then the quicker wins. */
export function tableOf(contest: Contest): Row[] {
  const rows: Row[] = contest.entrants.map((_, entrant) => ({ entrant, played: 0, won: 0, points: 0, diff: 0, time: 0, form: '' }))
  for (const { sides, score } of contest.fixtures) if (score) sides.forEach((who, side) => {
    const row = rows[who], won = score.winner === side
    row.played++; row.diff += margin(score, side as 0 | 1); row.form += won ? 'W' : 'L'
    if (won) { row.won++; row.points += WIN; row.time += score.time }
  })
  // Rounded, so that adding up in another order never decides anything.
  for (const row of rows) row.diff = Math.round(row.diff * 1000) / 1000
  return rows.sort((a, b) => b.points - a.points || b.diff - a.diff || a.time / (a.won || 1) - b.time / (b.won || 1) || a.entrant - b.entrant)
}
/** Who has won it all, or null before the end. */
export const championOf = (contest: Contest): number | null => !doneOf(contest) ? null : contest.kind === 'league' ? tableOf(contest)[0].entrant : winnerOf(contest, FINAL)
/** Whether something out of the storage can be gone on with. */
export function sound(raw: unknown): raw is Contest {
  const o = raw as Contest | null
  try { return !!o && o.v === 1 && (o.kind === 'league' || o.kind === 'cup') && o.entrants.length === (o.kind === 'league' ? 5 : 8) && o.entrants.every(e => RACE_IDS.includes(e.race)) && o.fixtures.length > 0 && o.fixtures.every(f => MAPS.some(m => m.id === f.bout.ground.map) && f.sides.every(n => !!o.entrants[n]) && f.bout.corners.length === 2 && (!f.score || f.score.cores.length === 2)) } catch { return false }
}
