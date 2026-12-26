// The chart as plain numbers: where every battle lies, how the ways between them run, and how the camera looks at it all.
// x goes to the right, z towards whoever looks, y up. Nothing in here draws.
import { getLevel, LEVEL_COUNT } from '../../../src/web/minigames/star-claw/levels'
import { noiseField } from '../../../src/web/minigames/star-claw/dice'
import type { Theme } from '../../../src/web/minigames/star-claw/terrain'
import { MAPS } from '../../../src/web/minigames/star-claw/maps'
import type { SkyId } from '../../../src/web/minigames/star-claw/types'
import { CHAPTERS, type ChapterId } from './stories'

export type At = readonly [x: number, z: number]
/** Middle of each region, how far it reaches, and its battles as seen from there. */
interface Region { at: At; reach: At; stops: readonly At[] }
export const REGIONS: Record<ChapterId, Region> = {
  // A small yard with a fence of masts around it.
  training: { at: [-1, 1], reach: [13, 8], stops: [[-9.5, 2.6], [-4.4, -2.4], [-.6, 4.4], [4.4, -1], [10, 3.2]] },
  // A long voyage west with a detour or two, to the gate.
  human: { at: [-47, 27], reach: [29, 17], stops: [[25, 9.5], [17, 14], [9, 9], [13.5, .6], [21, -5.6], [12, -10.6], [2.6, -6.4], [-4.6, 1.6], [-13.4, 8.8], [-22, -4.4]] },
  // Roots that feel their way from a dying star to a young one.
  swarm: { at: [-60, -31], reach: [29, 17], stops: [[25, 9], [16.6, 13], [8.6, 7.4], [15.4, -.6], [23.6, -6.6], [13.6, -11.6], [3.6, -8], [-1.6, 1.4], [-8.4, 10], [-20, -1.6]] },
  // A constellation: lamp to lamp in straight lines.
  radiant: { at: [7, -45], reach: [29, 17], stops: [[-25, 9.6], [-18, 1], [-24, -8.4], [-12.6, -11], [-6, -2.4], [-10.6, 9], [1.6, 12.6], [8.4, 4.4], [5, -8.4], [20, -3]] },
  // Conductor tracks between old machines.
  dark: { at: [68, -19], reach: [29, 17], stops: [[-26, -7], [-17, -10.4], [-15.6, .4], [-23.6, 9.6], [-11.4, 12.4], [-4.6, 4], [-5, -8.6], [5.6, -12], [10, -1.4], [21, 8]] },
  // Out of the crater in ever wider turns.
  meteor: { at: [43, 32], reach: [29, 17], stops: [[-5, 1.6], [2.4, -3.6], [7.6, 3.6], [.6, 10.6], [-10.6, 9.6], [-16.6, .4], [-10.4, -8.8], [1, -12.4], [12.6, -9.2], [21.6, 2.4]] },
}
export interface Stop {
  n: number; chapter: ChapterId
  x: number; y: number; z: number
  /** Radius of its world. */
  r: number
  theme: Theme; sky?: SkyId
  /** The battle a chapter ends with. */
  last: boolean
}
const themes = new Map(MAPS.map(({ id, theme }) => [id, theme]))
export const STOPS: readonly Stop[] = CHAPTERS.flatMap(({ id, from, to }) => REGIONS[id].stops.map(([dx, dz], k): Stop => {
  const n = from + k, { config } = getLevel(n), last = n === to && id !== 'training', { at } = REGIONS[id]
  // Never quite the same size, and never quite on one level.
  const odd = Math.sin(n * 12.9898) * 43758.5453, share = odd - Math.floor(odd)
  return { n, chapter: id, x: at[0] + dx, z: at[1] + dz, y: last ? 0 : (share - .5) * 1.8, r: last ? 3.1 : id === 'training' ? 1.05 : 1.45 + share * .5, theme: themes.get(config.map)!, sky: config.sky, last }
}))
export const stopOf = (n: number) => STOPS[Math.max(1, Math.min(LEVEL_COUNT, Math.round(n))) - 1]

export type Dot = [x: number, y: number, z: number]
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** A smooth line through all points, in steps of about a third of a unit. */
function smooth(points: readonly Dot[]): Dot[][] {
  return points.slice(1).map((b, k) => {
    const a = points[k], before = points[k - 1] ?? a, after = points[k + 2] ?? b, steps = Math.max(6, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) * 3))
    return Array.from({ length: steps + 1 }, (_, i) => { const u = i / steps, v = (d: 0 | 1 | 2) => .5 * (2 * a[d] + (b[d] - before[d]) * u + (2 * before[d] - 5 * a[d] + 4 * b[d] - after[d]) * u * u + (3 * a[d] - before[d] - 3 * b[d] + after[d]) * u ** 3); return [v(0), v(1), v(2)] as Dot })
  })
}
const straight = (a: Dot, b: Dot): Dot[] => { const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) * 3)); return Array.from({ length: steps + 1 }, (_, i) => { const k = i / steps; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)] }) }
/** Along the axes and at 45 degrees only, as a track on a board. */
function track(a: Dot, b: Dot, k: number): Dot[] {
  const dx = b[0] - a[0], dz = b[2] - a[2], slant = Math.min(Math.abs(dx), Math.abs(dz)) * .92, sx = Math.sign(dx), sz = Math.sign(dz), wide = Math.abs(dx) > Math.abs(dz), rest = (wide ? Math.abs(dx) : Math.abs(dz)) - slant, lead = rest * (k % 2 ? .3 : .6)
  const y = (share: number) => lerp(a[1], b[1], share), p: Dot = wide ? [a[0] + sx * lead, y(.3), a[2]] : [a[0], y(.3), a[2] + sz * lead], q: Dot = [p[0] + sx * slant, y(.7), p[2] + sz * slant], r: Dot = wide ? [b[0], y(.9), q[2]] : [q[0], y(.9), b[2]]
  return [a, p, q, r, b].flatMap((dot, i, all) => i ? straight(all[i - 1], dot).slice(1) : [dot])
}
/** The ways of a chapter, one from each battle to the next. */
export function waysOf(id: ChapterId): Dot[][] {
  const dots = STOPS.filter(s => s.chapter === id).map(({ x, y, z }): Dot => [x, y, z])
  if (id === 'radiant') return dots.slice(1).map((b, k) => straight(dots[k], b))
  if (id === 'dark') return dots.slice(1).map((b, k) => track(dots[k], b, k))
  const lines = smooth(dots)
  if (id !== 'swarm') return lines
  const sway = noiseField(41), lift = noiseField(42)
  return lines.map(line => line.map(([x, y, z], i): Dot => { const calm = Math.sin(i / (line.length - 1) * Math.PI); return [x + (sway(x * .35, z * .35) - .5) * 4.4 * calm, y + (lift(x * .4, z * .4) - .6) * 2.2 * calm, z + (lift(x * .35 + 9, z * .35) - .5) * 4.4 * calm] }))
}
/** From the yard to where each campaign sets out. */
export const LINKS: readonly { to: ChapterId; line: Dot[] }[] = CHAPTERS.slice(1).map(({ id, from }) => {
  const { at } = REGIONS.training, first = stopOf(from), turn = Math.atan2(first.z - at[1], first.x - at[0]), start: Dot = [at[0] + Math.cos(turn) * 15, -1, at[1] + Math.sin(turn) * 11], end: Dot = [first.x, first.y, first.z]
  const bow = id === 'human' || id === 'dark' ? .16 : -.16, mid: Dot = [(start[0] + end[0]) / 2 - (end[2] - start[2]) * bow, -1.4, (start[2] + end[2]) / 2 + (end[0] - start[0]) * bow]
  return { to: id, line: smooth([start, mid, end]).flatMap((part, k) => k ? part.slice(1) : part) }
})

// ---- the camera --------------------------------------------------------------------------------
/** What the camera looks at, and from how far away. */
export interface Look { x: number; z: number; d: number }
/** Parts of the screen that lie under something else, in pixels. */
export interface Frame { width: number; height: number; left: number; right: number; top: number; bottom: number }
export const FOV = 30, NEAREST = 22, FARTHEST = 800
const TAN = Math.tan(FOV * Math.PI / 360)
/** From above when it is far away, more from the side when it is close. */
export const pitch = (d: number) => lerp(.8, 1.12, Math.max(0, Math.min(1, (d - 40) / 130)))
/** Pixels one unit covers in the middle of the picture. */
export const scaleOf = (d: number, height: number) => height / 2 / (d * TAN)
export const freeOf = ({ width, height, left, right, top, bottom }: Frame) => [Math.max(120, width - left - right), Math.max(120, height - top - bottom)] as const
/** Far enough away to see that much of the chart in the free part of the screen. */
export function fit(at: At, reach: At, frame: Frame): Look {
  const [wide, high] = freeOf(frame), d = Math.max(frame.height / 2 / TAN / (wide / (reach[0] * 2)), frame.height / 2 / TAN / (high / (reach[1] * 2 * Math.sin(1) + 5)))
  return { x: at[0], z: at[1], d: Math.max(NEAREST, Math.min(FARTHEST, d)) }
}
/** The whole chart. */
export const EVERYTHING = (() => { const all = Object.values(REGIONS), x0 = Math.min(...all.map(o => o.at[0] - o.reach[0])), x1 = Math.max(...all.map(o => o.at[0] + o.reach[0])), z0 = Math.min(...all.map(o => o.at[1] - o.reach[1])), z1 = Math.max(...all.map(o => o.at[1] + o.reach[1])); return { at: [(x0 + x1) / 2, (z0 + z1) / 2] as At, reach: [(x1 - x0) / 2, (z1 - z0) / 2] as At } })()
/** Never so far out that there is nothing to see. */
export function hold(look: Look, frame: Frame): Look {
  const { at, reach } = EVERYTHING, far = Math.max(fit(at, reach, frame).d * 1.04, NEAREST * 2), d = Math.max(NEAREST, Math.min(far, FARTHEST, look.d)), [wide, high] = freeOf(frame), k = scaleOf(d, frame.height)
  const spare = (room: number, half: number) => Math.max(0, half + 6 - Math.min(half + 6, room / 2 / k * .7)), sx = spare(wide, reach[0]), sz = spare(high / Math.sin(pitch(d)), reach[1])
  return { d, x: Math.max(at[0] - sx, Math.min(at[0] + sx, look.x)), z: Math.max(at[1] - sz, Math.min(at[1] + sz, look.z)) }
}
/** How far away the camera sits to look at one battle: its neighbours stay in the picture. */
export const closeUp = (n: number, frame: Frame): Look => { const s = stopOf(n), [wide] = freeOf(frame), tight = wide < 520; return { x: s.x, z: s.z, d: fit([s.x, s.z], tight ? [15, 9] : [25, 13], frame).d } }
/** The region somebody looks at. */
export const regionAt = (x: number, z: number): ChapterId => (Object.entries(REGIONS) as [ChapterId, Region][]).reduce((best, o) => { const far = ([, { at, reach }]: [ChapterId, Region]) => Math.hypot((at[0] - x) / reach[0], (at[1] - z) / reach[1]); return far(o) < far(best) ? o : best })[0]
