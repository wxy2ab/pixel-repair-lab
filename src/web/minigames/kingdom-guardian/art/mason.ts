// Whatever stands still is built here: towers, halls, walls, houses, trees and rocks. A mason works with the same forge as the
// smith does, but every piece remembers which chunk it belongs to, so that a building can be put up stone by stone, lose its
// roof when it is hit badly, and at last come down in a heap. Everything looks along +x, and the ground is at height 0.
import { EMBER, Forge, GEM, LAMP, METAL, paint, PLAIN, ROCK, TEAM, TONE, type Paint, type Point2, type Vec } from '../../interstellar-defense/art/forge'
import { CLOTH, LEATHER, WOOD } from './wear'

/** Surfaces only buildings and plants have. */
export const STONE = 16, TILE = 17, THATCH = 18, PLASTER = 19, LEAF = 20, BARK = 21, PLANK = 22, PANE = 23, NEEDLE = 24, SAND_ = 25
/** What a joint does. */
export const STILL = 0, HEAD = 1, GUN = 2, SPIN = 3, SAIL = 4, BOB = 5, SWAY = 6, FLAG = 7, PULSE = 8, ARM = 9, PORCH = 10, HANG = 11, FLOAT = 12, PUMP = 13, BOW = 14

export interface Shape {
  position: Float32Array; normal: Int8Array; color: Uint8Array
  /** Joint, surface, gloss, and 1 for whatever is round about its own middle. */
  meta: Uint8Array
  pivot: Float32Array
  /** Middle of the chunk and how big it is. */
  chunk: Float32Array
  index: Uint32Array; tall: number; wide: number
}
interface Piece { from: number; to: number; joint: number; round: number }

export class Mason extends Forge {
  private readonly pieces: Piece[] = []; private readonly joints: { kind: number; pivot: Vec }[] = [{ kind: STILL, pivot: [0, 0, 0] }]
  private depth = 0; private joint = 0
  constructor(far: 0 | 1 | 2, readonly level = 1, readonly calling = 0) { super(far) }
  /** Runs what makes one chunk; whatever is made inside of it belongs to that chunk. */
  one(work: () => void, round = 0) {
    if (this.depth) { work(); return this }
    const from = this.p.length / 3; this.depth++; work(); this.depth--
    if (this.p.length / 3 > from) this.pieces.push({ from, to: this.p.length / 3, joint: this.joint, round })
    return this
  }
  /** Everything inside moves together about one point. */
  moving(kind: number, pivot: Vec, work: () => void) {
    const { frame: f } = this as unknown as { frame: number[] }, before = this.joint
    this.joints.push({ kind, pivot: [f[0] * pivot[0] + f[3] * pivot[1] + f[6] * pivot[2] + f[9], f[1] * pivot[0] + f[4] * pivot[1] + f[7] * pivot[2] + f[10], f[2] * pivot[0] + f[5] * pivot[1] + f[8] * pivot[2] + f[11]] })
    this.joint = this.joints.length - 1; work(); this.joint = before
    return this
  }
  /** From one level on, up to another one, and for one calling: 1, 2, or 3 for whoever has none. */
  when({ from = 0, to = 9, calling = 0 }: { from?: number; to?: number; calling?: number }, work: () => void) { if (this.level >= from && this.level <= to && (!calling || (calling === 3 ? !this.calling : this.calling === calling))) work(); return this }

  override block(...a: Parameters<Forge['block']>) { return this.one(() => { super.block(...a) }) }
  override turned(...a: Parameters<Forge['turned']>) { return this.one(() => { super.turned(...a) }, a[3]?.turn ? 0 : 1) }
  override ball(...a: Parameters<Forge['ball']>) { return this.one(() => { super.ball(...a) }, 1) }
  override bent(...a: Parameters<Forge['bent']>) { return this.one(() => { super.bent(...a) }) }
  override plate(...a: Parameters<Forge['plate']>) { return this.one(() => { super.plate(...a) }) }
  override gem(...a: Parameters<Forge['gem']>) { return this.one(() => { super.gem(...a) }) }
  override rock(...a: Parameters<Forge['rock']>) { return this.one(() => { super.rock(...a) }) }
  override hoop(...a: Parameters<Forge['hoop']>) { return this.one(() => { super.hoop(...a) }) }

  private emitted(points: Vec[], normals: Vec[], triangles: number[], look: Paint, tint?: number[]) { (this as unknown as { emit(p: readonly Vec[], n: readonly Vec[], t: readonly number[], l: Paint, s?: readonly number[]): void }).emit(points, normals, triangles, look, tint) }
  /** A handful of leaves that lies flat on a crown and takes the light as the crown does. `out` is where it looks. */
  sprig(look: Paint, spot: Vec, out: Vec, size: number, seed: number, leaves = 5) {
    return this.one(() => {
      const [ox, oy, oz] = out, d = Math.hypot(oz, ox) || 1, u: Vec = [-oz / d, 0, ox / d], v: Vec = [-oy * ox / d, d, -oy * oz / d], points: Vec[] = [[spot[0] + ox * size * .16, spot[1] + oy * size * .16, spot[2] + oz * size * .16]], normals: Vec[] = [out], triangles: number[] = [], tint = [.82], luck = (k: number) => { const s = Math.sin((seed + k) * 127.1) * 43758.5; return s - Math.floor(s) }, n = leaves * 2, start = luck(0) * 6.283
      for (let k = 0; k < n; k++) {
        const a = start + (k + (luck(k + 9) - .5) * .5) / n * 6.283, tip = k % 2 === 0, r = size * (tip ? .78 + luck(k + 3) * .42 : .4), c = Math.cos(a) * r, s = Math.sin(a) * r, back = tip ? -.22 * size : .02 * size
        points.push([spot[0] + u[0] * c + v[0] * s + ox * back, spot[1] + v[1] * s + oy * back, spot[2] + u[2] * c + v[2] * s + oz * back]); normals.push([ox * .8 + u[0] * c / size * .5, oy * .8 + v[1] * s / size * .5, oz * .8 + u[2] * c / size * .5]); tint.push(tip ? 1.12 : .86)
        triangles.push(0, 1 + (k + 1) % n, 1 + k)
      }
      this.emitted(points, normals, triangles, look, tint)
    }, 2)
  }
  /** A bough with its needles, or the leaf of a palm: it reaches out from its root and hangs down towards its tip. */
  frond(look: Paint, root: Vec, turn: number, long: number, wide: number, { rise = .1, fall = .5, teeth = 5, seed = 0 }: { rise?: number; fall?: number; teeth?: number; seed?: number } = {}) {
    return this.one(() => {
      const c = Math.cos(turn), s = Math.sin(turn), points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], tint: number[] = [], put = (x: number, z: number, y: number, t: number, lean: number) => { points.push([root[0] + c * x - s * z, root[1] + y, root[2] + s * x + c * z]); const nx = .35 * t, ny = 1, nz = lean * .5, d = Math.hypot(nx, ny, nz); normals.push([(c * nx - s * nz) / d, ny / d, (s * nx + c * nz) / d]); tint.push(.72 + t * .5); return points.length - 1 }
      const high = (t: number) => rise * Math.sin(t * 2.4) - fall * t * t
      let mid = put(0, 0, 0, 0, 0)
      for (let k = 1; k <= teeth; k++) {
        const t = k / teeth, x = long * t, next = put(x, 0, high(t), t, 0), w = wide * Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI) * .5 + (k === teeth ? 0 : wide * .1), jag = .8 + Math.abs(Math.sin(k * 4.7 + seed)) * .4
        for (const side of [-1, 1]) { const tip = put(x + long / teeth * .42, side * w * jag, high(t) - w * .28, t * .9, side), inner = put(x - long / teeth * .35, side * w * .52, high(t) - w * .1, t * .7, side); if (side > 0) triangles.push(mid, inner, next, inner, tip, next); else triangles.push(mid, next, inner, inner, next, tip) }
        mid = next
      }
      // Seen from below as well.
      const many = points.length; for (let k = 0; k < many; k++) { points.push(points[k]); const [x, y, z] = normals[k]; normals.push([x * .6, -y * .3, z * .6]); tint.push(tint[k] * .66) }
      for (let k = triangles.length - 3; k >= 0; k -= 3) triangles.push(triangles[k] + many, triangles[k + 1] + many, triangles[k + 2] + many)
      // Which of the two copies looks up depends on how the corners run.
      const [i, j, l] = triangles, a = points[i], b = points[j], e = points[l], up = (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]), half = triangles.length / 2
      for (let k = up > 0 ? half : 0; k < (up > 0 ? half * 2 : half); k += 3) { const t = triangles[k + 1]; triangles[k + 1] = triangles[k + 2]; triangles[k + 2] = t }
      this.emitted(points, normals, triangles, look, tint)
    }, 2)
  }
  /** The same thing at even steps around the middle. */
  around(n: number, r: number, work: (k: number, turn: number) => void, turn = 0) { for (let k = 0; k < n; k++) { const a = turn + k / n * Math.PI * 2; this.at([Math.cos(a) * r, 0, Math.sin(a) * r], [a, 0, 0], () => work(k, a)) } return this }

  shape(): Shape {
    const { position, normal, color, meta, index } = this.finish((_, x, y, z) => [x, y, z]), many = position.length / 3, pivot = new Float32Array(many * 3), chunk = new Float32Array(many * 4)
    let tall = 0, wide = 0
    for (const { from, to, joint, round } of this.pieces) {
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], { kind, pivot: about } = this.joints[joint]
      for (let k = from; k < to; k++) for (let q = 0; q < 3; q++) { const v = position[k * 3 + q]; if (v < low[q]) low[q] = v; if (v > high[q]) high[q] = v }
      const middle = low.map((v, q) => (v + high[q]) / 2), size = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2])
      tall = Math.max(tall, high[1]); wide = Math.max(wide, high[0], high[2], -low[0], -low[2])
      for (let k = from; k < to; k++) { pivot.set(about, k * 3); chunk.set([middle[0], middle[1], middle[2], size], k * 4); meta[k * 4] = kind; meta[k * 4 + 3] = round }
    }
    return { position, normal, color, meta, pivot, chunk, index, tall, wide }
  }
}

// ---- what everything is made of ------------------------------------------------------------------------
export const stone = (c: number, to?: number) => paint(c, STONE, .22, to), rubble = (c: number, to?: number) => paint(c, ROCK, .2, to), tile = (c: number, to?: number) => paint(c, TILE, .3, to), plank = (c: number, to?: number) => paint(c, PLANK, .2, to)
export const timber = (c: number, to?: number) => paint(c, WOOD, .22, to), metal = (c: number, gloss = .6) => paint(c, METAL, gloss), cloth = (c: number, to?: number) => paint(c, CLOTH, .1, to), team = (c = 0xffffff) => paint(c, TEAM, .14), glow = (c: number) => paint(c, LAMP, 0), pane = (c = 0xffc873) => paint(c, PANE, 0), gem = (c: number, to?: number) => paint(c, GEM, .92, to), leaf = (c: number, to?: number) => paint(c, LEAF, .15, to), bark = (c: number, to?: number) => paint(c, BARK, .1, to), hide = (c: number) => paint(c, LEATHER, .25), ember = (c: number) => paint(c, EMBER, 0), tone = (c = 0xffffff) => paint(c, TONE, 0), plain = (c: number, gloss = .3, to?: number) => paint(c, PLAIN, gloss, to)
export const ASHLAR = stone(0xc4bba6), GREY = stone(0x9d998f), SLATE = stone(0x716f74), MARBLE = plain(0xcfc6b2, .4), PLINTH = stone(0x857f74), LIME = paint(0xe5dac0, PLASTER, .1), OCHRE = paint(0xd8bd8a, PLASTER, .1)
export const BLUE = tile(0x4a6188), SHINGLE = tile(0x5b6478), BROWN = tile(0x7a5640), GREEN = tile(0x566b5a), VIOLET = tile(0x5c5078), RED = tile(0x8a5647), STRAW = paint(0xa98e58, THATCH, .1)
export const OAK = timber(0x7a5232), DARK_OAK = timber(0x553820), PALE_OAK = timber(0xa9804f), BOARDS = plank(0x8a6038), PALE_BOARDS = plank(0xb08a58), DARK_BOARDS = plank(0x5f4128)
export const IRON = metal(0x6d707b, .45), STEEL = metal(0xb4c0cd, .6), BLACK = metal(0x46464f, .4), GOLD = metal(0xe2ab3e, .66), BRASS = metal(0xb58a42, .55), BRONZE = metal(0x96683c, .5), COPPER = metal(0xb0693f, .55)
export const ROPE = cloth(0xb99b68), LINEN = cloth(0xe4d8bc), HAY = paint(0xb89b5c, THATCH, .1), WINDOW = pane()

// ---- what buildings are put together from --------------------------------------------------------------
/** A round piece of masonry: a foot that spreads a little, courses that stand out, and a corbelled rim if there is a platform on top. */
export function drum(f: Mason, look: Paint, [r0, r1]: Point2, [y0, y1]: Point2, { foot = 0, rim = 0, bands = [], trim = look, round = 18 }: { foot?: number; rim?: number; bands?: readonly number[]; trim?: Paint; round?: number } = {}) {
  if (foot) f.turned(trim, [0, 0, 0], [[r0 + foot, y0], [r0 + foot * .94, y0 + .26], [r0 + foot * .35, y0 + .44], [r0 - .03, y0 + .5]], { round, crease: .5 })
  f.turned(look, [0, 0, 0], [[r0, y0], [(r0 + r1) / 2 - .02, (y0 + y1) / 2], [r1, y1]], { round })
  for (const t of bands) { const r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t; f.turned(trim, [0, 0, 0], [[r - .02, y - .07], [r + .06, y - .05], [r + .06, y + .05], [r - .02, y + .07]], { round }) }
  if (rim) {
    f.turned(trim, [0, 0, 0], [[r1 - .02, y1 - .42], [r1 + rim * .45, y1 - .24], [r1 + rim, y1 - .1], [r1 + rim, y1], [0, y1]], { round, crease: .5 })
    f.fine(() => { f.around(Math.round(r1 * 9), r1 + rim * .5, () => { f.block(trim, [0, y1 - .24, 0], [rim * .85, .2, .13], { edge: .2 }) }) })
  }
}
/** Merlons on a round rim, and the low wall between them. */
export function crown(f: Mason, look: Paint, r: number, y: number, { n = 9, tall = .36, thick = .17, low = .16, round = 18 }: { n?: number; tall?: number; thick?: number; low?: number; round?: number } = {}) {
  f.turned(look, [0, 0, 0], [[r - thick, y], [r, y], [r, y + low], [r - thick, y + low], [r - thick, y]], { round, crease: .5 })
  f.around(n, r - thick / 2, () => { f.block(look, [0, y + low + (tall - low) / 2 - .01, 0], [thick * 1.06, tall - low, r * 3.5 / n], { edge: .14 }) })
}
/** The same along a straight piece of wall that runs along z. */
export function battlement(f: Mason, look: Paint, [x, y, z]: Vec, long: number, { tall = .36, thick = .18, low = .15 }: { tall?: number; thick?: number; low?: number } = {}) {
  const n = Math.max(2, Math.round(long / .52)), step = long / n
  f.block(look, [x, y + low / 2, z], [thick, low, long], { edge: .1 })
  for (let k = 0; k < n; k++) f.block(look, [x, y + low + (tall - low) / 2, z + (k - (n - 1) / 2) * step], [thick * 1.05, tall - low, step * .58], { edge: .14 })
}
/** A pointed roof with eaves that turn up a little, and something golden on its tip. */
export function spire(f: Mason, look: Paint, y: number, r: number, tall: number, { round = 14, tip = GOLD, under = DARK_OAK, bulge = 0 }: { round?: number; tip?: Paint; under?: Paint; bulge?: number } = {}) {
  f.turned(look, [0, y, 0], [[r, 0], [r * .8, tall * .14], [r * (.44 + bulge), tall * .5], [r * .16, tall * .84], [.03, tall]], { round, crease: 1.2 })
  f.turned(under, [0, y, 0], [[r * .72, -.05], [r * 1.015, -.04], [r * 1.015, .035], [r * .9, .06]], { round, crease: .5 })
  f.turned(tip, [0, y + tall - .06, 0], [[.06, 0], [.075, .05], [.03, .1], [.055, .18], [.02, .25], [0, .42]], { round: 8, crease: 2 })
}
/** A roof with two slopes; its ridge runs along x. `y` is where the walls end. */
export function gable(f: Mason, look: Paint, [x, y, z]: Vec, [long, wide, tall]: Vec, { over = .22, thick = .11, wall, beam = DARK_OAK, yaw = 0 }: { over?: number; thick?: number; wall?: Paint; beam?: Paint; yaw?: number } = {}) {
  f.at([x, y, z], [yaw, 0, 0], () => {
    const run = wide / 2, slope = Math.atan2(tall, run), length = Math.hypot(run, tall) + over, drop = over * Math.sin(slope)
    for (const s of [-1, 1]) f.block(look, [0, (tall - drop) / 2 + thick * .5, s * (run + over * Math.cos(slope)) / 2], [long + over * 2, thick, length], { edge: .08, turn: [0, 0, s * slope] })
    f.block(beam, [0, tall + thick * .9, 0], [long + over * 2.3, .1, .13], { edge: .25 })
    if (wall) for (const s of [-1, 1]) f.at([s * (long / 2 - .03), 0, 0], [s > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0], () => { f.plate(wall, [0, 0, 0], [[-run, -.02], [run, -.02], [0, tall]], .1) })
    // Boards along the edges of the gable, crossed at the top.
    f.middle(() => { for (const s of [-1, 1]) for (const q of [-1, 1]) f.block(beam, [s * (long / 2 + over), (tall - drop) / 2 + thick * .3, q * (run + over * Math.cos(slope)) / 2], [.07, .13, length + .12], { edge: .2, turn: [0, 0, q * slope] }) })
  })
}
/** Four slopes that meet in a ridge or a point. */
export function hipped(f: Mason, look: Paint, [x, y, z]: Vec, [long, wide, tall]: Vec, { over = .22, ridge = .35, beam = DARK_OAK }: { over?: number; ridge?: number; beam?: Paint } = {}) {
  f.block(look, [x, y + tall / 2, z], [long + over * 2, tall, wide + over * 2], { edge: .04, taper: [ridge, .05] })
  f.block(beam, [x, y - .03, z], [long + over * 1.9, .09, wide + over * 1.9], { edge: .1 })
  f.block(beam, [x, y + tall, z], [(long + over * 2) * ridge + .12, .1, .14], { edge: .25 })
}
/** Beams set into plaster: a wall that looks ahead, seen from outside; `wide` runs along z. */
export function framed(f: Mason, wall: Paint, [x, y, z]: Vec, [deep, tall, wide]: Vec, { beam = DARK_OAK, yaw = 0, bays = 3, cross = true }: { beam?: Paint; yaw?: number; bays?: number; cross?: boolean } = {}) {
  f.at([x, y, z], [yaw, 0, 0], () => {
    f.block(wall, [0, tall / 2, 0], [deep, tall, wide], { edge: .02 })
    f.middle(() => {
      for (const s of [-1, 1]) for (const h of [.04, tall - .05]) f.block(beam, [s * deep / 2, h, 0], [.09, .11, wide + .06], { edge: .15 })
      for (let k = 0; k <= bays; k++) for (const s of [-1, 1]) f.block(beam, [s * deep / 2, tall / 2, (k / bays - .5) * wide], [.09, tall, .1], { edge: .15 })
      if (cross) for (const s of [-1, 1]) for (const k of [0, bays - 1]) { const step = wide / bays, a = Math.atan2(tall * .86, step * .9); f.block(beam, [s * (deep / 2 + .005), tall / 2, ((k + .5) / bays - .5) * wide], [.07, .08, Math.hypot(tall * .86, step * .86)], { edge: .15, turn: [0, 0, (k ? 1 : -1) * a] }) }
    })
  })
}
/** A window in a wall that looks along `yaw`; the light behind it flickers. */
export function window(f: Mason, spot: Vec, yaw: number, w = .26, h = .4, { arch = false, frame = DARK_OAK, shutters, bars = true }: { arch?: boolean; frame?: Paint; shutters?: Paint; bars?: boolean } = {}) {
  f.at(spot, [yaw, 0, 0], () => f.one(() => {
    f.block(WINDOW, [.012, h / 2, 0], [.05, h, w], { edge: 0 })
    f.middle(() => {
      if (arch) f.hoop(frame, [.03, h, 0], w / 2 + .02, .035, { turn: [0, 0, Math.PI / 2], from: .5, to: 1, round: 14 })
      else f.block(frame, [.03, h + .025, 0], [.08, .06, w + .1], { edge: .2 })
      f.block(frame, [.04, -.03, 0], [.12, .06, w + .14], { edge: .2 })
      for (const s of [-1, 1]) f.block(frame, [.03, h / 2, s * (w / 2 + .02)], [.07, h, .05], { edge: .2 })
      if (bars) { f.block(frame, [.04, h * .5, 0], [.03, .025, w]); f.block(frame, [.04, h / 2, 0], [.03, h, .025]) }
      if (shutters) for (const s of [-1, 1]) f.block(shutters, [.045, h / 2, s * (w * .78 + .04)], [.035, h * 1.02, w * .5], { edge: .15 })
    })
  }))
}
/** A gate or door in a wall that looks along `yaw`. */
export function door(f: Mason, spot: Vec, yaw: number, w = .7, h = 1.1, { frame = GREY, leaf: wood = DARK_BOARDS, open = 0, bands = IRON }: { frame?: Paint; leaf?: Paint; open?: number; bands?: Paint } = {}) {
  f.at(spot, [yaw, 0, 0], () => {
    f.one(() => {
      for (const s of [-1, 1]) f.block(frame, [.03, h / 2, s * (w / 2 + .07)], [.2, h, .15], { edge: .12 })
      f.hoop(frame, [.03, h, 0], w / 2 + .07, .085, { turn: [0, 0, Math.PI / 2], from: .5, to: 1, round: 16 })
      f.block(plain(0x16120f, .05), [-.03, h / 2 + w * .1, 0], [.06, h + w * .2, w], { edge: 0 })
      f.block(frame, [.12, .03, 0], [.34, .07, w + .36], { edge: .2 })
    })
    for (const s of [-1, 1]) f.at([.02, 0, s * w / 2], [s * open, 0, 0], () => f.one(() => {
      f.block(wood, [0, h / 2 + .02, -s * w / 4], [.06, h, w / 2 - .02], { edge: .1 })
      f.ball(wood, [0, h, -s * w / 4], [.03, w * .3, w / 4 - .01], { from: .5 })
      f.middle(() => { for (const y of [.22, .78]) f.block(bands, [.035, h * y, -s * w / 4], [.022, .06, w / 2 - .06], { edge: .2 }) })
      f.fine(() => { f.hoop(bands, [.05, h * .5, -s * w * .42], .045, .012, { turn: [0, 0, Math.PI / 2], round: 10 }) })
    }))
  })
}
/** A cloth that hangs down a wall, with a sign on it. */
export function banner(f: Mason, spot: Vec, yaw: number, w: number, h: number, look: Paint = team(), sign: Paint | null = GOLD, trim: Paint | null = GOLD) {
  f.at(spot, [yaw, 0, 0], () => f.moving(HANG, [0, 0, 0], () => f.one(() => {
    const n = f.far ? 1 : 3
    for (let k = 0; k < n; k++) f.at([0, -h * k / n, 0], [-Math.PI / 2, 0, 0], () => { const y = -h / n; f.plate(look, [0, 0, 0], k === n - 1 ? [[-w / 2, 0], [w / 2, 0], [w / 2, y * .8], [0, y * 1.25], [-w / 2, y * .8]] : [[-w / 2, 0], [w / 2, 0], [w / 2, y], [-w / 2, y]], .025, { edge: 0 }) })
    if (sign) f.middle(() => { f.gem(sign, [.02, -h * .62, 0], w * .2, h * .3, { sides: 4, tip: .5, foot: .5, wide: 1.6 }) })
    if (trim) { f.rod(trim, [.01, .02, -w * .6], .028, .028, w * 1.2, { round: 6, turn: [Math.PI / 2, -Math.PI / 2, 0] }); f.fine(() => { for (const s of [-1, 1]) f.ball(trim, [.01, .02, s * w * .62], [.045, .045, .045], { round: 6 }) }) }
  })))
}
/** A pole with a flag that flies in the wind. */
export function flag(f: Mason, [x, y, z]: Vec, tall: number, { look = team(), long = .85, high = .46, pole = PALE_OAK, tip = GOLD, tails = true }: { look?: Paint; long?: number; high?: number; pole?: Paint; tip?: Paint; tails?: boolean } = {}) {
  f.rod(pole, [x, y, z], .035, .025, tall, { round: 6 }); f.ball(tip, [x, y + tall + .03, z], [.05, .06, .05], { round: 7 })
  f.moving(FLAG, [x, y + tall - .06, z], () => f.one(() => {
    const n = f.far > 1 ? 1 : f.far ? 3 : 7, top = y + tall - .05
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, h0 = high * (1 - a * .22), h1 = high * (1 - b * .22), last = tails && k === n - 1
      f.plate(look, [x, top, z], last ? [[a * long, 0], [b * long * 1.06, -h1 * .06], [(a * .6 + b * .4) * long, -h1 * .5], [b * long * 1.06, -h1], [a * long, -h0]] : [[a * long, 0], [b * long, 0], [b * long, -h1], [a * long, -h0]], .018, { edge: 0 })
    }
  }))
}

// ---- things that lie about -------------------------------------------------------------------------------
export function barrel(f: Mason, [x, y, z]: Vec, r = .2, h = .5, look = OAK, hoops = IRON, turn?: Vec) {
  f.at([x, y, z], turn ?? [0, 0, 0], () => f.one(() => {
    f.turned(look, [0, 0, 0], [[0, .02], [r * .82, 0], [r, h * .35], [r, h * .65], [r * .82, h], [r * .74, h], [r * .74, h - .04], [0, h - .04]], { round: 12, crease: .5 })
    f.middle(() => { for (const t of [.17, .83]) f.turned(hoops, [0, h * t, 0], [[r * .9, -.03], [r * .97, -.025], [r * .97, .025], [r * .9, .03]], { round: 12 }) })
  }, 1))
}
export function crate(f: Mason, [x, y, z]: Vec, s = .42, yaw = 0, look = PALE_BOARDS) {
  f.at([x, y, z], [yaw, 0, 0], () => f.one(() => {
    f.block(look, [0, s / 2, 0], [s, s, s], { edge: .03 })
    f.middle(() => { for (const u of [-1, 1]) for (const v of [-1, 1]) { f.block(OAK, [u * s / 2, s / 2, v * s / 2], [.06, s * 1.02, .06], { edge: .2 }); f.block(OAK, [0, u * s * .47 + s / 2, v * s / 2], [s, .06, .05], { edge: .2 }); f.block(OAK, [v * s / 2, u * s * .47 + s / 2, 0], [.05, .06, s], { edge: .2 }) } })
  }))
}
export const sack = (f: Mason, [x, y, z]: Vec, s = .22, look = LINEN) => { f.one(() => { f.ball(look, [x, y + s * .72, z], [s, s * .82, s * .9], { round: 9 }); f.rod(look, [x, y + s * 1.35, z], s * .28, s * .4, s * .35, { round: 7 }) }) }
/** A cannon ball, or a heap of them. */
export const balls = (f: Mason, [x, y, z]: Vec, r = .12, look = BLACK, many = true) => { f.one(() => { for (const [a, b, c] of many ? [[-1, 0, -.58], [1, 0, -.58], [0, 0, 1.15], [0, 1.6, 0]] : [[0, 0, 0]]) f.ball(look, [x + a * r, y + r + b * r, z + c * r], [r, r, r], { round: 9 }) }) }
/** A fire in an iron basket on three legs. */
export function brazier(f: Mason, [x, y, z]: Vec, s = 1, look = IRON) {
  f.at([x, y, z], () => {
    f.one(() => { f.around(3, .15 * s, () => { f.bent(look, [[0, .5 * s, 0], [-.03 * s, .25 * s, 0], [.09 * s, 0, 0]], .022 * s, { round: 5 }) }); f.turned(look, [0, .46 * s, 0], [[.05 * s, 0], [.17 * s, .06 * s], [.22 * s, .2 * s], [.18 * s, .2 * s], [.13 * s, .08 * s]], { round: 10 }) })
    f.ball(ember(0xff8a34), [0, .6 * s, 0], [.17 * s, .1 * s, .17 * s], { round: 9 })
    f.moving(PULSE, [0, .62 * s, 0], () => { f.turned(glow(0xffa23c), [0, .6 * s, 0], [[.12 * s, 0], [.13 * s, .08 * s], [.06 * s, .22 * s], [0, .38 * s]], { round: 7 }) })
  })
}
/** A torch in a holder on a wall. */
export const torch = (f: Mason, spot: Vec, yaw = 0) => { f.at(spot, [yaw, 0, 0], () => { f.one(() => { f.rod(DARK_OAK, [.06, -.14, 0], .025, .035, .3, { round: 6, turn: [0, -.3, 0] }); f.hoop(IRON, [.09, .02, 0], .05, .014, { round: 8 }) }); f.moving(PULSE, [.13, .16, 0], () => { f.turned(glow(0xffa23c), [.135, .14, 0], [[.045, 0], [.055, .05], [.02, .13], [0, .2]], { round: 6 }) }) }) }
/** A wheel that stands upright and turns about an axle along z. */
export function wheel(f: Mason, [x, y, z]: Vec, r: number, { thick = .08, spokes = 8, rim = OAK, tyre = IRON }: { thick?: number; spokes?: number; rim?: Paint; tyre?: Paint } = {}) {
  f.at([x, y, z], [0, 0, Math.PI / 2], () => f.one(() => {
    f.hoop(rim, [0, 0, 0], r * .9, r * .1, { round: 18, tall: thick / r / .2 }); f.fine(() => { f.turned(tyre, [0, 0, 0], [[r * .96, -thick / 2], [r * 1.02, -thick / 2], [r * 1.02, thick / 2], [r * .96, thick / 2]], { round: 18 }) })
    f.rod(rim, [0, -thick * .8, 0], r * .17, r * .17, thick * 1.6, { round: 9 }); f.around(spokes, r * .5, () => { f.block(rim, [0, 0, 0], [r * .74, thick * .5, r * .1], { edge: .2 }) })
  }))
}
/** A wheel with teeth, lying flat unless it is turned. */
export const cog = (f: Mason, spot: Vec, r: number, look: Paint, { n = 10, thick = .1, turn = [0, 0, 0] as Vec }: { n?: number; thick?: number; turn?: Vec } = {}) => { f.at(spot, turn, () => f.one(() => { f.hoop(look, [0, 0, 0], r * .72, r * .2, { round: 18, tall: thick / r / .4 }); f.rod(look, [0, -thick / 2, 0], r * .2, r * .2, thick, { round: 8 }); f.around(4, r * .4, () => { f.block(look, [0, 0, 0], [r * .5, thick * .7, r * .14]) }); f.around(n, r * .98, () => { f.block(look, [0, 0, 0], [r * .22, thick, r * .22], { edge: .15, taper: [.8, 1] }) }) })) }
/** Planks nailed to two rails, along z. */
export function palings(f: Mason, [x, y, z]: Vec, long: number, tall: number, { n = Math.round(long / .3), look = BOARDS, rail = DARK_OAK, seed = 1 }: { n?: number; look?: Paint; rail?: Paint; seed?: number } = {}) {
  for (let k = 0; k < n; k++) { const s = Math.sin(k * 7.3 + seed * 3) * .5 + .5, h = tall * (.88 + s * .18); f.plate(look, [x, y, z + (k - (n - 1) / 2) * long / n], [[-long / n * .43, 0], [long / n * .43, 0], [long / n * .43, h], [0, h + long / n * .5], [-long / n * .43, h]], .06, { turn: [Math.PI / 2, 0, 0] }) }
  for (const h of [.3, .74]) f.block(rail, [x - .06, y + tall * h, z], [.06, .09, long], { edge: .2 })
}
/** A pile of stones around the foot of something, so that it grows out of the ground. */
export const footing = (f: Mason, r: number, n: number, look: Paint, seed = 1, size = .22) => { f.around(n, r, k => { const s = size * (.6 + .8 * (Math.sin(k * 5.1 + seed) * .5 + .5)); f.rock(look, [Math.sin(k * 3.7 + seed) * .08, s * .3, 0], [s, s * .75, s * 1.1], k + seed * 7, { fine: 0 }) }) }
