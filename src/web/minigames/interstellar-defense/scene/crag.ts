// Where the land ends: the outline it is cut out along, the cliffs below, whatever hangs from their lip, and small islands deep in the
// void. All of it is one mesh and one shader, so none of these things costs a draw call of its own.
import { noiseField, seeded } from '../../star-claw/dice'
import { EDGE } from '../../star-claw/terrain'
import { H, W, type Theme } from '../maps'
import { COMMON, GLARED, GLARING, LIGHT } from './shade'
import { SLAB } from './soil'

type Vec = readonly [x: number, y: number, z: number]
const TAU = Math.PI * 2, MW = W + EDGE * 2, MH = H + EDGE * 2
const smooth = (a: number, b: number, v: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u) }
/** Rows of a cliff, from its lip downwards: depth, how far it stands out, how rugged it is, how much two ledges push it out, and how much light gets there. */
const CLIFF = [
  [0, 0, 0, 0, 0, 1], [-.28, .18, .1, .1, 0, 1], [-1.1, .1, .4, .2, 0, .95], [-2, -.1, .5, 0, 0, .8], [-2.35, -.1, .4, 1, 0, 1], [-3.2, -.25, .5, .85, 0, .85], [-4.2, -.5, .9, -.1, 0, .5], [-6, -.9, 1.3, 0, 0, .75],
  [-8, -1.3, 1.5, 0, -.1, .7], [-8.5, -1.3, 1.2, 0, 1.5, .95], [-10, -1.8, 1.4, 0, 1.2, .75], [-11.6, -2.4, 1.8, 0, -.2, .4], [-15, -3.5, 2.4, 0, 0, .55], [-20.5, -5.3, 2.8, 0, 0, .45], [-29, -8, 3, 0, 0, .4],
] as const
/** The rows the simplest picture makes do with; it also leaves out every second column. */
const FEW = [0, 2, 4, 5, 7, 9, 11, 14] as const
/** So far below its lip the first rock begins to get lost in the sky, see `lost` in the shader. */
const FADES = 9.4
/** What a corner belongs to. */
const ROCK = 0, LID = 1, GROWN = 2, TIP = 3

export interface Island { x: number; y: number; high: number; r: number }
interface Cut { top: number[]; topIndex: number[]; wall: number[]; made: number[]; lip: number[]; firm: number[]; fading: number[] }
/** Cuts the land out along its brink: a flat top, and cliffs all around it. `made` holds four numbers for every corner of the cliffs: metres along the brink, how high the lip above it lies, what it belongs to, and how much light gets there. */
export function* carve(brink: (x: number, y: number) => number, seed: number, theme: Theme, islands: readonly Island[], simple = false): Generator<void, Cut> {
  const wide = MW + 1, tall = MH + 1, value = new Float32Array(wide * tall), top: number[] = [], topIndex: number[] = [], ids = new Map<number, number>(), next = new Map<number, number>(), spots = new Map<number, readonly [number, number]>()
  const measure = (j: number) => { for (let i = 0; i < wide; i++) { const v = i === 0 || j === 0 || i === wide - 1 || j === tall - 1 ? 9 : brink(i - EDGE, j - EDGE); value[j * wide + i] = Math.abs(v) < .02 ? .02 : v } }
  for (let j = 0; j < tall; j++) { measure(j); if (j % 32 === 31) yield }
  // Corners have even numbers, crossings of an edge odd ones.
  const corner = (i: number, j: number) => { const key = (j * wide + i) * 4; if (!spots.has(key)) spots.set(key, [i - EDGE, j - EDGE]); return key }
  const cut = (i: number, j: number, k: number, l: number) => { const key = (Math.min(j, l) * wide + Math.min(i, k)) * 4 + (i === k ? 2 : 1); if (!spots.has(key)) { const a = value[j * wide + i], b = value[l * wide + k], t = a / (a - b); spots.set(key, [i + (k - i) * t - EDGE, j + (l - j) * t - EDGE]) } return key }
  const point = (key: number) => { let id = ids.get(key); if (id === undefined) { ids.set(key, id = top.length / 3); const [x, y] = spots.get(key)!; top.push(x, 0, y) } return id }
  const cells = (j: number) => { for (let i = 0; i < wide - 1; i++) {
    const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, land = at.map(([a, b]) => value[b * wide + a] < 0), many = land.filter(Boolean).length
    if (!many) continue
    const saddle = many === 2 && land[0] === land[2], rings: number[][] = []
    if (saddle) for (let k = 0; k < 4; k++) { if (!land[k]) continue; const a = at[(k + 3) % 4], b = at[k], c = at[(k + 1) % 4]; rings.push([cut(a[0], a[1], b[0], b[1]), corner(b[0], b[1]), cut(b[0], b[1], c[0], c[1])]) }
    else { const ring: number[] = []; for (let k = 0; k < 4; k++) { const a = at[k], b = at[(k + 1) % 4]; if (land[k]) ring.push(corner(a[0], a[1])); if (land[k] !== land[(k + 1) % 4]) ring.push(cut(a[0], a[1], b[0], b[1])) } rings.push(ring) }
    for (const ring of rings) {
      for (let k = 2; k < ring.length; k++) topIndex.push(point(ring[0]), point(ring[k]), point(ring[k - 1]))
      // Two crossings after each other are a piece of the brink.
      for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; if (a & 3 && b & 3) next.set(a, b) }
    }
  } }
  for (let j = 0; j < tall - 1; j++) { cells(j); if (j % 24 === 23) yield }
  // Steel does not crumble the way stone does.
  const rim = new Rim(seed, simple), noise = noiseField(seed + 31), open = new Set(next.keys()), loose = theme === 'port' ? .28 : 1
  while (open.size) {
    const loop: (readonly [number, number])[] = []
    let key: number | undefined = open.values().next().value
    while (key !== undefined && open.delete(key)) { loop.push(spots.get(key)!); key = next.get(key) }
    const many = loop.length; if (many < 5) continue
    const { wall, made, index } = rim, first = wall.length / 3, rows = CLIFF.length, face: Face = { many, long: 0, along: [], at: [], out: [] }
    // The first column stands there twice, so that the pattern does not run backwards between the last one and it.
    for (let k = 0; k <= many; k++) {
      const [x, y] = loop[k % many], [ax, ay] = loop[(k + many - 1) % many], [bx, by] = loop[(k + 1) % many], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d
      if (k) face.long += Math.hypot(x - loop[k - 1][0], y - loop[k - 1][1])
      face.along.push(face.long); face.out.push([nx, ny]); const column: Vec[] = [], upper = smooth(.5, .72, noise(x * .07 + 3, y * .07)) * 1.25, lower = smooth(.42, .68, noise(x * .05 + 50, y * .05)) * 1.3
      for (const [deep, out, rough, one, two, light] of CLIFF) {
        const r = (noise(x * .33 + deep * .21, y * .33 - deep * .13) - .5) * 2, s = (noise(x * .11 + 30, y * .11 + deep * .06) - .5) * 2, o = out + (r * .7 + s * .9) * rough * loose + one * upper + two * lower, at: Vec = [x + nx * o, deep + (noise(x * .4 + 7, y * .4 + deep) - .5) * rough * .55 * loose, y + ny * o]
        column.push(at); wall.push(...at); made.push(face.long, 0, ROCK, light)
      }
      face.at.push(column); if (k % 2) rim.lip.push(x, y, nx, ny); if (k % 48 === 47) yield
      if (k < many && !simple) for (let r = 0; r + 1 < rows; r++) { const a = first + k * rows + r, b = a + rows; index.push(a, b, a + 1, b, b + 1, a + 1) }
    }
    // The lip keeps all its columns, or one could look through between it and the land.
    if (simple) for (let k = 0; k < many; k += 2) {
      const to = Math.min(many, k + 2), a = first + k * rows, m = a + rows, b = first + to * rows, r1 = FEW[1]
      if (to - k > 1) index.push(a, m, a + r1, m, b + r1, a + r1, m, b, b + r1); else index.push(a, b, a + r1, b, b + r1, a + r1)
      for (let r = 1; r + 1 < FEW.length; r++) { const p = FEW[r], q = FEW[r + 1]; index.push(a + p, b + p, a + q, b + p, b + q, a + q) }
    }
    yield; if (face.long > 9) { rim.dress(face, theme); yield }
  }
  for (const o of islands) { rim.island(o, theme); yield }
  // What fades is drawn on its own, over the finished sky.
  const { wall, made, index } = rim, firm: number[] = [], fading: number[] = [], fades = (k: number) => made[k * 4 + 2] < 1.5 && made[k * 4 + 1] - wall[k * 3 + 1] > FADES
  for (let k = 0; k < index.length; k += 3) { const [a, b, c] = [index[k], index[k + 1], index[k + 2]]; (fades(a) || fades(b) || fades(c) ? fading : firm).push(a, b, c) }
  return { top, topIndex, wall, made, lip: rim.lip, firm, fading }
}

/** One stretch of cliff: every column of it with its rows, and which way is out. */
interface Face { many: number; long: number; along: number[]; at: Vec[][]; out: (readonly [number, number])[] }
class Rim {
  readonly wall: number[] = []; readonly made: number[] = []; readonly index: number[] = []
  /** Places along the brink of the land itself, each with the way out: x, y, and a direction. */
  readonly lip: number[] = []
  private readonly random: () => number; private readonly noise: (x: number, y: number) => number
  constructor(seed: number, private readonly simple: boolean) { this.random = seeded(seed + 411); this.noise = noiseField(seed + 57) }
  private swing(a: number, b: number) { return a + this.random() * (b - a) }
  /** A place on the cliff: metres along it, metres below its lip, and metres in front of it. */
  private spot(face: Face, along: number, deep: number, off: number): Vec {
    const s = ((along % face.long) + face.long) % face.long; let lo = 0, hi = face.many; while (hi - lo > 1) { const m = lo + hi >> 1; if (face.along[m] <= s) lo = m; else hi = m }
    const t = (s - face.along[lo]) / Math.max(1e-6, face.along[hi] - face.along[lo]), on = (k: number): Vec => { const c = face.at[k]; let r = 0; while (r < c.length - 2 && -c[r + 1][1] < deep) r++; const u = Math.max(0, Math.min(1.4, (deep + c[r][1]) / Math.max(.05, c[r][1] - c[r + 1][1]))); return [c[r][0] + (c[r + 1][0] - c[r][0]) * u + face.out[k][0] * off, -deep, c[r][2] + (c[r + 1][2] - c[r][2]) * u + face.out[k][1] * off] }
    const a = on(lo), b = on(hi); return [a[0] + (b[0] - a[0]) * t, -deep, a[2] + (b[2] - a[2]) * t]
  }
  /** Something round along a way. Its ends are closed where they are wide enough to be seen. */
  private strand(way: readonly Vec[], thick: readonly number[], round: number, kind: number, light = .9) {
    if (way.length < 2) return
    const sides = this.simple ? Math.max(3, round - 3) : round
    const { wall, made, index } = this, first = wall.length / 3, turn = this.random() * TAU; let ux = 0, uy = 0, uz = 0, long = 0
    way.forEach((at, k) => {
      const a = way[Math.max(0, k - 1)], b = way[Math.min(way.length - 1, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d, tz = (b[2] - a[2]) / d
      if (!k) { if (Math.abs(ty) > .7) ux = 1; else uy = 1 } else long += Math.hypot(at[0] - way[k - 1][0], at[1] - way[k - 1][1], at[2] - way[k - 1][2])
      const on = ux * tx + uy * ty + uz * tz; ux -= tx * on; uy -= ty * on; uz -= tz * on; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l
      const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux
      for (let s = 0; s < sides; s++) { const e = turn + s / sides * TAU, c = Math.cos(e) * thick[k], q = Math.sin(e) * thick[k]; wall.push(at[0] + ux * c + wx * q, at[1] + uy * c + wy * q, at[2] + uz * c + wz * q); made.push(long, k / (way.length - 1), kind, light) }
      if (k) for (let s = 0; s < sides; s++) { const p = first + (k - 1) * sides + s, q = first + (k - 1) * sides + (s + 1) % sides; index.push(p, q, p + sides, q, q + sides, p + sides) }
    })
    for (const end of [0, way.length - 1]) if (thick[end] > .1) for (let s = 2; s < sides; s++) index.push(first + end * sides, first + end * sides + (end ? s : s - 1), first + end * sides + (end ? s - 1 : s))
  }
  /** What has been built on a cliff, has grown there or has come out of the rock, as this land has it. */
  dress(face: Face, theme: Theme) {
    const { random } = this, each = (every: number, work: (at: number) => void) => { for (let k = 0, n = Math.round(face.long / every); k < n; k++) work((k + random() * .8) * every) }
    if (theme === 'port') {
      // Pipes follow the brink, held by collars, and dive back into the wall; cables hang between them.
      each(31, at => { const long = Math.min(face.long * .7, this.swing(9, 25)), deep = this.swing(1.3, 1.9), many = random() < .55 ? 2 : 1; for (let q = 0; q < many; q++) {
        const r = q ? .12 : this.swing(.17, .27), low = deep + q * .62, off = r + .34, way: Vec[] = [this.spot(face, at, low + 3.2, -.3), this.spot(face, at, low + 2.6, off)], thick = [r, r], n = Math.round(long / 1.3)
        for (let k = 0; k <= n; k++) { const s = at + long * k / n, p = this.spot(face, s, low, off); if (k % 4 === 2) { for (const [e, w] of [[-.16, 1], [-.15, 1.42], [.15, 1.42], [.16, 1]] as const) { way.push(this.spot(face, s + e, low, off)); thick.push(r * w) } } else { way.push(p); thick.push(r) } }
        way.push(this.spot(face, at + long, low + 2.6, off), this.spot(face, at + long, low + 3.2, -.3)); thick.push(r, r); this.strand(way, thick, 7, GROWN)
      } })
      each(23, at => { const r = this.swing(.1, .17), low = this.swing(5, 12); this.strand(Array.from({ length: 6 }, (_, k) => this.spot(face, at, .5 + low * k / 5, .22 + r)), Array(6).fill(r), 6, GROWN) })
      each(17, at => { const long = this.swing(4, 8), sag = this.swing(.8, 2.4), deep = this.swing(.7, 3); this.strand(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return this.spot(face, at + long * t, deep + sag * 4 * t * (1 - t), .3 + .5 * Math.sin(t * Math.PI)) }), Array(9).fill(.055), 4, TIP) })
    } else if (theme === 'grove') {
      // Roots come over the edge, look for a way down, and the last of them hangs in the air.
      const root = (at: number, from: number, long: number, r: number, off: number, forks: number) => {
        const n = Math.max(4, Math.round(long / .8)), way: Vec[] = [], thick: number[] = [], drift = this.swing(-.22, .22), at0 = random() * 90, wind = (t: number) => at + long * t * drift + (this.noise(at0 + t * long * .4, at) - .5) * 2.6 * t
        for (let k = 0; k <= n; k++) { const t = k / n; way.push(this.spot(face, wind(t), from + long * t, off + r * .5 + smooth(.55, 1, t) * .7 + (this.noise(at, at0 + t * long * .7) - .5) * .5 * t)); thick.push(Math.max(.02, r * (1 - t) ** .7 * (.85 + .3 * this.noise(at0, t * long * 1.7)))) }
        this.strand(way, thick, 6, GROWN)
        for (let k = 0; k < forks; k++) { const t = this.swing(.2, .6); root(wind(t), from + long * t, long * this.swing(.3, .6), r * (1 - t) * .65, off, 0) }
      }
      each(4.4, at => root(at, .06, this.swing(2.6, 9.5), this.swing(.12, .34), -.02, random() < .55 ? random() < .4 ? 2 : 1 : 0))
    } else if (theme === 'ice') {
      // Icicles hang in rows wherever water once ran over the lip, the longest in the middle.
      each(7.5, at => { const many = 3 + Math.floor(random() * 6), room = this.swing(.34, .6), longest = this.swing(.7, 3.2), low = random() < .3 ? 2.45 : .2; for (let k = 0; k < many; k++) {
        const t = (k + .5) / many, long = longest * (.25 + .75 * Math.sin(t * Math.PI)) * this.swing(.6, 1), r = .06 + long * .065, s = at + (k - many / 2) * room, off = low > 1 ? .12 : .1 + random() * .12, a = this.spot(face, s, low, off)
        this.strand([a, [a[0], a[1] - long * .22, a[2]], [a[0], a[1] - long * .6, a[2]], [a[0], a[1] - long, a[2]]], [r, r * .86, r * .42, .012], 5, TIP, 1)
      } })
    } else if (theme === 'rift') {
      // Basalt breaks into columns, and some of them still stand after everything in front of them has fallen.
      each(9.5, at => { const many = 3 + Math.floor(random() * 6), high = this.swing(.5, 3.6); for (let k = 0; k < many; k++) {
        const r = this.swing(.38, .62), s = at + (k - many / 2) * .86, from = high + Math.abs(k - many / 2) * this.swing(.2, .7) + random() * .7, to = from + this.swing(3.5, 8), off = this.swing(.05, .35), a = this.spot(face, s, from, off), b = this.spot(face, s, to, -.35)
        this.strand([[a[0], a[1], a[2]], [a[0] * .6 + b[0] * .4, (a[1] + b[1]) / 2, a[2] * .6 + b[2] * .4], b], [r, r * 1.02, r], 6, GROWN)
      } })
    } else if (theme === 'dune') {
      // Something great lay down here long before there was any land around it.
      each(37, at => { const many = 4 + Math.floor(random() * 4), deep = this.swing(.9, 3.4), size = this.swing(.8, 1.5); for (let k = 0; k < many; k++) {
        const s = at + k * 1.25 * size, bow = size * (1 - Math.abs((k + .5) / many - .45) * .9) * this.swing(.85, 1.05), n = 8
        this.strand(Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return this.spot(face, s + t * .5, deep + bow * (t * 3 + .3 * Math.sin(t * 3)), Math.sin(Math.min(1, t * 1.12) * 2.75) * 1.9 * bow - .2) }), Array.from({ length: n + 1 }, (_, q) => Math.max(.02, .19 * size * (1 - (q / n) ** 2 * .85))), 6, GROWN)
      } })
    } else {
      // Weed hangs down in tufts, and tubes grow where the light still reaches.
      each(8.5, at => { const many = 4 + Math.floor(random() * 6); for (let k = 0; k < many; k++) { const long = this.swing(1.2, 6.5), s = at + this.swing(-1.3, 1.3), from = this.swing(.05, 1), n = 7, bend = random() * 60; this.strand(Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return this.spot(face, s + (this.noise(bend, t * 2.2) - .5) * 1.4 * t, from + long * t, .12 + (this.noise(bend + 9, t * 2.4) - .3) * .9 * t) }), Array.from({ length: n + 1 }, (_, q) => .075 * (1 - q / n) + .018), 4, GROWN) } })
      each(13, at => { const many = 3 + Math.floor(random() * 4), deep = this.swing(1.1, 4.5); for (let k = 0; k < many; k++) { const a = this.spot(face, at + this.swing(-.9, .9), deep + this.swing(-.5, .5), -.1), b = this.spot(face, at + this.swing(-.9, .9), deep, .55), long = this.swing(.5, 1.3), r = this.swing(.1, .2); this.strand([a, [b[0], b[1], b[2]], [b[0], b[1] + long, b[2]]], [r * .7, r * .9, r * 1.15], 7, TIP) } })
    }
  }
  /** A piece that has broken off and hangs in the void: flat on top, with cliffs of its own that end in a point. */
  island({ x, y, high, r }: Island, theme: Theme) {
    const { wall, made, index } = this, n = Math.max(12, Math.min(26, Math.round(r * 2.4))), tall = r * this.swing(1.5, 2.2), at0 = this.random() * 80, face: Face = { many: n, long: 0, along: [], at: [], out: [] }
    const rows = [[0, 1, 0, 1], [.03, 1.03, .05, 1], [.12, .95, .1, .9], [.19, 1, .1, 1], [.3, .84, .12, .6], [.5, .6, .16, .7], [.74, .34, .16, .55], [1, .05, .05, .4]] as const, first = wall.length / 3
    let px = 0, py = 0
    for (let k = 0; k <= n; k++) {
      const a = k % n / n * TAU, c = Math.cos(a), s = Math.sin(a), own = r * (.66 + .62 * this.noise(at0 + c * 1.4, at0 + s * 1.4)), column: Vec[] = []
      for (const [t, wide, rough, light] of rows) { const q = own * wide + (this.noise(at0 + c * 3 + t * 5, 40 + s * 3) - .5) * 2 * rough * r, p: Vec = [x + c * q + this.noise(at0, t * 3) * t * r * .4, high - tall * t, y + s * q]; column.push(p) ; wall.push(...p); made.push(0, high, ROCK, light) }
      if (k) face.long += Math.hypot(column[0][0] - px, column[0][2] - py); px = column[0][0]; py = column[0][2]
      for (let q = 0; q < rows.length; q++) made[(first + k * rows.length + q) * 4] = face.long
      face.along.push(face.long); face.at.push(column); face.out.push([c, s])
      if (k < n) for (let q = 0; q + 1 < rows.length; q++) { const e = first + k * rows.length + q, g = e + rows.length; index.push(e, g, e + 1, g, g + 1, e + 1) }
    }
    const lid = wall.length / 3; wall.push(x, high + .12, y); made.push(0, high, LID, 1)
    for (let k = 0; k < n; k++) { wall.push(...face.at[k][0]); made.push(1, high, LID, 1) } for (let k = 0; k < n; k++) index.push(lid, lid + 1 + (k + 1) % n, lid + 1 + k)
    // Only what hangs, and not where nobody could tell it from a scratch.
    if (r > 5 && theme !== 'port') { for (const c of face.at) for (let q = 0; q < c.length; q++) c[q] = [c[q][0], c[q][1] - high, c[q][2]]; const from = wall.length; this.dress(face, theme); for (let k = from + 1; k < wall.length; k += 3) wall[k] += high }
  }
}

export const CRAG_UNIFORMS = ['uDark', 'uBase', 'uLight', 'uDust', 'uEmber', 'uCover', 'uLand']
export const CRAG_VERTEX = COMMON + GLARING + 'in vec3 position; in vec4 made; uniform mat4 viewProjection; out vec3 vWorld; out vec4 vMade; void main() { vWorld = position; vMade = made; glared(position); gl_Position = viewProjection * vec4(position, 1.); }'
/** With FADING it is the part of the cliffs that gets lost in the sky. */
export const CRAG = GLARED + LIGHT + SLAB + /* glsl */`
in vec3 vWorld; in vec4 vMade; uniform vec3 uDark, uBase, uLight, uDust, uEmber, uCover; uniform vec4 uLand;
float drawn(float d, float wide, float px) { return smoothstep(max(wide, px), max(wide, px) * .3, abs(d)) * min(1., 1.5 * wide / px); }
vec3 raised(vec3 n, vec3 at, float high) { vec3 a = dFdx(at), b = dFdy(at), u = cross(b, n), w = cross(n, a); float det = dot(a, u); return normalize(abs(det) * n - sign(det) * (dFdx(high) * u + dFdy(high) * w)); }
void main() {
  vec3 p = vWorld, v = normalize(uEye - p), n = normalize(cross(dFdx(p), dFdy(p))); if (dot(n, v) < 0.) n = -n;
  vec3 dark = uDark, base = uBase, light = uLight, dust = uDust, ember = uEmber, cover = uCover, c, glow = vec3(0);
  float kind = vMade.z, deep = kind > 1.5 ? max(0., -p.y) : max(0., vMade.y - p.y), px = length(fwidth(p)) * .7 + 1e-5, near = smoothstep(.17, .05, px), gloss = .12, metal = 0., up = 0., open = vMade.w * mix(1., .5, smoothstep(0., 16., deep));
  vec2 q = vec2(vMade.x, -deep); float wide = noise(p * .31), there = 1.;
  // Nobody has ever seen where it ends: further down there is more and more of the sky behind it.
  #ifdef FADING
  there = 1. - smoothstep(12., 25., deep + (wide - .5) * 5.); if (there <= 0.) discard;
  #endif
  float mid = noise(p * 1.27 + 7.), fine = noise(p * 5.3 + 3.);
  if (kind < .5) {
    #if LAND == 5
    // Steel: beams that carry the deck, plates between them, windows where somebody still lives, and pipes behind the missing ones.
    vec2 bay = vec2(5.6, 3.3), g = q / bay, id = floor(g), f = (fract(g) - .5) * bay, to = bay * .5 - abs(f); float h = hash2(id + 3.1), beam = min(to.x, to.y * 1.15), rib = smoothstep(.3 + px, .3, beam), rust = noise(vec3(q.x * 5.2, q.y * .55, 4.)) * .7 + mid * .3;
    vec2 small = vec2(f.x + bay.x * .5, f.y + bay.y * .5) / vec2(1.4, 1.65), cell = floor(small), e = fract(small); float k = hash2(cell + id * 7.3), seam = max(drawn(min(e.x, 1. - e.x) * 1.4, .02, px), drawn(min(e.y, 1. - e.y) * 1.65, .02, px)), nail = smoothstep(.034 + px * .5, .02, length(vec2(fract(q.x * 2.) - .5, 0) * .5 + vec2(0, beam - .16))) * rib * min(1., .034 / px);
    c = mix(base * (.44 + .34 * k), light * .5, step(.88, k)) * (1. - seam * .6 * near); up = (k - .5) * .05 * smoothstep(.02, .09, min(min(e.x, 1. - e.x), min(e.y, 1. - e.y))) - seam * .02;
    // One bay in seven has lost its plates.
    if (h > .86) { float pipe = fract(f.x * .9 + h * 9.) - .5, body = sqrt(max(0., .2 - pipe * pipe)); c = mix(dark * .35, mix(dark, dust, .45) * (.6 + .5 * mid), step(abs(pipe), .4)) * (.45 + body); up = body * .3 - .2; open *= .6; }
    else {
      vec2 pane = vec2(small.x * 2., small.y * 1.5), at = fract(pane) - .5; float lamp = step(.86, hash2(floor(pane) + id * 3.7)) * step(.7, fract(h * 13.)) * step(1.2, deep), in_ = smoothstep(.25 + px, .25, abs(at.x) * .7) * smoothstep(.2 + px, .2, abs(at.y) * 1.1), frame = smoothstep(.32 + px, .32, abs(at.x) * .7) * smoothstep(.27 + px, .27, abs(at.y) * 1.1);
      float have = step(.5, fract(h * 13.)) * step(1.2, deep); c = mix(c, dark * .5, frame * have * .8); glow = mix(ember, vec3(.8, .7, .55), .4) * in_ * lamp * (.55 + .5 * fine);
    }
    c = mix(c, mix(base, light, .3) * (.62 + .3 * mid), rib); up += rib * .16 + nail * .02; c = mix(c, light * .8, nail * .6);
    c = mix(c, vec3(.12, .052, .02) * (.7 + .6 * fine), smoothstep(.56, .78, rust) * (.75 - .3 * rib)); c *= .7 + .5 * wide; gloss = .42 - .25 * rust; metal = .45 * (1. - smoothstep(.5, .75, rust));
    #elif LAND == 0
    // Basalt: columns side by side, broken across here and there, and fire far behind them.
    float s = q.x / 1.12 + (noise2(vec2(q.x * .06, q.y * .11)) - .5) * 2.4, id = floor(s), f = fract(s) - .5, h = hash(id * 3.1 + 7.), tall = 1.4 + 2.4 * h, across = q.y / tall + h * 9., row = floor(across), g = fract(across), own = hash2(vec2(id, row) + 2.7), post = 1. - 4. * f * f;
    float joint = max(drawn((.5 - abs(f)) * 1.12, .05, px), drawn(min(g, 1. - g) * tall, .035, px)); c = mix(dark * .75, mix(base, light, .25), .12 + .6 * own * (.45 + .55 * post)) * (.7 + .5 * mix(mid, fine, .4 * near)) * (1. - joint * .6); up = post * .13 + own * .16 * smoothstep(0., .1, .5 - abs(f)) * smoothstep(0., .07, min(g, 1. - g)) - joint * .03;
    vec4 w = slab(q / vec2(7.4, 6.2) + (vec2(noise2(q * .4), noise2(q * .4 + 40.)) - .5) * .34); float d = w.x * 6.6 + (fine - .5) * .16, hot = smoothstep(.4, .66, noise2(q * vec2(.07, .1) + 5.)) * smoothstep(1.2, 4.5, deep) * smoothstep(27., 13., deep);
    c *= mix(1., .4, smoothstep(1.2, .1, d) * hot); glow = ember * hot * (smoothstep(.15 + px * .4, .03, d) * (1.5 + .5 * sin(uTime * .7 + q.x * .21)) + exp(-max(0., d) * 2.3) * .13) * (.7 + .6 * mid); gloss = .2;
    #elif LAND == 1
    // A reef that has been lifted out of its water: soft steps, holes everywhere, and light that still runs through it.
    float s = deep * .62 + noise(p * vec3(.11, .22, .11)) * 2.4 + mid * .22, k = floor(s), f = fract(s), h = hash(k * 5.3 + 1.); c = mix(dark, mix(base, light, .35), .12 + .42 * h + .4 * mid) * (.62 + .5 * smoothstep(1., .3, f)); up = smoothstep(0., .25, f) * smoothstep(1.02, .6, f) * .2;
    vec2 pore = q * 2.1 + (vec2(mid, wide) - .5) * 1.4, cell = floor(pore); float r = hash2(cell + 9.), hole = smoothstep(.12 + .24 * r, .05 + .2 * r, length(fract(pore) - .5 - (vec2(r, fract(r * 31.)) - .5) * .4)) * step(.42, r) * near; c *= 1. - hole * .72; up -= hole * .1;
    float moss = smoothstep(.25, -.25, deep - .5 - 2.6 * noise2(vec2(q.x * .55, 3.)) - noise2(vec2(q.x * 3.3, 7.))); c = mix(c, mix(base, light, fine) * vec3(.75, 1.05, .8), moss * .75); up += moss * fine * .1;
    vec4 w = slab(q / 5.4 + (vec2(noise2(q * .45), noise2(q * .45 + 40.)) - .5) * .5); float d = w.x * 5.4 + (fine - .5) * .1, hot = smoothstep(.42, .68, noise2(q * .085 + 5.)) * smoothstep(.8, 3.5, deep) * smoothstep(25., 11., deep); glow = ember * hot * (smoothstep(.09 + px * .4, .02, d) * .75 + exp(-max(0., d) * 2.6) * .07) * (.6 + .4 * sin(uTime * .9 - deep * .6 + w.w * 6.)); gloss = .42;
    #elif LAND == 2
    // Sand that has turned to stone, layer upon layer, worn hollow by the wind, and here and there still running.
    float s = deep * .95 + (noise(p * vec3(.05, .09, .05)) - .5) * 5.5 + mid * .3, k = floor(s), f = fract(s), h = hash(k * 7.7 + 3.), h2 = hash(floor(s * 2.6) + 11.); c = mix(mix(dark * 1.3, base, .35 + .65 * h2), mix(base, dust, .7), smoothstep(.35, .9, h) * .75); c *= (.74 + .42 * fine * near + .2 * mid) * (1. - .45 * drawn(min(f, 1. - f) / .95, .05, px)); float f2 = fract(s * 2.6); up = (h2 * .1 * smoothstep(0., .2, f2) * smoothstep(1., .8, f2) + smoothstep(0., .3, f) * smoothstep(1., .55, f) * .14) * (.6 + .8 * wide);
    vec2 gem = q * vec2(5.5, 8.) + mid * 2.; float r = hash2(floor(gem) + 5.), vein = step(.82, h) * smoothstep(.3, .1, abs(f - .5) + (wide - .5) * .5), cut = smoothstep(.55, .2, abs(fract(gem.x) - .5) + abs(fract(gem.y) - .5)); c = mix(c, ember * .16 + base * .3, vein * .55); glow = ember * vein * (step(.72, r) * cut * (.3 + .5 * fract(r * 17.)) * near + .045) * smoothstep(.8, 3., deep) * smoothstep(24., 12., deep);
    float fall = smoothstep(.6, .78, noise2(vec2(q.x * .55, 3.))) * smoothstep(8.5, .5, deep) * (.55 + .45 * noise2(vec2(q.x * 8., q.y * 1.1 + uTime * 1.5))); c = mix(c, dust * 1.05, fall * .7); up += fall * .06; gloss = .1;
    #elif LAND == 3
    // Old ice: snow on its lip, smooth flutes below, air in layers, and the deeper one looks the bluer it gets.
    float flute = noise(vec3(q.x * 1.25, deep * .13, 3.)), year = noise(vec3(q.x * .05, deep * 1.7 + wide * 3., 9.)); c = mix(mix(dark * 1.5, base * 1.1, flute), light, smoothstep(5.5, .4, deep) * .5 + smoothstep(.62, .85, year) * .32) * (.78 + .34 * mid); up = flute * .42 + year * .05;
    float cap = smoothstep(.22, -.2, deep - .35 - 1.15 * noise2(vec2(q.x * .6, 2.)) - .5 * noise2(vec2(q.x * 3.1, 5.))); vec2 air = q * vec2(3.4, 4.6) + mid; float r = hash2(floor(air)), bubble = smoothstep(.2, .08, length(fract(air) - .5)) * step(.86, r) * near; c = mix(c, cover, max(cap * .9, bubble * .4)); up += cap * (.14 + fine * .06);
    vec4 w = slab(q / 6.8 + (vec2(noise2(q * .33), noise2(q * .33 + 40.)) - .5) * .4); float d = w.x * 6.8 + (fine - .5) * .08, seen = smoothstep(.4, .66, noise2(q * .08 + 5.)) * smoothstep(1., 3.5, deep) * smoothstep(26., 12., deep) * (1. - cap); glow = ember * (seen * (smoothstep(.1 + px * .4, .02, d) * .62 + exp(-max(0., d) * 1.7) * .09) + .035 * flute * smoothstep(1., 4., deep) * smoothstep(20., 9., deep)); gloss = mix(.78, .15, cap);
    #else
    // Earth, with stones in it, held together by whatever grows on top.
    float s = deep * .8 + (noise(p * vec3(.09, .16, .09)) - .5) * 3.4 + mid * .4, h = hash(floor(s) * 5.1 + 2.); vec3 soil = mix(dark * .8 + vec3(.012, .006, .002), cover * .42, .25 + .45 * h + .3 * mid); c = soil * (.66 + .5 * fine); float f = fract(s); up = mid * .1 + h * .06 * smoothstep(0., .15, f) * smoothstep(1., .85, f);
    vec4 w = slab(q / 1.5 + (vec2(mid, wide) - .5) * .5); float stone = step(.74, w.w) * smoothstep(.02, .16, w.x * 1.5); c = mix(c, mix(vec3(.05, .047, .05), dust * .5, fract(w.w * 13.)) * (.7 + .5 * fine), stone * .9); up += stone * .16; gloss += stone * .12;
    float hang = .7 + 2.9 * noise2(vec2(q.x * .42, 1.)) + 1.2 * noise2(vec2(q.x * 2.7, 2.)) + .5 * noise2(vec2(q.x * 9., 3.)), moss = smoothstep(.2, -.2, deep - hang); c = mix(c, mix(base * .8, light, fine * .75 + mid * .2) * (.75 + .35 * smoothstep(hang, 0., deep)), moss * .95); up += moss * (.12 + fine * .12);
    vec4 t = slab(q / 4.6 + (vec2(noise2(q * .5), noise2(q * .5 + 40.)) - .5) * .7); float d = t.x * 4.6 + (fine - .5) * .12, seen = smoothstep(.44, .7, noise2(q * .08 + 5.)) * smoothstep(1.5, 4., deep) * smoothstep(22., 10., deep) * (1. - moss); glow = ember * seen * (smoothstep(.07 + px * .4, .015, d) * .34 + exp(-max(0., d) * 2.4) * .05);
    #endif
    // Dust gathers on whatever is not too steep.
    #if LAND != 3 && LAND != 4
    c = mix(c, dust * .8, max(smoothstep(.5, .85, n.y + (mid - .5) * .7 + (fine - .5) * .3) * .42, smoothstep(.75, .05, deep) * .32) * (.35 + .5 * mid + .4 * fine));
    #else
    c = mix(c, LAND == 3 ? cover : mix(base, light, .3), smoothstep(.5, .85, n.y + (mid - .5) * .8 + (fine - .5) * .4) * (.3 + .4 * mid + .3 * fine));
    #endif
  } else if (kind < 1.5) {
    c = mix(mix(base, dark, .25), cover, smoothstep(.35, .7, wide * .5 + mid * .5) * .7) * (.72 + .4 * fine); c = mix(c, light, smoothstep(.85, 1., vMade.x) * .25); up = mid * .12 + fine * .03; open = 1.;
  } else {
    float s = vMade.x, t = vMade.y; bool tip = kind > 2.5;
    #if LAND == 5
    c = tip ? dark * .4 : mix(mix(dark, dust, .3), light * .8, step(.7, hash(floor(s / 2.6) + 3.))) * (.6 + .5 * mid); c = mix(c, vec3(.12, .052, .02), smoothstep(.55, .8, noise(p * vec3(2.2, 6., 2.2))) * .7); gloss = tip ? .3 : .5; metal = tip ? 0. : .5;
    #elif LAND == 0
    c = mix(dark * .8, mix(base, light, .3), .2 + .6 * mid) * (.7 + .5 * fine); c = mix(c, dust * .7, smoothstep(.6, .95, n.y) * .7); gloss = .22; up = fine * .03;
    #elif LAND == 1
    c = tip ? mix(cover, light, .4) * (.5 + .5 * t) : mix(base * .7, light * vec3(.8, 1.1, .8), fine * .6 + t * .2); gloss = .35;
    #elif LAND == 2
    c = mix(cover, vec3(.72, .62, .48), .55) * (.62 + .45 * noise(vec3(s * .8, mid * 6., 2.))) * (1. - .35 * fine * near); gloss = .22; up = fine * .015;
    #elif LAND == 3
    c = mix(light, cover, .5) * (.75 + .3 * fine); glow = ember * .05 * (1. - t); gloss = .9;
    #else
    float bark = noise(vec3(p.x * 9., p.y * 1.3, p.z * 9.)); c = mix(dark * .7 + vec3(.02, .01, .004), cover * .62, .25 + .55 * bark); c = mix(c, base * .9, smoothstep(.45, .8, n.y * .5 + mid * .6) * .7); up = bark * .035; gloss = .14;
    #endif
  }
  n = raised(n, p, up * near); float shade = shaded(p, n);
  vec3 l = lit(c, n, v, p, open, gloss, metal, shade) + uSkyColor * (pow(1. - max(0., dot(n, v)), 4.) * .12 * open);
  outColor = vec4(whole(hazy(l + glow, p)), there);
}`
