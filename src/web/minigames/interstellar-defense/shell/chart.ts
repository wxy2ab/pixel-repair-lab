// Where everything lies on the star map: the gate in the middle, five routes that lead to it, the errands and trials beside them, the
// training ground below, and the last five watches on the gate itself.
import { FINALE, firstOf, taskOf, TASKS } from '../tasks'
import { CAMPAIGN, LESSONS, TALES } from '../levels'
import type { RaceId } from '../types'

export const WIDE = 1360, TALL = 1000, CX = 690, CY = 462
export interface Star { n: number; x: number; y: number; /** The one it hangs on, for the thread between them. */ from?: number }
/** Whose route begins in which direction, in degrees, clockwise from the top. */
export const AZIMUTH = new Map(TALES.map((tale, k) => [tale.race, k * 72]))
const turn = (degrees: number) => (degrees - 90) * Math.PI / 180
/** A spot so far from the gate, in a direction. The map is wider than it is high. */
export const spot = (degrees: number, far: number): [x: number, y: number] => [CX + Math.cos(turn(degrees)) * far * 1.27, CY + Math.sin(turn(degrees)) * far * .97]
/** The routes come in on a bend, and their battles lie equally far apart. */
const OUT = 462, IN = 146, BEND = 47, FINE = 200
const RAILS = new Map(TALES.map(({ race }) => {
  const all = Array.from({ length: FINE + 1 }, (_, n) => { const k = n / FINE; return spot(AZIMUTH.get(race)! + BEND * (1 - k) ** 1.25, OUT + (IN - OUT) * k) }), way = [0]
  for (let n = 1; n <= FINE; n++) way.push(way[n - 1] + Math.hypot(all[n][0] - all[n - 1][0], all[n][1] - all[n - 1][1]))
  return [race, { all, way }] as const
}))
/** `at` counts battles from 0; beyond both ends the line simply goes on. */
const along = (race: RaceId, at: number): [x: number, y: number] => {
  const { all, way } = RAILS.get(race)!, far = way[FINE] * at / (CAMPAIGN - 1), n = Math.max(1, Math.min(FINE, way.findIndex(d => d >= far) < 0 ? FINE : way.findIndex(d => d >= far))), k = (far - way[n - 1]) / (way[n] - way[n - 1])
  return [all[n - 1][0] + (all[n][0] - all[n - 1][0]) * k, all[n - 1][1] + (all[n][1] - all[n - 1][1]) * k]
}
/** Beside the route, on its left or right as seen on the way in. */
function beside(race: RaceId, at: number, off: number): [x: number, y: number] {
  const [x, y] = along(race, at), [ax, ay] = along(race, at - .5), [bx, by] = along(race, at + .5), d = Math.hypot(bx - ax, by - ay)
  return [x - (by - ay) / d * off, y + (bx - ax) / d * off]
}
function make(): Map<number, Star> {
  const all = new Map<number, Star>(), put = (n: number, [x, y]: readonly [number, number], from?: number) => all.set(n, { n, x: Math.round(x), y: Math.round(y), from })
  for (let n = 1; n <= LESSONS; n++) put(n, [CX - 548 + (n - 1) * 78, CY + 318 + (n - 1) * 34], n > 1 ? n - 1 : undefined)
  for (const { race } of TALES) for (let k = 0; k < CAMPAIGN; k++) put(firstOf(race) + k, along(race, k), k ? firstOf(race) + k - 1 : undefined)
  for (const n of TASKS) {
    const task = taskOf(n)
    if (task.kind === 'side' || task.kind === 'trial') { const from = firstOf(task.race) + task.index - 1; put(n, beside(task.race, task.index - 1, task.kind === 'side' ? 66 : -66), from) }
    if (task.kind === 'finale') put(n, [CX + Math.cos(turn((n - FINALE) * 72 + 36)) * 47, CY + Math.sin(turn((n - FINALE) * 72 + 36)) * 47], n > FINALE ? n - 1 : undefined)
  }
  return all
}
export const CHART: ReadonlyMap<number, Star> = make()
/** The bent line of a whole route, from the outermost battle to the lamp on the gate. */
export function routeOf(race: RaceId): string {
  const points = Array.from({ length: 41 }, (_, k) => along(race, k / 40 * (CAMPAIGN - 1))), lamp = lampAt(race)
  return points.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + `L${lamp[0].toFixed(1)} ${lamp[1].toFixed(1)}`
}
export const lampAt = (race: RaceId): [x: number, y: number] => { const a = turn(AZIMUTH.get(race)!); return [CX + Math.cos(a) * 96, CY + Math.sin(a) * 96] }
/** Where the name of a chapter stands: beside, above or below its first battle, clear of it however large the two lines are drawn. */
export function nameAt(race: RaceId, big: number, small: number, r: number): { x: number; y: number; anchor: 'start' | 'middle' } {
  const { x, y } = CHART.get(firstOf(race))!
  return race === 'human' ? { x: x + r + 14, y: y + big * .1, anchor: 'start' } : race === 'swarm' || race === 'radiant' ? { x, y: y + r + 16 + big, anchor: 'middle' } : { x, y: y - r - 13 - small * 1.35, anchor: 'middle' }
}
export interface Label { x: number; y: number; anchor: 'start' | 'middle' | 'end' }
type Box = readonly [left: number, top: number, right: number, bottom: number]
/** About how wide a line of text gets: a Chinese character takes the whole size, a letter a little more than half of it. */
const long = (text: string, size: number) => [...text].reduce((sum, c) => sum + (c > '\u2e7f' ? 1 : c === ' ' ? .3 : .58), 0) * size
/** How far a box is from a point. */
const away = ([left, top, right, bottom]: Box, x: number, y: number) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
/**
 * A place for each name: above its battle, below or beside it, wherever nothing else stands and no other battle is as close to it. Those in `sure` come first and always get one, whatever it covers;
 * a name that finds none is left out until the map is closer. `size` is that of the letters and `grow` that of the battles, `titles` are the names of the chapters
 * and `frame` is the part of the map in sight, if names are to stay inside it.
 */
export function namesAt(all: readonly number[], sure: readonly number[], text: (n: number) => string, size: number, grow: number, titles: readonly { x: number; y: number; anchor: 'start' | 'middle'; lines: readonly [string, number][] }[], frame?: Box): Map<number, Label> {
  const radius = 17 * grow, out = new Map<number, Label>(), ring = 118
  const taken: { of: number; box: Box }[] = TASKS.map(n => { const { x, y } = CHART.get(n)!, r = radius - 1; return { of: n, box: [x - r, y - r, x + r, y + r + 6] } })
  for (const { x, y, anchor, lines } of titles) { let at = y; for (const [k, [line, big]] of lines.entries()) { if (k) at += big * 1.35; const w = long(line, big), left = anchor === 'start' ? x : x - w / 2; taken.push({ of: 0, box: [left - 4, at - big, left + w + 4, at + big * .25] }) } }
  for (const n of [...new Set([...sure, ...all])]) {
    const { x, y } = CHART.get(n)!, r = radius, w = long(text(n), size), h = size * 1.1, up = y - r - 5, down = y + r + 11 + size * .86, mid = y + size * .36, slant = r * .78
    const ways: [Label, Box][] = ([[x, up, 'middle'], [x, down, 'middle'], [x + r + 7, mid, 'start'], [x - r - 7, mid, 'end'], [x + slant, y - slant - 3, 'start'], [x - slant, y - slant - 3, 'end'], [x + slant, y + slant + size * .8, 'start'], [x - slant, y + slant + size * .8, 'end']] as const)
      .map(([tx, ty, anchor]) => { const left = anchor === 'start' ? tx : anchor === 'end' ? tx - w : tx - w / 2; return [{ x: tx - x, y: ty - y, anchor }, [left - 2, ty - h * .82, left + w + 2, ty + h * .2]] })
    // Whether one might take it for the name of the battle next door: that one is just as close to its edge or, unless it stands right beside its own, closer to its middle.
    const doubt = (box: Box, beside: boolean) => {
      const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, edge = away(box, x, y) + 8, middle = beside ? 0 : Math.hypot(mx - x, my - y) * .82
      return TASKS.reduce((sum, m) => { const other = CHART.get(m)!; return m === n ? sum : sum + Math.max(0, edge - away(box, other.x, other.y), middle - Math.hypot(mx - other.x, my - other.y)) }, 0) * 8
    }
    const cost = (box: Box, beside: boolean) => doubt(box, beside) + taken.reduce((sum, o) => sum + (o.of === n ? 0 : shared(box, o.box)), 0) + (taskOf(n).kind === 'finale' ? 0 : shared(box, [CX - ring, CY - ring, CX + ring, CY + ring])) + (frame ? (box[2] - box[0]) * (box[3] - box[1]) - shared(box, frame) : 0)
    const scored = ways.map(([label, box], k) => ({ label, box, cost: cost(box, k === 2 || k === 3) })), best = scored.find(o => o.cost < 6) ?? (sure.includes(n) ? scored.reduce((a, b) => b.cost < a.cost ? b : a) : null)
    if (best) { out.set(n, best.label); taken.push({ of: -n, box: best.box }) }
  }
  return out
}
/** The thread from the training ground to the gate. */
export const threadUp = (): string => { const { x, y } = CHART.get(LESSONS)!; return `M${x + 16} ${y - 20}L${CX - 46} ${CY + 112}` }
/** Stars in the background, always the same ones. */
export const DUST: readonly (readonly [x: number, y: number, r: number, light: number])[] = (() => { let seed = 7; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647; return Array.from({ length: 260 }, () => [next() * (WIDE + 600) - 300, next() * (TALL + 500) - 250, .6 + next() ** 3 * 2.2, .25 + next() * .65] as const) })()
