// The seven places. Whatever a scene talks about it brings along itself, the places are what is around it: floors, walls, the sky. Things
// that stand about without being talked about give way to people and to the eye. There is something to be seen wherever the eye may
// turn: rooms are closed on all sides, and the land goes on up to the horizon.
import { chance, EMBER, FLESH, GEM, LAMP, METAL, paint, PLAIN, ROCK, type Vec } from '../art/forge'
import type { Place, Scene, SceneId } from '../story/types'
import { clamp, hash, mix, smooth, TAU } from './body'
import { egg, HULL, propOf, ship, wideAt } from './props'
import { BOARDS, DECK, EARTH, FLAG, LEAF, PAGE, RUG, SCREEN, SHEEN, SHELL, SKIN, WALL, WOOD, WOOD_OVER, WOOD_UP, WOVEN } from './shade'
import { finished, Tailor, type Shape } from './tailor'
import type { Climate, Hour, Tint } from './view'

const { cos, sin, abs, max, min, PI, hypot, floor, atan2 } = Math
/** A lamp that belongs to the place, in the space of the picture. */
export interface Lamp { at: Vec; color: number; reach: number; power: number; halo?: number; flame?: number; push?: number; /** It burns only as long as the gate outside does, or is seen only as far as the door is open. */ by?: 'gate' | 'door' }
export interface Round { x: number; y: number; r: number }
export interface Site {
  /** How it looks, from the darkest hour on. Only where the sun rises there are several. */
  hours: readonly Hour[]
  /** What the eye must stay within, and how high it may go. Under the open sky there is nothing. */
  room: { left: number; right: number; back: number; front: number; top: number } | null
  /** How high the ground is at a spot of the scene. */
  ground(x: number, y: number): number
  /** Walls one can hang something on: a line at `x` or at `y`, and which way it looks. */
  walls: readonly { x?: number; y?: number; turn: number }[]
  lamps: readonly Lamp[]
  /** The gate, far away, for whoever looks out of a window. */
  gate: { at: readonly [x: number, y: number]; high: number; turn: number; size: number; lit: boolean } | null
  beams: readonly { at: Vec; wide: number; tall: number; color: number; power: number }[]
  sets: readonly { name: string; shape: Shape; look: { turf?: number; tone?: number; middle?: readonly [number, number]; snow?: readonly [from: number, till: number]; shadows?: boolean; rim?: number; air?: Tint } }[]
  panes: readonly (readonly Vec[])[]
  /** Spots that are in the way of whoever walks about. */
  solid: readonly Round[]
  /** How brightly the lamps of the place burn in the darkest picture: 1 is as bright as in the brightest one. */
  least: number
  /** How large a clock is that hangs on no wall, and how high its middle is. */
  clock?: { size: number; high: number }
  /** A cloth lies on the tables: what stands on them stands this much higher. */
  lift?: number
}
/** What a scene brings along, and what it needs room for. */
export interface Needs {
  id: SceneId
  all(id: string): readonly { x: number; y: number; turn: number; size: number }[]
  /** Nobody stands or goes there, and it does not come between the eye and what it looks at. */
  free(x: number, y: number, r: number): boolean
}
const WIDE: Readonly<Record<string, number>> = { laoshan: 3.4, ship: 5, shuttle: 2.8, gate: 2, table: 1.1, desk: .95, muhou: 1.2, console: .8, eggs: .7, lampstand: .8 }
export function needsOf({ id, actors, shots }: Pick<Scene, 'id' | 'actors' | 'shots'>): Needs {
  const taken: Round[] = actors.map(({ figure, at: [x, y], size = 1 }) => ({ x, y, r: (WIDE[figure] ?? .45) * size })), lines: (readonly [number, number, number, number])[] = []
  for (const { acts, at, far, from } of shots) { for (const { to } of acts ?? []) if (to) taken.push({ x: to[0], y: to[1], r: .45 }); const a = from * PI / 180; lines.push([at[0], at[1], at[0] + cos(a) * far, at[1] + sin(a) * far]) }
  return {
    id, all: figure => actors.filter(a => a.figure === figure).map(({ at, turn = 270, size = 1 }) => ({ x: at[0], y: at[1], turn, size })),
    free: (x, y, r) => taken.every(p => hypot(p.x - x, p.y - y) > p.r + r + .1) && lines.every(([ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); return hypot(ax + dx * t - x, ay + dy * t - y) > r + .25 }),
  }
}

// ---- small helpers --------------------------------------------------------------------------------------
const oak = paint(0x86684a, WOOD, .35), post = paint(0x6f543c, WOOD_UP, .35), across = paint(0x7a5f45, WOOD_OVER, .35), pale = paint(0xa58a66, WOOD, .3), brass = paint(0xc19c5c, METAL, .66), iron = paint(0x59626f, METAL, .5), black = paint(0x2a2f39, METAL, .42), steel = paint(0x8d98a8, METAL, .6), ivory = paint(0xd9ccb2, SHEEN, .62), gold = paint(0xb9924e, METAL, .74), glowing = paint(0xffbe66, LAMP, .8), cable = paint(0x20242c, PLAIN, .35), linen = paint(0xcfc6b2, WOVEN, .1), slate = paint(0x4c4a50, ROCK, .2), pitch = paint(0x14181f, PLAIN, .05)
const FIRE = 0xffb260
const cell2 = (i: number, j: number, s: number) => hash(i * 57.31 + j * 131.7 + s * 17.9)
/** Soft noise over the ground, from 0 to 1. */
const noise = (x: number, z: number, s = 0) => { const i = floor(x), j = floor(z), u = smooth(x - i), v = smooth(z - j); return mix(mix(cell2(i, j, s), cell2(i + 1, j, s), u), mix(cell2(i, j + 1, s), cell2(i + 1, j + 1, s), u), v) }
const rough = (x: number, z: number, s = 0) => noise(x, z, s) * .56 + noise(x * 2.1 + 5, z * 2.1, s + 1) * .29 + noise(x * 4.3, z * 4.3 + 9, s + 2) * .15
const range = (from: number, till: number, step: number) => { const n = max(1, Math.round((till - from) / step)); return Array.from({ length: n + 1 }, (_, k) => from + (till - from) * k / n) }
const tinted = (c: number, by: number) => (min(255, (c >> 16 & 255) * by) << 16) | (min(255, (c >> 8 & 255) * by) << 8) | min(255, (c & 255) * by)
const mixed = (a: number, b: number, t: number) => { const u = clamp(t), part = (s: number) => Math.round(mix(a >> s & 255, b >> s & 255, u)); return part(16) << 16 | part(8) << 8 | part(0) }
/** An opening in a wall: from here to there along it, and from this height to that one. */
type Hole = readonly [from: number, to: number, low: number, high: number]
/** Fills a wall with pieces of about this width and leaves the openings free. */
function panels(long: number, low: number, high: number, wide: number, holes: readonly Hole[], put: (x: number, y: number, w: number, h: number, k: number) => void) {
  const cuts = [0, long, ...holes.flatMap(h => [h[0], h[1]])].sort((a, b) => a - b)
  let k = 0
  for (let q = 1; q < cuts.length; q++) {
    const a = cuts[q - 1], b = cuts[q], many = max(1, Math.round((b - a) / wide)), w = (b - a) / many
    if (b - a < .02) continue
    const hole = holes.find(h => (a + b) / 2 > h[0] && (a + b) / 2 < h[1])
    for (let j = 0; j < many; j++, k++) for (const [y0, y1] of hole ? [[low, min(high, hole[2])], [max(low, hole[3]), high]] as const : [[low, high]] as const) if (y1 - y0 > .02) put(a + w * (j + .5), (y0 + y1) / 2, w, y1 - y0, k)
  }
}
/** A shelf full of books, standing against a wall. */
function books(f: Tailor, wide: number, high: number, rows: number, seed: number, colors: readonly number[] = [0x7c4a3c, 0x4d5d74, 0x6f6a4a, 0x8a7350, 0x5b4a5e, 0x4f6a60]) {
  const step = high / rows, rnd = chance(seed), deep = .3
  f.block(post, [-wide / 2, high / 2, deep / 2], [.05, high + .06, deep], { edge: .15 }).block(post, [wide / 2, high / 2, deep / 2], [.05, high + .06, deep], { edge: .15 }).block(paint(0x4a3a2c, WOOD_UP, .2), [0, high / 2, .012], [wide, high, .024], { edge: .05 })
  for (let r = 0; r <= rows; r++) {
    f.block(oak, [0, r * step, deep / 2], [wide, .035, deep], { edge: .15 })
    if (r === rows) break
    for (let x = -wide / 2 + .05; x < wide / 2 - .08;) {
      const w = .035 + .045 * rnd(), h = step * (.58 + .26 * rnd()), lean = rnd() > .93 ? .16 : 0
      if (rnd() > .1) f.block(paint(tinted(colors[floor(rnd() * colors.length) % colors.length], .8 + .4 * rnd()), PLAIN, .3), [x + w / 2, r * step + .02 + h / 2, .13 + .03 * rnd()], [w * .94, h, .2], { edge: .12, lean: [lean * h, 0] }); else x += .06
      x += w
    }
  }
}
/** A lamp with a shade that hangs from the ceiling. */
function pendant(f: Tailor, [x, y, z]: Vec, top: number, size = 1, shade = 0x4f6b66) {
  const path = (points: readonly (readonly [number, number])[]) => points.map(([a, b]) => [a * size, b * size] as const)
  f.bent(cable, [[x, top, z], [x + .01, (top + y) / 2, z], [x, y + .16 * size, z]], .008, { round: 6 }).turned(brass, [x, y, z], path([[0, .1], [.035, .1], [.03, .17], [.012, .2], [0, .2]]), { round: 14 }).turned(paint(shade, PLAIN, .6), [x, y, z], path([[.24, -.03], [.246, -.02], [.17, .07], [.06, .115], [.03, .12]]), { round: 30 }).turned(paint(0xd8cdb4, PLAIN, .5), [x, y, z], path([[.03, .108], [.06, .1], [.165, .058], [.236, -.03]]), { round: 30 }).ball(glowing, [x, y + .02 * size, z], [.05 * size, .062 * size, .05 * size], { round: 14 })
}
/** Land that is flat where people walk, rises into hills and ends in mountains. `edge` is where it leaves the middle. */
function land(f: Tailor, edge: number, deep: number, seed: number, { far = 120, tall = 20, color = 0x4d4f58 }: { far?: number; tall?: number; color?: number } = {}) {
  const rings = Array.from({ length: 19 }, (_, k) => edge + (far - edge) * (k / 18) ** 1.45), ways = 200, u = .021 * 120 / far, high = (a: number, r: number) => {
    const t = smooth((r - edge) / (far - edge)), x = cos(a) * r, z = sin(a) * r, ridge = 1 - abs(rough(x * u + 9, z * u, seed) * 2 - 1), small = 1 - abs(noise(x * u * 3.1 + 3, z * u * 3.1 + 8, seed + 6) * 2 - 1)
    return deep * smooth((r - edge) / 7) * (1 - t) + ridge ** 2 * (1.12 + .5 * small ** 1.5) * tall * smooth((t - .1) / .6) * (1 - .82 * smooth((t - .86) / .14)) + (rough(x * .16, z * .16, seed + 4) - .5) * 2.4 * smooth((r - edge) / 5) * (1 - .4 * t)
  }
  f.shaped((w, _y, v) => { const a = w * TAU, r = v * 100; return [cos(a) * r, high(a, r), sin(a) * r] }, () => f.sheet(EARTH, .1, Array.from({ length: ways + 1 }, (_, k) => k / ways), rings.map(r => r / 100), () => 0, (w, v) => tinted(color, .82 + .36 * noise(cos(w * TAU) * v * 9 + 40, sin(w * TAU) * v * 9, seed + 2))))
}
/** A tuft of grass: blades that lean to all sides and sway. */
function tuft(f: Tailor, x: number, y: number, z: number, size: number, seed: number, color = 0x5d6b48) {
  for (let k = 0; k < 7; k++) { const a = hash(seed + k) * TAU, l = size * (.6 + .6 * hash(seed + k + 9)), w = .012 * size / .25, dx = cos(a), dz = sin(a), r = .05 * size * hash(seed + k + 3) * 4, px = x + dx * r, pz = z + dz * r; f.blade(LEAF, [[px - dz * w, y - .02, pz + dx * w, tinted(color, .55), 0], [px + dz * w, y - .02, pz - dx * w, tinted(color, .55), 0], [px + dx * l * .28 + dz * w * .7, y + l * .6, pz + dz * l * .28 - dx * w * .7, color, 90], [px + dx * l * .62, y + l * .9, pz + dz * l * .62, tinted(color, 1.35), 200], [px + dx * l * .28 - dz * w * .7, y + l * .6, pz + dz * l * .28 + dx * w * .7, color, 90]], [dx * .2, .95, dz * .2]) }
}
const crystals = (f: Tailor, x: number, y: number, z: number, size: number, seed: number, a = 0x9fbde6, b = 0xb8a4e0) => { f.rock(slate, [x, y, z], [.34 * size, .16 * size, .3 * size], seed + 3); for (let k = 0; k < 6; k++) { const w = hash(seed + k) * TAU, r = k ? .16 * size : 0; f.gem(paint(k % 2 ? a : b, GEM, .95), [x + cos(w) * r, y, z + sin(w) * r], (.05 + .05 * hash(seed + k + 5)) * size, (k ? .3 + .35 * hash(seed + k + 8) : .85) * size, { turn: [w, k ? .25 + .3 * hash(seed + k + 2) : .06, 0] }) } }
/** Sets down many copies of one small thing: a wall of lanterns, thousands of eggs. `tint` makes them differ a little. */
function many(f: Tailor, one: Tailor, spots: readonly { at: Vec; yaw?: number; size?: number; tint?: number }[]) {
  const n = one.p.length / 3
  for (const { at: [x, y, z], yaw = 0, size = 1, tint = 1 } of spots) {
    const first = f.p.length / 3, c = cos(yaw), s = sin(yaw)
    for (let k = 0; k < n; k++) {
      const px = one.p[k * 3], pz = one.p[k * 3 + 2], nx = one.n[k * 3], nz = one.n[k * 3 + 2]
      f.p.push(x + (c * px - s * pz) * size, y + one.p[k * 3 + 1] * size, z + (s * px + c * pz) * size); f.n.push(c * nx - s * nz, one.n[k * 3 + 1], s * nx + c * nz)
      f.c.push(min(255, one.c[k * 3] * tint), min(255, one.c[k * 3 + 1] * tint), min(255, one.c[k * 3 + 2] * tint)); f.meta.push(one.meta[k * 4], one.meta[k * 4 + 1], one.meta[k * 4 + 2], one.meta[k * 4 + 3])
    }
    for (const v of one.index) f.index.push(v + first)
  }
}
/** Something that has been cut by hand and is set down at one spot, turned and in one size. */
function put(f: Tailor, one: Tailor, at: Vec, yaw = 0, size = 1) { many(f, one, [{ at, yaw, size }]) }
const set = (name: string, f: Tailor, look: Site['sets'][number]['look'] = {}, cell = .22, ground = false): Site['sets'][number] => ({ name, shape: finished(f, null, { cell, ground }), look })
/** Puts something down if nobody needs the spot. */
const placing = (n: Needs, solid: Round[]) => (x: number, y: number, r: number, work: (x: number, z: number) => void) => { if (n.free(x, y, r)) { solid.push({ x, y, r }); work(x, -y) } }
/** A place that always looks the same, but for how bright it is. */
const always = (climate: Climate): readonly Hour[] => [{ from: 0, climate }]

// ---- 1: the gatehouse ----------------------------------------------------------------------------------------
function gatehouse(n: Needs): Site {
  const door = n.all('door')[0] ?? { x: -4.2, y: 3.6 }, W = 6.6, B = 4.46, F = 6.6, H = 3.1, D = door.y + .06, N = door.x + .98, sill = .96, head = 2.34, wins = [[-.92, 1.08], [3.32, 1.1]] as const
  const f = new Tailor(), lamps: Lamp[] = [], solid: Round[] = [], place = placing(n, solid)
  const wainscot = [0x5f7470, 0x5a6f6d, 0x647874, 0x566b69], rib = paint(0x5d4a38, WOOD_UP, .3)
  f.sheet(BOARDS, .42, range(-W, W, .45), range(-B, F, .45), () => 0, () => 0x8a7258).sheet(BOARDS, .1, range(-W, W, 1.1), range(-B, F, 1.1), () => H, () => 0x5b4a3a)
  // Walls: painted boards at the foot, a rail, bright plates above, and ribs that carry the roof.
  const wall = (at: Vec, way: number, long: number, holes: readonly Hole[], seed: number, every = 2.3) => f.at(at, [way, 0, 0], () => {
    const low = holes.filter(h => !h[2])
    panels(long, .1, 1.0, .24, holes, (x, y, w, h, k) => f.block(paint(tinted(wainscot[floor(hash(k + seed) * 4)], .94 + .12 * hash(k * 3 + seed)), WOOD_UP, .3), [x, y, .02], [w - .012, h, .05], { edge: .18 }))
    panels(long, 1.0, H, 1.12, holes, (x, y, w, h, k) => f.block(paint(tinted(0xb9beba, .95 + .08 * hash(k + seed)), WALL, .35), [x, y, -.01], [w - .018, h, .05], { edge: .2 }))
    panels(long, 0, H + .2, long, holes, (x, y, w, h) => f.block(paint(0x2b2f36, PLAIN, .2), [x, y, -.09], [w + .02, h, .1], { edge: 0 }))
    panels(long, 0, .14, long, low, (x, _y, w) => f.block(oak, [x, .07, .045], [w, .14, .07], { edge: .2 })); panels(long, 1.0, 1.08, long, holes.map(([a, b]) => [a - .05, b + .05, .5, 3] as Hole), (x, _y, w) => f.block(oak, [x, 1.03, .05], [w, .075, .09], { edge: .25 }))
    for (const x of range(0, long, every)) if (!holes.some(([a, b]) => x > a - .2 && x < b + .2)) { const q = clamp(x, .08, max(.08, long - .08)); f.block(rib, [q, H / 2, .07], [.16, H, .16], { edge: .14 }).bent(rib, [[q, H - .62, .12], [q, H - .3, .26], [q, H - .02, .56]], .06, { round: 6 }) }
  })
  // The corner behind the door is a small lobby of its own, so that the cold stays outside: the wall comes forward there.
  wall([N, 0, -B], 0, W - N, wins.map(([x, h]) => [x - h - N, x + h - N, sill, head] as Hole), 1, 2.45); wall([-W, 0, -D], 0, N + W, [[door.x - .55 + W, door.x + .55 + W, 0, 2.28]], 12, 9); wall([N, 0, -D], -PI / 2, B - D, [], 16, 9)
  wall([-W, 0, F], -PI / 2, F + D, [], 20); wall([W, 0, -B], PI / 2, F + B, [], 40); wall([W, 0, F], PI, 2 * W, [], 60)
  f.block(rib, [N, H / 2, -D + .02], [.17, H, .17], { edge: .14 })
  const inner = paint(0x77675a, WOOD_UP, .2), L = 2.5
  f.block(paint(0x6d5a47, WOOD_OVER, .25), [door.x, -.03, -D - L / 2], [1.96, .06, L], { edge: 0 }).block(paint(0x4a4038, WOOD_OVER, .1), [door.x, 2.5, -D - L / 2], [1.96, .06, L], { edge: 0 })
  for (const s of [-1, 1]) for (let k = 0; k < 10; k++) f.block(paint(tinted(0x77675a, .86 + .2 * hash(k + s)), WOOD_UP, .2), [door.x + s * .95, 1.24, -D - .12 - k * .25], [.06, 2.5, .235], { edge: .15 })
  for (const s of [-1, 1]) f.block(inner, [door.x + s * .78, 1.24, -D - L], [.42, 2.5, .1], { edge: .1 }).block(post, [door.x + s * .56, 1.1, -D - L + .06], [.1, 2.2, .14], { edge: .2 }); f.block(across, [door.x, 2.24, -D - L + .06], [1.24, .12, .16], { edge: .2 }).block(paint(0x74706e, FLAG, .2), [door.x, -.1, -D - L - .3], [1.7, .2, .7], { edge: .1 })
  f.bent(brass, [[door.x + .9, 2.1, -D - 1.5], [door.x + .8, 2.16, -D - 1.5], [door.x + .72, 2.06, -D - 1.5]], .012, { round: 6 }).ball(glowing, [door.x + .72, 1.96, -D - 1.5], [.05, .07, .05], { round: 12 }); lamps.push({ at: [door.x + .6, 1.96, -D - 1.4], color: FIRE, reach: 4.6, power: 1.3, by: 'door' })
  for (const x of range(-W, W, 2.2)) f.block(paint(0x5d4a38, WOOD_OVER, .3), [clamp(x, -W + .1, W - .1), H - .1, (F - B) / 2], [.2, .22, F + B], { edge: .12 })
  // Two windows on the yard and the gate, with curtains somebody has sewn from old uniforms.
  const frame = paint(0x9b8465, WOOD, .4), upright = paint(0x9b8465, WOOD_UP, .4), tall = head - sill, y = (sill + head) / 2
  for (const [x, h] of wins) {
    f.block(frame, [x, head + .03, -B + .03], [2 * h + .3, .13, .2], { edge: .2 }).block(frame, [x, sill - .02, -B + .1], [2 * h + .34, .06, .4], { edge: .25 }); for (const s of [-1, 1]) f.block(upright, [x + s * (h + .04), y, -B + .03], [.12, tall + .06, .2], { edge: .2 })
    for (const u of [-h / 3, h / 3]) f.block(upright, [x + u, y, -B], [.05, tall, .07], { edge: .25 }); f.block(frame, [x, y + tall * .2, -B], [2 * h, .045, .07], { edge: .25 }).rod(brass, [x - h - .2, head + .16, -B + .17], .011, .011, 2 * h + .4, { round: 7, turn: [0, -PI / 2, 0] })
    // A curtain is gathered in the middle by a band and falls open again below it.
    for (const s of [-1, 1]) f.twice(() => f.shaped((u, _v, w) => { const t = w / 1.42, pull = 1 - .5 * sin(clamp(t * 1.2) * PI) ** 2; return [x + s * (h + .17 - u * pull), head + .15 - w, -B + .17 + .03 * sin(u * 62 + t * 2) * (.6 + .4 * t)] }, () => f.sheet(WOVEN, .08, range(0, .44, .02), range(0, 1.42, .1), () => 0, () => 0x74605a)))
  }
  f.stood(propOf('flower', 'human', 2)!, [wins[0][0] - .7, sill + .012, -B + .16], 0, .95).stood(propOf('candle')!, [wins[1][0] + .8, sill + .012, -B + .14], 0, .9)
  // Pipes under the roof, and the pipe of the stove, which leaves through it.
  f.bent(paint(0x8a6a48, METAL, .5), [[N, 2.86, -B + .16], [0, 2.86, -B + .16], [W * .5, 2.86, -B + .16], [W, 2.86, -B + .16]], .042, { round: 9 }).bent(iron, [[N, 2.73, -B + .13], [0, 2.73, -B + .13], [W, 2.73, -B + .13]], .026, { round: 8 })
  for (const { x, y: sy, turn, size } of n.all('stove')) { const a = turn * PI / 180, px = x - cos(a) * .12 * size, pz = -sy + sin(a) * .12 * size; f.turned(black, [px, 2.5 * size, pz], [[.056, 0], [.056, H - 2.5 * size - .05], [.12, H - 2.5 * size - .04], [.12, H - 2.5 * size]], { round: 16 }) }
  // The books of all the nights so far, coats and a cap by the door, and a board with the names of those on duty.
  f.at([-W + .03, .06, -1.1], [-PI / 2, 0, 0], () => books(f, 2.5, 2.16, 6, 11, [0x6d5a40, 0x5a6050, 0x74563c, 0x62686a, 0x7b6a4c]))
  f.block(oak, [door.x - 1.5, 1.78, -D + .06], [1.3, .11, .04], { edge: .2 }); for (const [k, x] of [-1.98, -1.62, -1.2].entries()) { f.bent(brass, [[door.x + x, 1.8, -D + .08], [door.x + x, 1.74, -D + .15], [door.x + x, 1.79, -D + .18]], .008, { round: 6 }); if (k < 2) f.stood(propOf('coat', 'human', k + 1)!, [door.x + x, .06, -D + .07], PI / 2, k ? .94 : 1); else f.ball(paint(0x4d5d70, WOVEN, .15), [door.x + x, 1.74, -D + .17], [.12, .07, .12], { round: 18, from: .4 }).block(paint(0x2c3138, PLAIN, .5), [door.x + x, 1.735, -D + .29], [.13, .012, .09], { edge: .3 }) }
  for (const [x, z] of [[-2.0, .2], [-1.86, .2], [-1.66, .24], [-1.52, .22]] as const) f.block(paint(0x3a332e, PLAIN, .4), [door.x + x, .16, -D + z], [.1, .3, .12], { edge: .3 }).block(paint(0x3a332e, PLAIN, .4), [door.x + x, .04, -D + z + .06], [.1, .08, .24], { edge: .35 })
  const hx = (N + wins[0][0] - wins[0][1]) / 2; f.block(oak, [hx, 1.72, -B + .05], [.78, .8, .04], { edge: .2 }).block(paint(0x54605a, WOVEN, .05), [hx, 1.72, -B + .072], [.7, .72, .012], { edge: .05 }); for (let k = 0; k < 5; k++) { const x = hx - .2 + (k % 2) * .34, h = 1.94 - .22 * floor(k / 2), lean = (hash(k + 3) - .5) * .16; f.block(paint([0xd8cdb0, 0xcfd4d2, 0xd2c09a][k % 3], PAGE, .1), [x, h, -B + .084], [.2, .17, .004], { edge: .1, turn: [0, 0, lean] }).ball(brass, [x, h + .06, -B + .09], [.008, .008, .006], { round: 8 }) }
  // The corner of the stove: logs, a shelf with tins and jars, a pan and a towel on their hooks.
  if (n.free(6.2, 4.06, .2)) for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - (r % 2); k++) f.rod(paint([0x6b5240, 0x7a604a, 0x5f4a3a][(r + k) % 3], WOOD, .15), [5.86 + (r % 2) * .08 + k * .165, .085 + r * .145, -B + .08], .08, .078, .5, { round: 10, turn: [0, 0, PI / 2] })
  f.at([W, 1.52, -2.55], [PI / 2, 0, 0], () => { f.block(oak, [0, 0, .13], [1.7, .035, .24], { edge: .2 }).block(oak, [0, .4, .13], [1.7, .035, .24], { edge: .2 }); for (const x of [-.7, .7]) f.block(across, [x, .16, .06], [.03, .5, .04], { edge: .2 }); for (const [a, r, h, c] of [[-.66, .055, .13, 0x9aa89a], [-.5, .045, .16, 0xb98c68], [-.33, .06, .11, 0x7f97a2], [-.12, .05, .15, 0xa8a08e], [.1, .065, .12, 0x8a7a6a], [.34, .045, .17, 0x6f8a86], [.5, .055, .12, 0xb09a72], [.68, .05, .15, 0x8d8f9c]] as const) f.turned(paint(c, PLAIN, .6), [a, .018, .13], [[0, 0], [r, 0], [r * 1.05, h * .7], [r * .6, h * .94], [r * .7, h], [0, h]], { round: 16 }); for (const [a, r] of [[-.55, .1], [-.3, .1], [.2, .11], [.5, .09]] as const) f.rod(paint(0xcfc7b4, PLAIN, .6), [a, .42 + r, .05], r, r, .014, { round: 22, turn: [0, 0, PI / 2] }); f.rod(black, [-.5, -.16, .08], .11, .1, .03, { round: 20, turn: [0, 0, PI / 2] }).block(black, [-.5, -.36, .09], [.024, .22, .012], { edge: .2 }).block(linen, [.2, -.26, .05], [.3, .42, .02], { edge: .3 }).block(paint(0x8a5f56, WOVEN, .1), [.2, -.4, .062], [.3, .03, .004], { edge: .1 }) })
  if (n.free(W - .3, 1.05, .5)) { for (let k = 0; k < 3; k++) f.stood(propOf('locker')!, [W - .3, 0, -.55 - k * .5], PI, 1); solid.push({ x: W - .3, y: 1.05, r: .75 }) }
  place(W - .5, -1.6, .5, (x, z) => { f.stood(propOf('crate', 'human', 3)!, [x, 0, z], .1, 1).stood(propOf('crate', 'human', 5)!, [x + .04, .605, z + .02], .5, .72) }); place(-W + .5, -1.6, .5, (x, z) => { f.stood(propOf('barrel')!, [x, 0, z], 0, 1) })
  // A carpet with fringes, and a lamp above it.
  const cx = .35, cz = -.95; f.mark(1, () => f.shaped((a, b, c) => [a, b + .004 * sin(a * 5) * sin(c * 4), c], () => f.block(paint(0x7a4f44, RUG, .05), [cx, .012, cz], [4.4, .022, 2.6], { edge: .4 }))); for (const s of [-1, 1]) for (let k = 0; k < 38; k++) f.rod(linen, [cx + s * 2.2, .008, cz - 1.27 + k * .068], .006, .003, .07, { round: 4, turn: [0, -s * PI / 2, 0] })
  pendant(f, [cx, 2.36, cz + .5], H, 1.15); lamps.push({ at: [cx, 2.3, cz + .5], color: 0xffc98a, reach: 7.5, power: 1.25, halo: .45 }); // The second one hangs where the camera stands: only its light is there.
  lamps.push({ at: [-.6, 2.34, 3.6], color: 0xffc98a, reach: 6, power: .7 })
  // Once somebody has lit the first lamp again it can be seen from in here, very small, at the foot of the dark gate.
  const out = new Tailor(); yard(out, -B - .4); if (n.id !== 'open-human') lamps.push({ at: [6.0, -1.0, -B - 28], color: 0xffc27a, reach: 7, power: 2.2, halo: 1.1, flame: .14 })
  const night: Climate = { key: { at: [.6, 3.0, 4.7], to: [.1, .8, -2.1], wide: 1.9, reach: 16, color: 0xffdcae, power: 3.9 }, sky: [0x7f97c6, .42], ground: [0x8a6848, .4], haze: [0x131c36, 1], glow: [0x2c3f6c, .5], glowWay: [.2, 0, -1], air: [16, .016], rim: [0x9db9ff, .75], rimWay: [.15, .35, -1],
    heaven: { zenith: [0x070c1e, 1], cloud: [0x2b3560, .8], stars: 1, veils: .9, clouds: 0, fall: 1.9 }, motes: { many: 70, hue: [0xffd9a4, .22], size: .011, drift: [.02, .012, .01], sway: .12, box: [W * 1.8, 2.8, 8], from: [0, .1, 0] }, dark: .55, bloom: .42 }
  return {
    hours: always(night), room: { left: -W, right: W, back: D, front: -F, top: H }, ground: () => 0, walls: [{ y: B - .02, turn: 270 }, { x: -W, turn: 0 }, { x: W, turn: 180 }], solid, beams: [], least: .3,
    lamps: [...lamps, { at: [2, 9, -B - 12], color: 0x93b4f2, reach: 46, power: 60 }], gate: { at: [8.4, B + 30.5], high: -2.6, turn: 262, size: 1.02, lit: false },
    sets: [set('hut', f, { middle: [0, 0] }), set('yard', out, { turf: 0x3c4a52, tone: 0x8494b8, snow: [4, 13], shadows: false }, 2)],
    panes: wins.map(([x, h]) => [[x - h, sill, -B - .02], [x + h, sill, -B - .02], [x + h, head, -B - .02], [x - h, head, -B - .02]]),
  }
}
/** The air of the night, seen from a room that has a warm one of its own. */
const OUTSIDE: Tint = [0x2a3a68, 1]
/** What one sees from a window: the slope before the house, a low wall, and mountains. */
function yard(f: Tailor, z: number, low = 2.25) {
  const high = (_x: number, w: number) => -.35 - low * smooth((z - 2 - w) / 14)
  f.sheet(FLAG, .3, range(-60, 60, 5), range(z - 46, z, 2), high, () => 0x5a6478); land(f, 48, -1 - low, 3, { tall: 17, color: 0x3a4356 })
  for (let k = 0; k < 15; k++) if (abs(k - 8.4) > 1.6) f.block(paint(0x6a7284, FLAG, .2), [-28 + k * 4.2, high(0, z - 16) + .42, z - 16 - .4 * hash(k)], [4.1, .9, .5], { edge: .1 })
}

// ---- 2: the nest --------------------------------------------------------------------------------------------
function nest(n: Needs): Site {
  const a = 7.7, back = 7.4, front = 9.2, tall = 5.4, p = 2.5, MOUTH = { x: 7.0, y: -.85, way: .35, r: 1.3 }
  const deep = (z: number) => z < 0 ? back : front, out = (x: number, z: number) => ((abs(x) / a) ** p + (abs(z) / deep(z)) ** p) ** (1 / p)
  /** A spot on the wall: all around, and from the floor (0) to the top (1). */
  const wall = (way: number, up: number, inner = 1): Vec => { const c = cos(way), s = sin(way), r = 1 / ((abs(c) / a) ** p + (abs(s) / deep(s)) ** p) ** (1 / p), t = up * PI / 2, k = cos(t) ** .62 * inner, bump = 1 + (rough(way * 2.4 + 20, up * 4.2, 3) - .5) * .22 * (1 - .4 * up) + .035 * sin(way * 9 + up * 5); return [c * r * k * bump, max(-.4, sin(t) ** .86 * tall * inner * (1 + (rough(way * 1.7 + 4, up * 3 + 7, 8) - .5) * .2)) - .3 * (1 - up), s * r * k * bump] }
  const ground = (x: number, z: number) => { const q = out(x, z), way = hypot(x - MOUTH.x, z + MOUTH.y); return (smooth((q - .72) / .32) * 1.1 * (.6 + .8 * noise(x * .7, z * .7, 5))) * smooth((way - 1.4) / 1.1) + (rough(x * .5, z * .5, 2) - .5) * .05 * smooth((q - .1) / .5) }
  const f = new Tailor(), lamps: Lamp[] = [], solid: Round[] = [], rnd = chance(17), ax = cos(MOUTH.way), az = -sin(MOUTH.way)
  /** How far a spot is from the middle of the way out, across it. */
  const off = (x: number, y: number, z: number) => { const dx = x - MOUTH.x, dz = z + MOUTH.y, along = dx * ax + dz * az; return hypot(dx - along * ax, dz - along * az, y - 1.05) }
  f.open(corners => corners.some(([x, y, z]) => x > 3 && off(x, y, z) < MOUTH.r * 1.13), () => f.mark(1, () => f.shaped((u, _y, v) => wall(u * TAU, v) as [number, number, number], () => f.sheet(SKIN, .5, range(0, 1, 1 / 96), range(0, 1, 1 / 24), () => 0, (u, v) => mixed(0x7b5d52, 0x574650, v * .9 + .25 * noise(u * 30, v * 9, 1) - .1)))))
  f.sheet(SKIN, .32, range(-a, a, .45), range(-back, front, .5), ground, (x, z) => mixed(0x67544b, 0x856e5a, .5 + .9 * (rough(x * .45, z * .45, 6) - .5) + .3 * out(x, z)))
  const bone = paint(0x8a6d60, FLESH, .5, 0x66525a), thin = paint(0x775d58, FLESH, .5)
  // The way out bends upwards in the dark. Somebody has been polishing its edge for ten thousand years by squeezing through.
  const tube = (s: number, w: number, r: number): Vec => { const c = cos(w), v = sin(w), side = r * (1 + .07 * sin(w * 3 + s * 2)); return [MOUTH.x + ax * s + az * c * side * -1, max(-.03 + s * .1, 1.05 + s * .17 + v * side), -MOUTH.y + az * s + ax * c * side] }
  f.shaped((u, _y, v) => tube(v * 5.9 - .6, u * TAU, MOUTH.r * (1.1 - .15 * v)) as [number, number, number], () => f.sheet(SKIN, .4, range(0, 1, 1 / 30), range(0, 1, 1 / 12), () => 0, (_u, v) => mixed(0x604c48, 0x2a232e, v * 1.3)))
  // Around it the wall is swollen: it closes over the hole that was cut for it, and goes behind the wall there.
  const plain = (y: number, z: number) => { const k = cos(Math.asin(min(1, (max(0, y) / tall) ** (1 / .86)))) ** .62; return a * k * max(0, 1 - (abs(z) / (deep(z) * k)) ** p) ** (1 / p) }
  f.mark(1, () => f.shaped((u, _y, v) => { const w = -u * TAU, [x, y, z] = tube(-.6, w, MOUTH.r * 1.08), more = 2 * v * (1 + .1 * sin(w * 5 + 1)), h = y + sin(w) * more, d = z + cos(w) * more; return [mix(x, plain(h, d), smooth(v * 1.25) ** .8) + 1.3 * smooth((v - .55) / .45), h, d] }, () => f.sheet(SKIN, .5, range(0, 1, 1 / 40), range(0, 1, 1 / 12), () => 0, (u, v) => mixed(0x7b5d52, 0x574650, .12 + .25 * noise(u * 14, v * 3, 1))))); f.ball(paint(0x0b0d18, PLAIN, .05), [MOUTH.x + ax * 5.4, 2, -MOUTH.y + az * 5.4], [1.3, 1.5, 1.3], { round: 12 })
  const edge = range(-.19, .69, .0147), foot = (t: number) => smooth((abs(t - .25) - .3) / .1); f.bent(paint(0xa18470, FLESH, .6, 0x725a5c), edge.map((t): Vec => { const [x, , z] = tube(-.62, t * TAU, MOUTH.r * (1.06 + .05 * foot(t))); return [x, .94 + sin(t * TAU) * MOUTH.r * 1.06 * (1 + .07 * sin(t * TAU * 3 - 1.24)), z] }), edge.map(t => .19 + .03 * sin(t * 31) + .02 * sin(t * 57 + 1) + .07 * foot(t)), { round: 14 })
  // Ribs carry the vault, and thinner ones run along between them. Those above the way out part in front of it.
  for (let k = 0; k < 8; k++) { const z0 = mix(-back * .82, front * .86, k / 7), twist = .5 * sin(k * 2.1), aside = z0 + MOUTH.y, part = abs(aside) > 1.7 ? 0 : aside < 0 ? -1.8 : 1.0; f.bent(bone, range(0, 1, .04).map((t): Vec => { const w = t * PI, low = smooth((.4 - t) / .3), z = z0 + part * low, s = (1 - (abs(z) / deep(z)) ** p) ** (1 / p); return [cos(w) * a * s * (part ? .985 - .075 * low : .985), sin(w) ** .86 * tall * .985 - .12, z + twist * sin(w * 1.5)] }), range(0, 1, .04).map(t => .12 + .12 * abs(cos(t * PI)) ** 1.6), { round: 10 }) }
  for (const way of [.6, 1.0, 1.6, 2.2, 2.7, 3.5, 4.1, 4.6, 5.1, 5.6]) f.bent(thin, range(0, .94, .05).map(up => wall(way + .16 * sin(up * 5 + way), up, .985)), range(0, .94, .05).map(up => .1 - .06 * up), { round: 8 })
  // Four thousand eggs: they sit in the folds of the wall in patches, row upon row, each with a light of its own.
  const one = new Tailor(); one.shaped((x, y, z) => [x * (1 - .28 * smooth((y + .2) / 1.4)), y, z * (1 - .28 * smooth((y + .2) / 1.4))], () => one.ball(paint(0xd9a063, SHELL, .5), [0, 0, 0], [.78, 1, .78], { round: 9 }))
  const spots: { at: Vec; yaw: number; size: number; tint: number }[] = []
  for (let r = 0; r < 15; r++) for (let k = 0; k < 150; k++) {
    const up = .035 + r * .031 + .012 * hash(k * 3 + r), way = (k + (r % 2) / 2 + .35 * hash(k + r * 7)) / 150 * TAU, q = wall(way, up, .965), patch = rough(way * 3.1 + 3, up * 5, 21) + .1 * sin(way * 5 + 1) - r * .008
    if (patch < .5 || q[2] > 3.5 || off(...q) < MOUTH.r + 1.1 && q[0] > 3) continue
    spots.push({ at: [q[0], q[1] + .02, q[2]], yaw: hash(k) * 6, size: (.085 + .075 * hash(k + r * 13)) * smooth((patch - .47) / .08), tint: .5 + .62 * hash(k * 5 + r) })
  }
  many(f, one, spots)
  // Larger clutches on the ground along the wall, and sacs of light that hang down between the ribs.
  Array.from({ length: 15 }, (_, k) => k / 15 * TAU + .2 * (rnd() - .5)).forEach((way, k) => {
    const [x, , z] = wall(way, 0, .85), more = 3 + floor(rnd() * 3)
    if (z > 3 || !n.free(x, -z, .8) || off(x, 1, z) < 1.7 && x > 3) return
    solid.push({ x, y: -z, r: .8 })
    for (let j = 0; j < more; j++) { const w = j * 2.4 + k, r = j ? .34 + .2 * rnd() : 0, ex = x + cos(w) * r, ez = z + sin(w) * r; egg(f, [ex, ground(ex, ez) - .05, ez], j ? .14 + .1 * rnd() : .27, k * 7 + j) }
    // A root has been laid round every clutch. Its two ends lie side by side and go back into the ground.
    const lay = range(0, 1, .03); f.bent(thin, lay.map((t): Vec => { const w = (t * 1.12 + hash(k + 60)) * TAU, r = .8 - .16 * t + .035 * sin(w * 3 + k) + .02 * sin(w * 5 + k * 2), px = x + cos(w) * r, pz = z + sin(w) * r * .95; return [px, ground(px, pz) + .045 + .03 * sin(w * 2 + k * 1.7) - .13 * smooth(abs(t - .5) * 10 - 4), pz] }), lay.map(t => (.085 - .025 * t) * (1 - .75 * smooth(abs(t - .5) * 10 - 4))), { round: 9 })
    lamps.push({ at: [x * .9, .7, z * .9], color: 0xff9f55, reach: 5, power: .8, halo: .6 })
  })
  for (let k = 0; k < 9; k++) {
    const way = k * 2.4, r = .28 + .5 * hash(k + 3), x = cos(way) * a * r, z = sin(way) * deep(sin(way)) * r, top = tall * (1 - .35 * out(x, z) ** 2), long = 1.1 + 1.2 * hash(k + 9), size = .13 + .1 * hash(k + 5), y = max(2.7, top - long); if (x > 4 && off(x, 2, z) < 2.2) continue
    f.bent(thin, [[x, top + .4, z], [x + .05, (top + y) / 2, z + .04], [x, y + size * 1.3, z]], [.06, .025, .02], { round: 7 }).shaped((u, v, w) => { const t = clamp((v - y + size) / (size * 2.4)); return [x + (u - x) * (1 - .45 * t * t), v, z + (w - z) * (1 - .45 * t * t)] }, () => f.ball(paint(0xe5b271, SHELL, .5), [x, y, z], [size, size * 1.35, size], { round: 20 }))
    lamps.push({ at: [x, y, z], color: 0xffb468, reach: 5, power: .65, halo: size * 3 })
  }
  // A lantern that was given to them hangs on a root.
  for (const { x, y } of n.all('lantern')) f.bent(thin, [[x + .5, 4.6, -y - .3], [x + .1, 3.9, -y - .1], [x - .03, 3.3, -y], [x + .02, 3.0, -y], [x + .06, 2.97, -y + .02]], [.09, .06, .04, .025, .012], { round: 8 })
  // Roots in the floor, and caps that grow where it is damp.
  for (let k = 0; k < 9; k++) { const way = k * .72 + .3, from = wall(way, 0, .92), to = wall(way + .5 * (hash(k) - .5), 0, .5); f.bent(thin, range(0, 1, .06).map((t): Vec => { const x = mix(from[0], to[0], t) + .3 * sin(t * 6 + k), z = mix(from[2], to[2], t) + .3 * cos(t * 5 + k); return [x, ground(x, z) + .03 - .05 * t - .32 * smooth(1 - t * 6), z] }), range(0, 1, .06).map(t => .13 - .11 * t), { round: 8 }) }
  // What four thousand hatchings leave behind: shells, twigs that have fallen out of a nest, and small stones that nobody has carried away.
  for (let k = 0; k < 280; k++) {
    const way = hash(k * 3 + 500) * TAU, r = .1 + .7 * hash(k * 3 + 501) ** .62, x = cos(way) * a * r, z = sin(way) * deep(sin(way)) * r, y = ground(x, z), turn = hash(k + 700) * TAU, kind = k % 5, size = .6 + .8 * hash(k + 800)
    if (!n.free(x, -z, .1)) continue
    if (kind < 2) f.ball(paint([0xd2b48a, 0xc79f70, 0xdcc6a2][k % 3], PLAIN, .35), [x, y + .052 * size, z], [.05 * size, .046 * size, .043 * size], { round: 9, to: .3 + .22 * hash(k + 900), turn: [turn, .5 * (hash(k + 910) - .5), .5 * (hash(k + 920) - .5)] })
    else if (kind < 4) { const l = .09 * size, c = cos(turn), s = sin(turn); f.bent(paint([0x6a5140, 0x584038, 0x7a624a][k % 3], WOOD, .2), [[x - c * l, y + .008, z - s * l], [x + s * .015, y + .016, z - c * .015], [x + c * l, y + .008, z + s * l]], [.007 * size, .008 * size, .004 * size], { round: 6 }) }
    else f.rock(paint(tinted(0x8a7468, .8 + .35 * hash(k + 930)), ROCK, .2), [x, y + .012 * size, z], [.035 * size, .024 * size, .03 * size], k, { rough: .2 })
  }
  for (let k = 0; k < 26; k++) { const way = hash(k + 40) * TAU, [x, , z] = wall(way, 0, .66 + .2 * hash(k + 60)), h = .1 + .16 * hash(k + 80); if (!n.free(x, -z, .15)) continue; const y = ground(x, z); f.bent(paint(0xcdb7b0, FLESH, .4), [[x, y - .03, z], [x + .02, y + h * .6, z], [x + .03, y + h, z + .01]], [.022, .014, .012], { round: 7 }).ball(paint(0x9d8fc4, FLESH, .6, 0xc0b2de), [x + .03, y + h, z + .01], [.07 + h * .2, .045, .07 + h * .2], { round: 14, from: .42 }) }
  return {
    hours: always({ key: { at: [2.4, 4.3, 4.6], to: [-.2, .7, -.4], wide: 1.9, reach: 17, color: 0xffe2c2, power: 5 }, sky: [0x9c93ae, .62], ground: [0x9a7150, .46], haze: [0x261d27, 1], glow: [0, 0], glowWay: [0, 0, -1], air: [7, .028], rim: [0xc4b5d2, .9], rimWay: [-.3, .5, -1],
      motes: { many: 130, hue: [0xffc98c, .34], size: .013, drift: [.015, .05, .01], sway: .3, box: [a * 1.6, 4, 12], from: [0, .1, 0] }, dark: .5, bloom: .45 }),
    // On the right the eye stays clear of the rim of the way out.
    room: { left: -a * .86, right: 5.9, back: back * .8, front: -front * .88, top: 3.6 }, ground: (x, y) => ground(x, -y), walls: [], lamps, gate: null, least: .1, solid, beams: [], sets: [set('nest', f, { rim: .7 }, .3)], panes: [],
  }
}

// ---- 3: the store of lamps -----------------------------------------------------------------------------------
function lanternhall(n: Needs): Site {
  const W = 7.4, L = 20.4, B = 4.1, DEEP = 9.4, F = 8.8, H = 7.8, C = 3.35, HOOK = 1.6, window = n.all('window')[0] ?? { x: 5.6, y: 4 }
  const f = new Tailor(), store = new Tailor(), lamps: Lamp[] = [], solid: Round[] = [], stone = paint(0xa99c8c, SHEEN, .35), dark = paint(0x5f4a38, WOOD_UP, .3), beam = paint(0x6b5440, WOOD, .3)
  f.mark(1, () => f.sheet(SHEEN, .8, range(-L, W, .8), range(-DEEP, F, .8), () => 0, () => 0xb9ab97)); f.sheet(WOOD_OVER, .2, range(-L, W, 1.6), range(-DEEP, F, 1.6), (_x, z) => H + .9 * cos((z + 1) / 11 * PI / 2), () => 0x5a4738)
  // The room of the keeper on the right: a wall with a window on the gate, ledgers, and a cabinet with a card for every lamp.
  const hole: Hole = [window.x - .76 - C, window.x + .76 - C, 1.03, 2.07], wall = (at: Vec, way: number, long: number, holes: readonly Hole[]) => f.at(at, [way, 0, 0], () => {
    panels(long, 0, H + 1, 1.35, holes, (x, y, w, h, k) => { for (const [y0, y1] of h > 3 ? [[0, 1.0], [1.0, 2.7], [2.7, 5.2], [5.2, H + 1]] : [[y - h / 2, y + h / 2]]) f.block(paint(tinted(0xa99c8c, .93 + .12 * hash(k * 3 + y0)), SHEEN, .3), [x, (y0 + y1) / 2, 0], [w - .016, y1 - y0 - .016, .12], { edge: .12 }) })
    panels(long, 0, H + 1, long, holes, (x, y, w, h) => f.block(pitch, [x, y, -.12], [w + .02, h, .12], { edge: 0 })); f.block(gold, [long / 2, 2.72, .07], [long, .05, .04], { edge: .3 }).block(paint(0x8a7a68, SHEEN, .5), [long / 2, .11, .08], [long, .22, .08], { edge: .2 })
  })
  wall([C, 0, -B], 0, W - C, [hole]); wall([W, 0, -B], PI / 2, F + B, []); wall([C, 0, -DEEP], PI / 2, DEEP - B, []); wall([W, 0, F], PI, L + W, []); wall([-L, 0, F], -PI / 2, F + DEEP, [])
  f.turned(ivory, [C, 0, -B], [[.36, 0], [.36, .16], [.27, .24], [.24, .4], [.22, H - 1.4], [.3, H - 1.3], [.42, H - .9], [.42, H + 1]], { round: 28, crease: 1.4 }); for (const y of [.42, 2.72, H - 1.4]) f.turned(gold, [C, y, -B], [[.235, -.05], [.27, -.03], [.27, .03], [.235, .05]], { round: 26 })
  f.at([(C + window.x - .92) / 2 + .14, .02, -B + .06], [0, 0, 0], () => books(f, 1.06, 3.3, 8, 23, [0x8a6a3c, 0x7a5a34, 0x9a7a4a, 0x6b5a48, 0x7c4f3a])); f.block(gold, [window.x, 2.24, -B + .09], [1.9, .035, .05], { edge: .3 })
  f.at([W - .06, 0, -1.6], [PI / 2, 0, 0], () => { const wide = 3.4, rows = 9; f.block(dark, [0, 1.25, .2], [wide + .12, 2.5, .4], { edge: .04 }).block(oak, [0, 2.53, .22], [wide + .3, .07, .5], { edge: .25 }).block(oak, [0, .05, .23], [wide + .2, .1, .48], { edge: .2 }); for (let r = 0; r < rows; r++) for (let k = 0; k < 13; k++) { const x = (k - 6) * wide / 13, y = .24 + r * .255, pulled = hash(k * 7 + r * 3) > .95 ? .12 : 0; f.block(paint(tinted(0x86684a, .84 + .3 * hash(k + r * 13)), WOOD, .4), [x, y, .41 + pulled / 2], [wide / 13 - .02, .235, .03 + pulled], { edge: .15 }).block(paint(0xd8cdb0, PAGE, .1), [x, y + .035, .427 + pulled], [.1, .045, .004], { edge: .1 }).ball(brass, [x, y - .05, .435 + pulled], [.014, .014, .012], { round: 8 }) } })
  // The rail with the hooks people talk about, and the numbers under them. It runs on to the left into the dark.
  const rail = 2.6, first = Math.round((C - .5 + 1.4) / HOOK), hook = (k: number) => -1.4 + k * HOOK, high = 2.99
  f.block(beam, [(C - L) / 2, high + .07, -rail], [L + C, .13, .13], { edge: .15 }).block(gold, [(C - L) / 2, high + .145, -rail], [L + C, .02, .15], { edge: .2 })
  for (let k = first; hook(k) > -L + 1; k--) { const x = hook(k); f.bent(brass, [[x, high + .01, -rail], [x, high - .03, -rail], [x + .025, high - .055, -rail], [x, high - .075, -rail], [x - .02, high - .06, -rail]], .009, { round: 6 }).block(brass, [x, high + .07, -rail + .072], [.17, .09, .012], { edge: .25 }).block(paint(0x3c3024, PLAIN, .2), [x - .035, high + .07, -rail + .08], [.02, .045, .004], { edge: .1 }).block(paint(0x3c3024, PLAIN, .2), [x + .03, high + .07, -rail + .08], [.03, .045, .004], { edge: .1 })
    if (k % 2 === 0) f.block(dark, [x - HOOK / 2, high / 2 + .8, -rail - .02], [.09, high + 1.6, .09], { edge: .15 }).block(oak, [x - HOOK / 2, .05, -rail - .02], [.22, .1, .3], { edge: .2 })
    if (x < -5.4) { f.stood(propOf('lantern')!, [x, 0, -rail], k, 1); if (x > -13) lamps.push({ at: [x, 2.2, -rail], color: 0xffc77e, reach: 6, power: .9, halo: .36, flame: .055, push: .1 }) } }
  // Racks up to the roof: hundreds of small lamps on their hooks, each with its number, most of them burning low.
  const small = new Tailor(); small.turned(brass, [0, 0, 0], [[.066, -.03], [.024, .04], [0, .1]], { round: 5 }).turned(brass, [0, -.2, 0], [[.05, -.02], [.062, .01], [0, .012]], { round: 5 }).ball(paint(0xd79a55, SHELL, .8), [0, -.11, 0], [.055, .08, .055], { round: 6 }).block(brass, [0, .085, .02], [.05, .03, .006], { edge: 0 })
  const dim = new Tailor(); dim.turned(iron, [0, 0, 0], [[.066, -.03], [.024, .04], [0, .1]], { round: 5 }).turned(iron, [0, -.2, 0], [[.05, -.02], [.062, .01], [0, .012]], { round: 5 }).ball(paint(0x55504a, PLAIN, .8), [0, -.11, 0], [.055, .08, .055], { round: 6 }).block(brass, [0, .085, .02], [.05, .03, .006], { edge: 0 })
  const burning: { at: Vec; yaw: number; size: number; tint: number }[] = [], cold: { at: Vec; yaw: number; size: number }[] = []
  const rack = (x0: number, x1: number, z: number, rows: number, from: number, step: number, seed: number, wide = .37) => {
    for (const x of range(x0, x1, HOOK * 1.5)) store.block(dark, [x, (from + rows * step) / 2, z], [.08, from + rows * step + .1, .12], { edge: .12 })
    for (let r = 1; r <= rows; r++) { const y = from + r * step; store.block(beam, [(x0 + x1) / 2, y + .13, z], [x1 - x0, .05, .1], { edge: .2 }); const count = floor((x1 - x0) / wide); for (let k = 0; k < count; k++) { const h = hash(k * 3.1 + r * 17 + seed), spot = { at: [x0 + (k + .5) * wide, y, z + .02] as Vec, yaw: h * 6, size: 1.05 + .3 * hash(k + r * 5 + seed) }; if (h > .16) burning.push({ ...spot, tint: .55 + .65 * hash(k * 7 + r + seed) }); else if (h > .05) cold.push(spot) } }
  }
  rack(-L, C - .15, -DEEP + .7, 14, .35, .5, 3); rack(-L, C - .35, -6.4, 6, .3, .46, 40); rack(-L, -9.6, 1.4, 6, .3, .46, 77); rack(-L, -8.0, 5.2, 9, .3, .5, 90)
  many(store, small, burning); many(store, dim, cold)
  // Ladders on wheels lead up to the upper rows, and lamps on long chains hang down the middle like notes.
  for (const x of [-8.7, -.4]) store.at([x, 0, -DEEP + 1.5], [0, 0, 0], () => { for (const s of [-.24, .24]) store.rod(oak, [s, 0, 0], .025, .022, 6.6, { round: 7, turn: [PI / 2, .09, 0] }); for (let k = 1; k < 20; k++) store.rod(oak, [-.24, k * .32, -k * .029], .013, .013, .48, { round: 6, turn: [0, -PI / 2, 0] }) })
  for (let k = 0; k < 16; k++) { const x = -L + 2 + k * 1.75, z = -4.6 + 1.1 * sin(k * 2.2), y = 4.5 + 1.5 * hash(k * 5 + 2); store.stood(propOf('lantern')!, [x, y - 2.95, z], k, 1).rod(paint(0x8a7448, METAL, .5), [x, y, z], .006, .006, H + .8 - y, { round: 5 }); if (k > 3 && k % 2) lamps.push({ at: [x, y - .74, z], color: 0xffc77e, reach: 6.4, power: .9, halo: .34, flame: .05, push: .1 }) }
  // Whoever leaves goes through the great door at the far end.
  f.at([-L + .1, 0, -.6], [-PI / 2, 0, 0], () => { f.block(paint(0x7b5b3d, WOOD_UP, .4), [0, 2.0, .06], [2.6, 4.0, .12], { edge: .05 }).block(gold, [0, 2.0, .13], [.05, 4.0, .03], { edge: .2 }); for (const s of [-1, 1]) f.block(stone, [s * 1.5, 2.1, .1], [.44, 4.2, .3], { edge: .15 }); f.block(stone, [0, 4.3, .1], [3.6, .4, .34], { edge: .15 }) })
  const out = new Tailor(); yard(out, -B - .5, 2.4); lamps.push({ at: [window.x + 7, 7, -B - 10], color: 0x93b4f2, reach: 44, power: 50 })
  for (const s of [-1, 0, 1]) lamps.push({ at: [18.2 + s * 1.6, -1.9, -31.5 + abs(s) * .5], color: 0xffc27a, reach: 6, power: 1.4, halo: .7, by: 'gate' }); if (n.id === 'after-radiant') lamps.push({ at: [18.2, -1.9, -31.4], color: 0xffc27a, reach: 7, power: 2.0, halo: .9 })
  return {
    hours: always({ key: { at: [2.4, 5.6, 6.4], to: [-.2, 1, -1.2], wide: 1.7, reach: 21, color: 0xffe3b8, power: 4.6 }, sky: [0xb0a6d2, .46], ground: [0xb08a5a, .42], haze: [0x2c2438, 1], glow: [0x6b4a3c, .5], glowWay: [-1, 0, -.2], air: [8, .022], rim: [0xffcf98, .95], rimWay: [.1, .4, -1],
      heaven: { zenith: [0x070c1e, 1], cloud: [0x2b3560, .8], stars: 1, veils: .9, clouds: 0, fall: 1.9, low: OUTSIDE }, motes: { many: 120, hue: [0xffe0a0, .32], size: .012, drift: [.02, -.02, .012], sway: .22, box: [2 * W, 5, 14], from: [-1, .1, 0] }, dark: .42, bloom: .45 }),
    room: { left: -L, right: W, back: B, front: -F, top: H - 1.6 }, ground: () => 0, walls: [{ y: window.y + .03, turn: 270 }, { x: W, turn: 180 }], lamps, solid, beams: [], least: .34,
    gate: { at: [18.2, 32.6], high: -2.75, turn: 246, size: .74, lit: n.id === 'open-radiant' }, sets: [set('hall', f, { middle: [0, -1.4], rim: .7 }, .3), set('store', store, { rim: .5 }, .3), set('yard', out, { turf: 0x3c4a52, tone: 0x8494b8, snow: [4, 13], shadows: false, air: OUTSIDE }, 2)],
    panes: [[[window.x - .73, 1.05, -B - .02], [window.x + .73, 1.05, -B - .02], [window.x + .73, 2.05, -B - .02], [window.x - .73, 2.05, -B - .02]]],
  }
}

// ---- 4: the dock ---------------------------------------------------------------------------------------------------
function dock(n: Needs): Site {
  const R = 9, L = 13.6, B = 10.4, F = 9.4, H = 6.8, door = 5.2, wide = 8.6, ferry = n.all('shuttle')[0] ?? { x: .2, y: 6.2 }, mid = ferry.x + .3
  const f = new Tailor(), lamps: Lamp[] = [], solid: Round[] = [], place = placing(n, solid), hull = [0x59616e, 0x535b68, 0x60687a, 0x4e5663], dark = paint(0x2a303b, WALL, .4), strip = paint(0xffd6a0, LAMP, .7), cool = paint(0xb4acd8, LAMP, .7), ochre = paint(0xa8864c, PLAIN, .3)
  f.mark(1, () => f.sheet(DECK, .55, range(-L, R, .8), range(-B, F, .8), () => 0, (x, z) => mixed(0x616976, 0x4b525f, noise(x * .3, z * .3, 4)))); f.sheet(WALL, .2, range(-L, R, 2), range(-B, F, 2), () => H, () => 0x323a46)
  const wall = (at: Vec, way: number, long: number, holes: readonly Hole[], seed: number) => f.at(at, [way, 0, 0], () => {
    panels(long, 0, H, 1.7, holes, (x, y, w, h, k) => { for (const [y0, y1] of h > 3 ? [[y - h / 2, y - h / 2 + h * .32], [y - h / 2 + h * .32, y - h / 2 + h * .68], [y - h / 2 + h * .68, y + h / 2]] : [[y - h / 2, y + h / 2]]) f.block(paint(hull[floor(hash(k * 3 + y0 + seed) * 4)], WALL, .4), [x, (y0 + y1) / 2, 0], [w - .03, y1 - y0 - .03, .12], { edge: .14 }) })
    panels(long, 0, H + .3, long, holes, (x, y, w, h) => f.block(paint(0x171b23, PLAIN, .2), [x, y, -.12], [w + .02, h, .12], { edge: 0 }))
    for (const x of range(0, long, 3.4)) if (!holes.some(([p, q]) => x > p - .3 && x < q + .3)) f.block(dark, [clamp(x, .2, long - .2), H / 2, .16], [.36, H, .34], { edge: .14, taper: [1, 1.7] }).block(strip, [clamp(x, .2, long - .2), 2.2, .36], [.05, .7, .02], { edge: .3 })
    panels(long, 0, .3, long, holes, (x, _y, w) => f.block(dark, [x, .15, .1], [w, .3, .2], { edge: .2 }))
  })
  wall([-L, 0, -B], 0, L + R, [[mid - wide / 2 + L, mid + wide / 2 + L, 0, door]], 1); wall([-L, 0, F], -PI / 2, F + B, [], 30); wall([R, 0, -B], PI / 2, F + B, [], 60); wall([R, 0, F], PI, L + R, [], 90)
  // The great door stands open to the stars. Its frame is lit, and a ramp leads out.
  f.block(dark, [mid, door + .16, -B + .1], [wide + 1.1, .5, .7], { edge: .16 }).block(strip, [mid, door - .09, -B + .47], [wide - .6, .04, .03], { edge: .3 }); for (const s of [-1, 1]) { f.block(dark, [mid + s * (wide / 2 + .22), door / 2, -B + .1], [.5, door, .7], { edge: .16 }).block(strip, [mid + s * (wide / 2 - .05), door / 2 - .2, -B + .47], [.05, door - .9, .03], { edge: .3 }).block(dark, [mid + s * (wide / 2 - .3), door - .3, -B + .05], [1.1, .5, .5], { edge: .1 }); for (let k = 0; k < 7; k++) f.block(k % 2 ? ochre : black, [mid + s * (wide / 2 + .22), .25 + k * .36, -B + .46], [.5, .34, .02], { edge: .05 }) }
  f.mark(1, () => f.sheet(DECK, .5, range(mid - wide / 2, mid + wide / 2, 1.6), range(-B - 13, -B, 1.6), () => -.02, () => 0x565e6c)); for (const s of [-1, 1]) { f.block(dark, [mid + s * wide / 2, -.2, -B - 6.5], [.4, .5, 13], { edge: .2 }); for (let k = 0; k < 6; k++) f.ball(k % 2 ? strip : cool, [mid + s * (wide / 2 - .1), .09, -B - 1.5 - k * 2.2], [.07, .05, .07], { round: 10 }) }
  for (let k = 0; k < 18; k++) { const w = -PI / 2 + (hash(k) - .5) * 2.4, far = 30 + 60 * hash(k + 20), size = .8 + 4 * hash(k + 40) ** 2; f.rock(paint(0x59586a, ROCK, .2), [mid + cos(w) * far, -6 + 26 * hash(k + 60), -B + sin(w) * far], [size * 1.4, size, size * 1.1], k + 2) }
  // Rails, a crane, and cables that hang down from the roof.
  for (const x of [-L + 1.1, R - 1.1]) f.block(iron, [x, H - 1.0, (F - B) / 2], [.24, .34, F + B - 1], { edge: .12 }); f.block(ochre, [(R - L) / 2, H - .74, -B + 4.1], [R + L - 2, .36, .5], { edge: .12 }); for (let k = 0; k < 18; k++) f.block(black, [-L + 1.6 + k * (R + L - 3) / 17, H - .74, -B + 4.36], [.3, .37, .01], { edge: .05, lean: [.12, 0] })
  const hook = -L + 5.6; f.block(black, [hook, H - 1.05, -B + 4.1], [.7, .34, .7], { edge: .2 }).rod(steel, [hook, 3.9, -B + 4.1], .018, .018, H - 5.1, { round: 6 }).block(ochre, [hook, 3.82, -B + 4.1], [.24, .3, .2], { edge: .25 }).bent(steel, [[hook, 3.66, -B + 4.1], [hook, 3.5, -B + 4.1], [hook + .13, 3.36, -B + 4.1], [hook + .02, 3.24, -B + 4.1], [hook - .12, 3.33, -B + 4.1]], [.035, .035, .04, .035, .015], { round: 9 })
  for (let k = 0; k < 8; k++) { const x = mix(-L + 1, R - 1, hash(k + 4)), z = mix(-B + 1, F - 4, hash(k + 14)), w = 1.4 + 1.6 * hash(k), sag = .8 + .9 * hash(k + 7); f.bent(cable, range(0, 1, .125).map((t): Vec => [x + w * (t - .5) * 2, H - .1 - sag * 4 * t * (1 - t), z + .5 * sin(t * 3)]), .028, { round: 6 }) }
  for (const z of [-B + 2.4, 1.5]) for (const x of [-L * .5, R * .5]) { f.block(black, [x, H - .3, z], [1.8, .12, .3], { edge: .2 }).block(paint(0xdfe6ff, LAMP, .6), [x, H - .37, z], [1.6, .03, .18], { edge: .2 }); lamps.push({ at: [x, H - .6, z], color: 0xd6dcf0, reach: 8.5, power: 2.1 }) }
  // On the left somebody has been taking a ship apart for a very long time, or putting it together.
  const x = -L + 3.7, z = -B + 4.4; wreck(f, x, z); solid.push({ x, y: -z, r: 3.2 }, { x: x + .8, y: -z - 3.0, r: 1.6 }); lamps.push({ at: [x - .91, 2.13, z + 2.36], color: 0xffb877, reach: 5.6, power: 3, halo: .36 }, { at: [x - .2, 1.7, z + 2.9], color: 0xb9a6ea, reach: 4.5, power: .9, halo: .3 })
  // A corner for whoever has to write something down, with a wall that keeps out the draught: the forty pages, lists, a shelf with spare parts.
  const [locker] = n.all('locker'), [desk] = n.all('desk')
  if (desk) {
    const y = max(desk.y + 1.75, (locker?.y ?? 0) + .42), x0 = min(desk.x - 1.2, (locker?.x ?? 99) - .7), x1 = desk.x + 1.35, long = x1 - x0
    f.at([x0, 0, -y], () => {
      panels(long, .12, 2.3, 1.1, [], (px, py, w, h, k) => f.block(paint(hull[(k * 3) % 4], WALL, .4), [px, py, 0], [w - .02, h, .1], { edge: .16 })); f.block(dark, [long / 2, 2.34, 0], [long + .1, .12, .18], { edge: .2 }).block(dark, [long / 2, .06, 0], [long + .1, .12, .2], { edge: .2 }); for (const px of [0, long]) f.block(dark, [px, 1.2, 0], [.12, 2.4, .2], { edge: .15 })
      const from = (locker ? locker.x + .45 : x0) - x0
      for (let k = 0; k < 24; k++) { const px = from + .16 + (k % 8) * (long - from - .3) / 8, py = 1.98 - floor(k / 8) * .27, lean = (hash(k + 9) - .5) * .09; f.block(paint([0xcfd0c4, 0xd6cfb6, 0xc4cbd2][k % 3], PAGE, .1), [px, py, .056], [.17, .22, .004], { edge: .1, turn: [0, 0, lean] }); for (let j = 0; j < 4; j++) f.block(paint(0x4a4a58, PLAIN, .2), [px - .008, py + .06 - j * .036, .06], [.12 - .04 * hash(k + j), .008, .002], { edge: .1, turn: [0, 0, lean] }) }
      f.block(strip, [long / 2, 2.25, .08], [long * .5, .025, .03], { edge: .3 })
    })
    for (let k = 0; k < 8; k++) solid.push({ x: mix(x0, x1, k / 7), y, r: .34 })
  }
  // Whoever sleeps here stands in a frame that keeps him upright and keeps a small light on.
  for (const { x, y } of [...n.all('lingqi'), ...n.all('crew')]) f.at([x, 0, -y - .56], () => { f.bent(dark, [[-.56, 0, 0], [-.56, 1.5, 0], [-.42, 2.06, 0], [0, 2.26, 0], [.42, 2.06, 0], [.56, 1.5, 0], [.56, 0, 0]], .06, { round: 10 }).block(dark, [0, .05, .3], [1.3, .1, 1.1], { edge: .2 }).block(cool, [0, .104, .72], [.7, .012, .03], { edge: .3 }).ball(cool, [0, 2.2, .07], [.05, .05, .03], { round: 12 }).block(steel, [0, 1.16, -.02], [.9, .1, .08], { edge: .25 }); for (const s of [-1, 1]) f.bent(cable, [[s * .5, 1.7, -.04], [s * .72, 1.2, -.12], [s * .66, .5, -.1], [s * .84, .06, -.2]], .024, { round: 7 }); f.block(paint(0x8a7a62, PLAIN, .4), [-.56, 1.36, .08], [.16, .1, .02], { edge: .2 }) })
  // On the right the tools, every one in its place.
  const bench = n.free(R - .62, -.2, 1.0)
  f.at([R, 0, .2], [PI / 2, 0, 0], () => {
    f.block(paint(0x6b5a44, WOOD, .25), [0, 1.95, .1], [3.4, 1.5, .05], { edge: .1 }); const rnd = chance(5)
    for (let k = 0; k < 13; k++) { const x = -1.5 + k * .25, y = 2.4 - .7 * (k % 2), long = .26 + .2 * rnd(); if (k % 4 === 0) f.plate(steel, [x, y, .15], [[-.03, -long], [.03, -long], [.03, .0], [.07, .06], [.05, .12], [.02, .07], [-.02, .07], [-.05, .12], [-.07, .06], [-.03, 0]], .02, { edge: .2 }); else if (k % 4 === 1) f.rod(oak, [x, y - long, .15], .014, .017, long, { round: 8 }).block(steel, [x, y + .02, .15], [.17, .06, .05], { edge: .3 }); else if (k % 4 === 2) f.rod(steel, [x, y - long, .15], .007, .009, long * .7, { round: 7 }).rod(paint(0xa65a44, PLAIN, .4), [x, y - long * .3, .15], .02, .017, .12, { round: 8 }); else f.at([x, y - .1, .15], [0, PI / 2, 0], () => f.at([0, 0, 0], [PI / 2, 0, 0], () => f.hoop(cable, [0, 0, 0], .1, .016, { round: 20, turn: [0, PI / 2, 0] }))) }
    if (bench) { f.block(paint(0x737c88, METAL, .45), [0, .88, .5], [3.2, .06, .86], { edge: .2 }); for (const x of [-1.45, 0, 1.45]) f.block(dark, [x, .43, .5], [.1, .86, .74], { edge: .15 }); f.block(dark, [.72, .5, .5], [1.3, .5, .7], { edge: .06 }).block(paint(0x8fc0e8, SCREEN, .8), [-1.1, 1.24, .26], [.62, .42, .04], { edge: .1 }).block(black, [-1.1, 1.24, .22], [.7, .5, .05], { edge: .12 }) }
  }); if (bench) f.stood(propOf('toolbox')!, [R - .5, .912, 1.1], PI / 2 + .3, .9)
  if (bench) { solid.push({ x: R - .5, y: -.2, r: .9 }, { x: R - .5, y: -1.2, r: .8 }, { x: R - .5, y: .8, r: .8 }); lamps.push({ at: [R - .8, 1.9, .2], color: 0xffc58a, reach: 4.6, power: .9 }) }
  place(R - 1.1, 4.6, .8, (x, z) => f.stood(propOf('crate', 'dark', 2)!, [x, 0, z], .2, 1.2).stood(propOf('crate', 'dark', 4)!, [x + .1, .73, z - .05], .7, .8)); place(R - .9, 6.4, .5, (x, z) => f.stood(propOf('barrel')!, [x, 0, z], 0, 1)); place(-L + 1.2, .8, 1.0, (x, z) => { for (let k = 0; k < 3; k++) f.rod(paint(0x66707f, WALL, .45), [x, .0, z - .8 + k * .85], .38, .38, 1.7, { round: 20 }).turned(dark, [x, 1.7, z - .8 + k * .85], [[.38, 0], [.2, .12], [.06, .16], [.06, .26], [0, .26]], { round: 18 }) })
  // Lines on the deck say where one may walk, and a number says whose dock this is.
  for (const y of [-.7, 3.55]) f.block(ochre, [y < 0 ? (R - L) / 2 : mid, .006, -y], [y < 0 ? L + R - 2 : wide + 1, .012, .1], { edge: 0 }); for (const s of [-1, 1]) f.block(ochre, [mid + s * (wide / 2 + .5), .006, (-3.55 - B) / 2], [.1, .012, B - 3.55], { edge: 0 })
  f.at([R - 2.6, 5.0, -B + .1], () => { for (const [x, shape] of [[-.55, [[0, 0], [.7, 0], [.7, 1.2], [0, 1.2], [0, 0]]], [.55, [[0, 1.2], [.75, 1.2], [.28, 0]]]] as const) for (let k = 1; k < shape.length; k++) { const [a, b] = [shape[k - 1], shape[k]], dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy); f.block(paint(0xb99a5c, PLAIN, .3), [x + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .5, 0], [d + .16, .16, .02], { edge: .05, turn: [0, atan2(dy, dx), 0] }) } })
  return {
    hours: always({ key: { at: [3.4, 5.4, 5.8], to: [-.6, .8, -1.2], wide: 1.9, reach: 21, color: 0xffe8cf, power: 6.6 }, sky: [0x95a5c0, .66], ground: [0x7a6d5e, .46], haze: [0x19222f, 1], glow: [0x33425f, .5], glowWay: [.2, 0, -1], air: [15, .013], rim: [0xb6c4e4, .95], rimWay: [.2, .4, -1],
      heaven: { zenith: [0x080a1a, 1], cloud: [0x3a2f62, .9], stars: 1.1, veils: 1, clouds: 0, fall: 3.5, moon: { way: [mid / 14 + .28, .2, -1], size: .3, hue: [0x9a8bc0, .8] } }, motes: { many: 60, hue: [0xdcd6ff, .2], size: .01, drift: [.02, .015, .01], sway: .15, box: [L + R, 5, 12], from: [0, .1, 0] }, dark: .5, bloom: .42 }),
    room: { left: -L, right: R, back: B, front: -F, top: H - 1.4 }, ground: () => 0, walls: [{ x: -L + .06, turn: 0 }, { x: R - .06, turn: 180 }], lamps, gate: null, least: .24, solid, beams: [], sets: [set('dock', f, { rim: .7 }, .3)], panes: [],
  }
}
/** A ship without half of its skin: ribs, tanks and wires can be seen, and scaffolding stands around it. */
function wreck(f: Tailor, x: number, z: number) {
  const t = new Tailor(), y = 1.95, first = -3.9, step = .82, rings = 6, nose = first + step * rings, around = 12, white = paint(0xbfc6cf, WALL, .45)
  const wide = (along: number) => wideAt(HULL, along + 4.4)
  /** A curved plate with a rim one can see. `spot` says where it lies: how far along, how far around, how high above the frames. */
  const plate = (into: Tailor, x0: number, x1: number, w0: number, w1: number, tint: number, spot: (x: number, w: number, h: number) => Vec) => {
    const xs = range(x0, x1, .3), ws = range(w0, w1, .13), rim = tinted(tint, 1.12), deep = .045
    // Every side looks outwards, or it would be as dark as the inside of a closed box.
    const side = (kind: number, us: readonly number[], vs: readonly number[], color: number, turned: boolean, at: (u: number, v: number) => Vec) => into.shaped((u, _y, v) => at(turned ? -u : u, v) as [number, number, number], () => into.sheet(kind, .45, turned ? us.map(u => -u).reverse() : us, vs, () => 0, () => color))
    side(WALL, xs, ws, tint, true, (x, w) => spot(x, w, deep)); side(WALL, xs, ws, tinted(tint, .42), false, (x, w) => spot(x, w, 0))
    for (const x of [x0, x1]) side(PLAIN, [0, deep], ws, rim, x === x0, (h, w) => spot(x, w, h)); for (const w of [w0, w1]) side(PLAIN, xs, [0, deep], rim, w === w0, (x, h) => spot(x, w, h))
  }
  // The tail and the nose are whole. Between them the higher up a plate belongs, the longer ago somebody has taken it off.
  ship(t, () => {
    t.at([0, y, 0], [0, -PI / 2, 0], () => { t.turned(white, [0, -4.4, 0], [[0, 0], [1.0, 0], [1.28, .2], [wide(first), first + 4.4]], { round: 36 }).turned(white, [0, -4.4, 0], [[wide(nose), nose + 4.4], ...HULL.filter(([, l]) => l > nose + 4.4)], { round: 36 }) })
    for (let k = 0; k < rings; k++) for (let j = 0; j < around; j++) { const w = (j + .5) / around * TAU, high = sin(w); if (hash(k * 3.7 + j * 7.9 + 2) < .3 + .52 * high) continue; const x0 = first + k * step; plate(t, x0 + .014, x0 + step - .014, w - PI / around + .011, w + PI / around - .011, tinted(0xbfc6cf, .84 + .2 * hash(k * 5 + j)), (x, a, h) => [x, y + sin(a) * (wide(x) - .045 + h), cos(a) * (wide(x) - .045 + h)]) }
  })
  for (let k = 0; k <= rings; k++) t.at([first + k * step, y, 0], [0, PI / 2, 0], () => t.hoop(iron, [0, 0, 0], 1.28, .05, { round: 40 }))
  for (let j = 0; j < around; j++) { const w = j / around * TAU; t.rod(iron, [first, y + sin(w) * 1.27, cos(w) * 1.27], .024, .024, step * rings, { round: 7, turn: [0, -PI / 2, 0] }) }
  t.rod(paint(0x3a4450, WALL, .3), [nose - .03, y, 0], 1.24, 1.24, .05, { round: 36, turn: [0, -PI / 2, 0] }).block(paint(0x39424e, DECK, .3), [first + 2.4, y - .92, 0], [4.8, .06, 1.7], { edge: .2 })
  for (const [y, w] of [[2.9, .3], [1.3, .7], [2.3, -.7]] as const) t.rod(steel, [-4.1, y, w], .05, .05, 6.2, { round: 9, turn: [0, -PI / 2, 0] }); t.rod(paint(0x8a6a48, WALL, .4), [-2.6, 1.95, 0], .55, .55, 2.6, { round: 20, turn: [0, -PI / 2, 0] }).rod(paint(0x5f7f9c, WALL, .4), [.5, 1.8, 0], .42, .42, 1.3, { round: 18, turn: [0, -PI / 2, 0] })
  for (let k = 0; k < 6; k++) t.bent(paint([0x9c5a44, 0x4d6a88, 0xb58d4e][k % 3], PLAIN, .4), range(0, 1, .2).map((u): Vec => [-3.6 + u * 5 + .2 * sin(k + u * 7), 2.6 - .5 * sin(u * 5 + k) - .6 * hash(k), .75 * sin(k * 2 + u * 3)]), .022, { round: 6 })
  t.bent(cable, [[-2.66, y + 1.24, .1], [-2.68, y + .8, .1], [-2.66, y + .44, .1]], .014, { round: 6 }).turned(black, [-2.66, y + .4, .1], [[0, .09], [.05, .09], [.09, .02], [.08, 0]], { round: 14 }).ball(paint(0xffc98a, LAMP, .8), [-2.66, y + .37, .1], [.055, .065, .055], { round: 14 })
  put(f, t, [x, 0, z], -1.15, .92)
  // Scaffolding with a plank to stand on, and an arm that has stopped in the middle of its work.
  for (const [dx, dz] of [[2.2, 2.4], [3.4, .2], [1.0, 1.9], [2.2, -.3]] as const) f.rod(steel, [x + dx, 0, z + dz], .03, .03, 3.4, { round: 7 }); for (const y of [1.2, 2.6]) f.at([x + 2.2, y, z + 1.05], [-1.06, 0, 0], () => f.block(pale, [0, 0, .1], [2.8, .05, .5], { edge: .15 })); f.stood(propOf('ladder')!, [x + 2.7, 0, z + 2.6], 2.6, 1)
  f.at([x - .3, 0, z + 3.7], [.9, 0, 0], () => f.turned(black, [0, 0, 0], [[0, 0], [.5, 0], [.46, .2], [.3, .34], [0, .34]], { round: 22 }).bent(paint(0xa8864c, WALL, .4), [[0, .3, 0], [-.1, 1.0, 0], [-.35, 1.7, 0]], [.17, .15, .12], { round: 12 }).ball(black, [-.35, 1.74, 0], [.17, .17, .19], { round: 14 }).bent(paint(0xa8864c, WALL, .4), [[-.35, 1.74, 0], [.25, 2.1, 0], [.9, 2.12, 0]], [.12, .1, .08], { round: 12 }).ball(black, [.92, 2.12, 0], [.12, .12, .13], { round: 12 }).bent(black, [[.92, 2.12, 0], [1.05, 1.85, 0], [1.08, 1.7, 0]], [.07, .05, .035], { round: 9 }).ball(paint(0xb9a6ea, LAMP, .8), [1.09, 1.66, 0], [.035, .035, .035], { round: 9 }))
}

// ---- 5: the mountain ---------------------------------------------------------------------------------------------------
function mountain(n: Needs): Site {
  const f = new Tailor(), far = new Tailor(), lamps: Lamp[] = [], solid: Round[] = [], ground = (x: number, z: number) => { const r = hypot(x / 1.45, z), flat = smooth((r - 8) / 9); return (rough(x * .22, z * .22, 3) - .5) * (.09 + 2.6 * flat) + flat * 1.0 * noise(x * .09, z * .09, 9) }
  f.sheet(EARTH, .1, range(-30, 30, .75), range(-27, 27, .75), ground, (x, z) => mixed(0x4f4a55, 0x625a60, rough(x * .3, z * .3, 12))); land(far, 25, -.5, 43, { tall: 26, color: 0x4a4a57 })
  const rnd = chance(23), stand = (x: number, y: number, r: number, work: (x: number, y: number, z: number) => void) => { if (n.free(x, y, r)) { solid.push({ x, y, r }); work(x, ground(x, -y), -y) } }
  // Boulders in a wide ring, a few close by; the larger they are the further they have rolled.
  for (let k = 0; k < 46; k++) { const a = k * 2.39996, r = 6.5 + 17 * rnd() ** .7, x = cos(a) * r * 1.3, y = sin(a) * r, size = (.25 + .9 * rnd()) * (.5 + r / 16); stand(x, y, size * 1.1, (px, py, pz) => f.rock(paint(tinted(0x77707c, .8 + .35 * rnd()), ROCK, .16), [px, py + size * .28, pz], [size * 1.15, size * .8, size], k + 3, { rough: .17 })) }
  for (const [x, y, size] of [[-9.6, 2.2, 1.2], [9.6, 1.6, 1.0], [-8.5, -2.6, .9], [3.4, 7.8, 1.3], [9.4, -4.4, 1.2], [-9.6, 8.2, 1.3], [-12.4, 5.6, 2.0], [13.2, 8.4, 2.3]] as const) stand(x, y, size * .5, (px, py, pz) => { crystals(f, px, py, pz, size, floor(x * 7 + 90)); lamps.push({ at: [px, py + .6 * size, pz], color: 0x9db6f2, reach: 4 + size, power: .8 * size, halo: .8 * size }) })
  for (let k = 0; k < 330; k++) { const a = rnd() * TAU, r = 1.6 + 15 * rnd() ** .8, x = cos(a) * r * 1.3, z = sin(a) * r; if (rough(x * .3 + 40, z * .3, 5) > .45) tuft(f, x, ground(x, z), z, .07 + .24 * rnd() ** 1.7, k * 9, [0x66704f, 0x5d6b56, 0x747456][k % 3]) }
  for (let k = 0; k < 90; k++) { const a = rnd() * TAU, r = 1.2 + 12 * rnd(), x = cos(a) * r * 1.25, z = sin(a) * r, size = .025 + .07 * rnd() ** 2; if (n.free(x, -z, .1)) f.rock(paint(tinted(0x77707c, .75 + .4 * rnd()), ROCK, .16), [x, ground(x, z) + size * .2, z], [size * 1.2, size * .75, size], k + 70, { rough: .2 }) }
  for (let k = 0; k < 34; k++) { const a = rnd() * TAU, r = 3.4 + 11 * rnd(), x = cos(a) * r * 1.2, z = sin(a) * r, y = ground(x, z), h = .05 + .06 * rnd(); if (n.free(x, -z, .1)) f.rod(paint(0xb9b0a8, PLAIN, .3), [x, y - .01, z], .011, .009, h + .01, { round: 6 }).ball(paint(0xa7d0c4, LAMP, .4), [x, y + h, z], [.026, .018, .026], { round: 9, from: .4 }) }
  // Fire deep in the rock shows through a crack on the slope.
  const crack = (points: readonly (readonly [number, number, number])[]) => { for (let k = 1; k < points.length; k++) { const [ax, az, aw] = points[k - 1], [bx, bz, bw] = points[k], steps = 5; for (let j = 0; j < steps; j++) { const t = (j + .5) / steps, x = mix(ax, bx, t) + .3 * (hash(k * 9 + j) - .5), z = mix(az, bz, t) + .3 * (hash(k * 5 + j) - .5), w = mix(aw, bw, t); f.ball(paint(0xff8a3c, EMBER, .3), [x, ground(x, z) - .02, z], [w * .8, .05, w * .62], { round: 12, from: .4 }); for (const s of [-1, 1]) f.rock(paint(0x3c363c, ROCK, .15), [x + s * w * .5, ground(x, z) + .03, z + s * w * .72], [w * .62, .16 + .1 * hash(k + j), w * .5], k * 11 + j + (s > 0 ? 50 : 0)) } } }
  crack([[-9.6, -6.6, .2], [-11.4, -7.6, .45], [-13.4, -7.1, .6], [-15.6, -8, .3]]); lamps.push({ at: [-12.4, .8, -6.9], color: 0xff7a3a, reach: 7, power: 1.3, halo: 1.2 })
  crack([[12.6, -6.2, .25], [14.0, -6.8, .5], [15.8, -6.3, .7], [17.8, -7.0, .4]]); lamps.push({ at: [15, 1.0, -6.0], color: 0xff7a3a, reach: 8, power: 1.6, halo: 1.4 })
  return {
    hours: always({ key: { way: [-.42, .62, .5], to: [0, 0, -1], area: 17, color: 0xbdd0ff, power: 1.0 }, sky: [0x6f86bd, .5], ground: [0x6b5a5c, .34], haze: [0x1b2848, 1], glow: [0x34497a, .75], glowWay: [-.4, 0, -1], air: [16, .0085], rim: [0xa9c2ff, 1.15], rimWay: [-.35, .45, -1],
      heaven: { zenith: [0x060a1a, 1], cloud: [0x38427a, 1], stars: 1.25, veils: 1.3, clouds: 0, fall: 1.7, moon: { way: [.62, .34, -1], size: .085, hue: [0xd8e0f4, 1.5] } }, motes: { many: 90, hue: [0xbfe0d2, .32], size: .012, drift: [.05, .02, .02], sway: .4, box: [26, 2.6, 18], from: [0, .05, 0] }, dark: .45, bloom: .45 }),
    room: null, ground: (x, y) => ground(x, -y), walls: [], lamps, gate: null, least: .45, solid, beams: [], sets: [set('ground', f, { turf: 0x59664c, rim: .8 }, .5), set('mountains', far, { turf: 0x3f4a4c, tone: 0x9aa9cc, snow: [10, 21], shadows: false, rim: .6 }, 4)], panes: [],
  }
}

// ---- 6 and 7: before the gate, at night and on the morning after ---------------------------------------------------------
/** A clock under the open sky is as large as one at a railway station, and stands on a post of its own. */
const STATION = { size: 1.5, high: 2.05 }
/** The gate and its five lamps come with the scene. Here is only the old floor, what is left of its wall, the pier nobody has seen for a thousand years, and beyond it nothing but air and mountains. */
function platform(n: Needs, feast: boolean): Site {
  const f = new Tailor(), far = new Tailor(), solid: Round[] = [], place = placing(n, solid), stone = paint(0x888b90, FLAG, .3), rail = paint(0x8f8a86, SHEEN, .3), rnd = chance(31), giants = n.all('laoshan')
  // The terrace is as long as a street and pointed at both ends: behind it the pier, in front of it the stairs down into the valley.
  const edge = (x: number) => 6.6 - .0105 * x * x + .12 * sin(x * 2.3) + .08 * sin(x * 5.1 + 1), front = (x: number) => 17.4 - .025 * x * x + .1 * sin(x * 2.1 + 2), along = (x: number, of = edge) => Math.atan(-(of(x + .3) - of(x - .3)) / .6), giant = (x: number, y: number, r: number) => giants.some(g => hypot(g.x - x, g.y - y) < r)
  f.mark(1, () => f.shaped((x, _y, t) => [x, 0, mix(-edge(x), max(front(x), -edge(x) + .4), t)], () => f.sheet(FLAG, .34, range(-26, 26, .8), [0, .02, .05, .09, .14, .2, .27, .35, .45, .56, .7, .85, 1], () => 0, (x, t) => mixed(0x84878c, 0x74787f, noise(x * .7, t * 14, 3)))))
  for (let x = -26; x < 26;) { const w = .7 + .9 * rnd(), c = x + w / 2; f.block(stone, [c, -.13 + .03 * rnd(), -edge(c) + .05], [w - .03, .32, .5], { edge: .12, turn: [along(c), 0, 0] }).block(stone, [c, -.13 + .03 * rnd(), front(c) - .05], [w - .03, .32, .5], { edge: .12, turn: [-along(c, front), 0, 0] }); x += w }
  for (const s of [-1, 1]) for (let x = 4.6; x < 25;) { const w = 1 + .8 * rnd(), c = s * (x + w / 2), h = rnd() > .22 ? .4 + .14 * rnd() : .16; x += w; if (rnd() < .1 || giant(c, edge(c), 3.6)) continue; f.at([c, 0, -edge(c) + .14], [along(c), 0, 0], () => { f.block(rail, [0, h / 2, 0], [w - .05, h, .36], { edge: .14 }); if (h > .3) f.block(rail, [0, h + .035, 0], [w - .02, .08, .47], { edge: .25 }) }) }
  for (const s of [-1, 1]) { for (let x = 2.4; x < 23;) { const w = 1 + .8 * rnd(), c = s * (x + w / 2), h = rnd() > .16 ? .42 + .14 * rnd() : .18; x += w; if (rnd() < .08) continue; f.at([c, 0, front(c) - .16], [-along(c, front), 0, 0], () => { f.block(rail, [0, h / 2, 0], [w - .05, h, .36], { edge: .14 }); if (h > .3) f.block(rail, [0, h + .035, 0], [w - .02, .08, .47], { edge: .25 }) }) } f.block(rail, [s * 2.1, .5, front(2.1) - .16], [.46, 1, .46], { edge: .12 }).block(rail, [s * 2.1, 1.05, front(2.1) - .16], [.6, .1, .6], { edge: .25 }).ball(rail, [s * 2.1, 1.28, front(2.1) - .16], [.19, .2, .19], { round: 20 }) }
  for (let k = 0; k < 4; k++) f.block(stone, [0, -.2 - .17 * k, front(0) + .3 + .34 * k], [3.7, .18, .36], { edge: .1 })
  // The rock it stands on goes down into the mist.
  for (const s of [-1, 1]) f.shaped((x, _y, t) => { const down = 13 * t; return [x * (1 + .05 * t), -.14 - down + .7 * (noise(x * 1.1, t * 12, 22) - .5) * t, s * ((s > 0 ? front(x) : edge(x)) - .2 * min(1, t * 20) + .2 * down + 2.2 * (noise(x * .42, t * 6, 21 + s) - .5) * smooth(t * 5))] }, () => f.sheet(ROCK, .15, range(-26, 26, .95), [0, .012, .035, .07, .11, .16, .22, .3, .4, .52, .66, .82, 1], () => 0, (x, t) => mixed(0x7b7680, 0x4d4e5c, clamp(t * 1.6 + .4 * noise(x, t * 9, 5) - .2))))
  // The pier: it leads out behind the gate, a step lower, and ends where ships once lay. No light falls on it unless somebody turns a lamp round.
  const old = paint(0x6a6870, FLAG, .3)
  f.sheet(FLAG, .3, range(-2.5, 2.5, .8), range(-19, -6.3, .8), (x, z) => -.16 + .02 * sin(x * 3 + z), () => 0x625f68)
  for (const s of [-1, 1]) { for (let z = -6.7; z > -19; z -= 1.15) f.block(old, [s * 2.62 + .04 * (rnd() - .5), -.2, z], [.42, .34, 1.1], { edge: .14 }); for (let k = 0; k < 4; k++) f.turned(iron, [s * 2.45, -.1, -8 - k * 3.1], [[0, 0], [.15, 0], [.13, .06], [.1, .28], [.17, .34], [.17, .4], [.08, .44], [0, .44]], { round: 16 }) }
  f.block(old, [0, -.24, -19.1], [5.7, .42, .5], { edge: .12 }); for (const z of [-9.6, -13.9, -18.3]) for (const s of [-1, 1]) f.block(paint(0x55545f, FLAG, .2), [s * 1.75, -7.4, z], [1.1, 14.4, 1.3], { edge: .1, taper: [.78, .78] })
  // What grows and stands along the edge.
  for (let k = 0; k < 90; k++) { const x = (rnd() - .5) * 40, y = edge(x) - .35 - 1.1 * rnd() ** 2; if (abs(x) > 3.6 && n.free(x, y, .1)) tuft(f, x, 0, -y, .13 + .13 * rnd(), k * 9, 0x66704f) }
  for (let k = 0; k < 60; k++) { const x = (rnd() - .5) * 40, z = front(x) - .5 - 1.4 * rnd() ** 2; if (abs(x) > 2.8) tuft(f, x, 0, z, .13 + .15 * rnd(), k * 7 + 3, 0x66704f) }
  for (const [x, y] of [[-13.6, 2.6], [14.2, 2.2], [-16.5, -1.5], [17, -2.2], [-7.4, -14.2], [8.2, -13.8]] as const) place(x, y, .9, (px, pz) => f.at([px, 0, pz], [x > 0 ? -.5 : .5, 0, 0], () => { f.block(rail, [0, .44, 0], [1.9, .1, .5], { edge: .2 }); for (const s of [-.7, .7]) f.block(rail, [s, .2, 0], [.2, .4, .42], { edge: .15 }) }))
  for (const { x, y } of n.all('clock')) {
    const { high, size } = STATION, z = -y - .1, r = .2 * size; f.turned(iron, [x, 0, z], [[0, 0], [.2, 0], [.2, .05], [.13, .1], [.09, .3], [.06, .42], [.05, 1.1], [.075, 1.14], [.05, 1.18], [.042, high - r - .12], [.09, high - r - .05], [0, high - r + .02]], { round: 20 }).at([x, high, z + .02], [0, 0, PI / 2], () => f.hoop(iron, [0, 0, 0], r + .025, .03, { round: 40 }))
    f.rod(paint(0x3e4a52, WALL, .4), [x, high, z - .1], r + .02, r + .02, .14, { round: 36, turn: [0, 0, PI / 2] }).plate(iron, [x, high + r + .03, z - .04], [[-r - .07, -.02], [r + .07, -.02], [.05, .13], [-.05, .13]], .34, { edge: .15 }).ball(iron, [x, high + r + .2, z - .04], [.03, .05, .03], { round: 12 }); for (const s of [-1, 1]) f.bent(iron, [[x + s * .05, high - r - .3, z], [x + s * .2, high - r - .16, z], [x + s * .24, high - r + .04, z]], [.014, .018, .014], { round: 7 })
    solid.push({ x, y, r: .3 })
  }
  if (feast) {
    // One long cloth over all the tables, and pennants from the top of the gate down to both sides.
    const tables = n.all('table'), x0 = min(...tables.map(t => t.x)) - .98, x1 = max(...tables.map(t => t.x)) + .98, z = -(tables[0]?.y ?? -1.4), wide = .44, high = .757, over = [-.84, -.72, -.6, -wide - .025, -wide - .01, -.26, 0, .26, wide + .01, wide + .025, .6, .72, .84]
    if (tables.length) {
      f.shaped((x, _y, w) => { const d = max(0, abs(w) - wide - .01), s = Math.sign(w), wave = .03 * sin(x * 5.3 + s) + .02 * sin(x * 11.7 + 2 * s); return [x, high - max(0, d - .008) * 1.02 + (d ? 0 : .004), z + s * (min(abs(w), wide + .014) + smooth(d / .3) * (.03 + wave))] }, () => f.sheet(WOVEN, .12, range(x0, x1, .14), over, () => 0, (_x, w) => abs(w) > .8 ? 0x8f9fae : 0xd9d3c6))
      f.mark(1, () => f.block(paint(0x6f8296, RUG, .05), [(x0 + x1) / 2, high + .003, z], [x1 - x0 - .5, .008, .26], { edge: .1 }))
    }
    const colors = [0x8c5f5a, 0x64798f, 0xb39a62, 0x6f7f5e, 0x7a6a8a], from: Vec = [0, 6.45, -5.1]
    for (const s of [-1, 1]) { const to: Vec = [s * 9.4, .5, -edge(9.4)], spot = (t: number): Vec => [mix(from[0], to[0], t), mix(from[1], to[1], t) - 1.3 * 4 * t * (1 - t) * .6, mix(from[2], to[2], t)]; f.bent(linen, range(0, 1, .05).map(spot), .009, { round: 5 }); for (let j = 1; j < 26; j++) { const [x, y, w] = spot(j / 26); f.twice(() => f.blade(LEAF, [[x - .14, y + .02, w, colors[(j + (s > 0 ? 2 : 0)) % 5], 0], [x + .14, y - .02, w, colors[(j + (s > 0 ? 2 : 0)) % 5], 0], [x, y - .34, w + .03, tinted(colors[(j + (s > 0 ? 2 : 0)) % 5], 1.15), 80]], [0, 0, 1])) } }
  }
  // Below the edge there is nothing for a long way. Mountains stand in the mist on the other side.
  far.shaped((x, y, z) => [x, y - 19, z], () => land(far, 52, -2, 13, { far: 210, tall: 46, color: 0x50525e }))
  const night: Climate = { key: { way: [-.5, .52, .62], to: [0, 0, -2], area: 17, color: 0xb4c4ec, power: 1.15 }, sky: [0x6c80ba, .52], ground: [0x5f5a6a, .36], haze: [0x1c2a4c, 1], glow: [0x3c4f84, .75], glowWay: [.3, 0, -1], air: [20, .0062], rim: [0xa9c0ff, 1.05], rimWay: [.3, .4, -1],
    heaven: { zenith: [0x060b1e, 1], cloud: [0x3a4482, 1], stars: 1.2, veils: 1.25, clouds: 0, fall: 1.7, moon: { way: [-.46, .4, -1], size: .075, hue: [0xd8e0f4, 1.4] } }, motes: { many: 80, hue: [0xffd4a0, .26], size: .012, drift: [.05, .015, .02], sway: .3, box: [22, 3.4, 16], from: [0, .1, 0] }, dark: .5, bloom: .45 }
  const down = (c: Climate, by: number): Climate => ({ ...c, key: { ...c.key, power: c.key.power * by }, sky: [c.sky[0], c.sky[1] * by], ground: [c.ground[0], c.ground[1] * by], rim: [c.rim[0], c.rim[1] * by] })
  const sun = (color: number, power: number, up: number): Climate['key'] => ({ way: [.74, up, .3], to: [0, 0, -2], area: 17, color, power }), day = { glowWay: [.55, 0, -1] as Vec, rimWay: [.6, .35, -.8] as Vec }
  const first: Climate = { ...night, ...day, key: sun(0xb9bfe0, .85, .5), sky: [0x7d8cc2, .56], ground: [0x776a70, .4], haze: [0x3b456c, .95], glow: [0xc07a62, .95], rim: [0xd8b4c4, .95], heaven: { ...night.heaven!, zenith: [0x16224a, 1], cloud: [0x8c6a86, .7], stars: .45, veils: .35, clouds: .6, fall: 2 } }
  const rise: Climate = { ...first, key: sun(0xffc48e, 1.65, .3), sky: [0x9aa9d6, .64], ground: [0xa08070, .44], haze: [0x8790aa, .85], glow: [0xffab70, 1.1], rim: [0xffcf9e, 1.2], air: [22, .0062], heaven: { ...first.heaven!, zenith: [0x3b588f, .85], cloud: [0xffc49a, .8], stars: 0, veils: 0, clouds: .85, fall: 2.2, moon: { way: [-.46, .4, -1], size: .075, hue: [0xe4e8f4, .5] } }, dark: .42, bloom: .4 }
  const morning: Climate = { ...rise, key: sun(0xffe2be, 1.95, .42), sky: [0xa9c0e6, .7], ground: [0xb79f80, .42], haze: [0xa6b3c6, .82], glow: [0xffcf9a, .8], rim: [0xfff0d4, .9], heaven: { ...rise.heaven!, zenith: [0x4a76ae, .8], cloud: [0xffe4c8, .85], clouds: .75 }, dark: .38, bloom: .34 }
  const bright: Climate = { ...morning, key: sun(0xfff0d8, 2.15, .56), sky: [0xb4cdf0, .76], glow: [0xffe2ba, .6], heaven: { ...morning.heaven!, zenith: [0x4f82bd, .85], clouds: .7 } }
  return {
    hours: DAYS.includes(n.id) ? [{ from: 0, climate: down(night, .52) }, { from: .3, climate: down(night, .72) }, { from: .5, climate: first }, { from: .68, climate: rise }, { from: .85, climate: morning }, { from: 1, climate: bright }] : always(night),
    room: null, ground: () => 0, walls: [], lamps: [], gate: null, least: .2, solid, beams: [], clock: STATION, lift: feast ? .014 : 0,
    sets: [set('platform', f, { turf: 0x5f6a50, middle: [0, -5], rim: .7 }, .4), set('valley', far, { turf: 0x4e5a58, tone: 0xa6b2cc, snow: [-4, 16], shadows: false, rim: .4 }, 8)], panes: [],
  }
}
/** The scenes in which the sun comes up. */
const DAYS: readonly SceneId[] = ['after-meteor', 'finale']

const PLACES: Readonly<Record<Place, (n: Needs) => Site>> = { gatehouse, nest, lanternhall, dock, mountain, stargate: n => platform(n, false), table: n => platform(n, true) }
export const placeOf = (id: Place, needs: Needs): Site => (PLACES[id] ?? gatehouse)(needs)
