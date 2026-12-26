// The masons' lodge: what castles, walls and gates are built of, on top of what the builders' yard of the towers knows. Lengths are
// metres; x looks out of the gate, z to the right of whoever stands in it.
import type { Model } from '../../scene/cast'
import { gadget, kick } from '../gadget'
import type { Skin, TowerKin } from '../kin'
import type { CastleMaker } from '../roster'
import { chance, LEAF, Smith } from '../smith'
import { puff } from '../wild'
import { AHEAD, arch, bark, blend, calm, type Colours, FACING, type Level, PI, type Paint, type Point2, prism, shade, star, steel, sway, type Vec, w, Yard } from './toweryard'

export { AHEAD, arch, bark, blend, calm, type Colours, FACING, kick, PI, type Paint, type Point2, prism, shade, star, steel, sway, type Vec, w }
export type Spot2 = readonly [x: number, z: number]
/** Half its length ahead, half its width, and how high that is. */
export type Ring = readonly [ahead: number, aside: number, up: number]
/** The kingdom's colours, as wind and rain leave them. */
export const SLATE_BLUE = 0x535f70, CLOTH_BLUE = 0x55647c, RED_TILE = 0x855e4c, LEAD = 0x5f656d, FIELDSTONE = 0x9c927f
export const lead = w.iron(LEAD), hay = w.thatch(0xb89a58), linen = w.silk(0xd9ceb4), dirt = w.rock(0x6f6353), cord = w.plain(0x9d8b68), water = w.ice(0x4f7480), gravel = w.rock(0x8a7f6c),
  // Out of doors the sky makes everything dark blue, so iron and shadows have to be warm ones.
  soot = w.matt(0x1e1a17), iron = w.iron(0x4c4844), blackened = w.iron(0x3a3633), bronze = w.metal(0x8d7a58), charred = w.pole(0x342e2a)
/** Leaves with a ragged outline. */
export const leaves = (c: number, to = shade(c, 1.45)): Paint => ({ c, kind: LEAF, gloss: .45, to })
export const IVY = 0x45532f, HEDGE = 0x4a5835

/** Boxes on top of one another, each as long and as wide as its ring says. */
export function stack(f: Smith, look: Paint, spot: Vec, rings: readonly Ring[], { turn = 0, cap = true }: { turn?: number; cap?: boolean } = {}) {
  const p: Vec[] = [], n: Vec[] = [], t: number[] = [], quad = (a: Vec, b: Vec, c: Vec, d: Vec, m: Vec) => { const at = p.length; p.push(a, b, c, d); n.push(m, m, m, m); t.push(at, at + 1, at + 2, at, at + 2, at + 3) }
  for (let j = 1; j < rings.length; j++) {
    const [x0, z0, y0] = rings[j - 1], [x1, z1, y1] = rings[j], dy = y1 - y0, lx = Math.hypot(dy, x1 - x0), lz = Math.hypot(dy, z1 - z0)
    if (lx > 1e-5) for (const s of [1, -1]) quad([x0 * s, y0, -z0 * s], [x1 * s, y1, -z1 * s], [x1 * s, y1, z1 * s], [x0 * s, y0, z0 * s], [dy / lx * s, (x0 - x1) / lx, 0])
    if (lz > 1e-5) for (const s of [1, -1]) quad([x0 * s, y0, z0 * s], [x1 * s, y1, z1 * s], [-x1 * s, y1, z1 * s], [-x0 * s, y0, z0 * s], [0, (z0 - z1) / lz, dy / lz * s])
  }
  const [x, z, y] = rings[rings.length - 1]; if (cap && x > 1e-4 && z > 1e-4) quad([-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z], [0, 1, 0])
  return f.at(spot, [turn, 0, 0], () => { f.mesh(look, p, n, t) })
}
/** A smooth skin through rows of spots, seen from one side. Rows go up while the spots in them go to the right, or `flip` it. `skip` leaves a
 *  hole where a tree is hollow; `ring` closes the rows. */
export function hide(f: Smith, look: Paint, rows: readonly (readonly Vec[])[], { ring = false, flip = false, skip }: { ring?: boolean; flip?: boolean; skip?: (row: number, k: number) => boolean } = {}) {
  const n = rows[0].length, points = rows.flat() as Vec[], sums = points.map(() => [0, 0, 0]), tris: number[] = []
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < (ring ? n : n - 1); k++) {
    if (skip?.(j, k)) continue; const a = j * n + k, b = j * n + (k + 1) % n, c = a + n, d = b + n
    for (const t of flip ? [[a, b, c], [b, d, c]] : [[a, c, b], [b, c, d]]) { const [p, q, s] = t.map(i => points[i]), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...m) < 1e-9) continue; tris.push(...t); for (const i of t) for (let q2 = 0; q2 < 3; q2++) sums[i][q2] += m[q2] }
  }
  return f.mesh(look, points, sums.map((m): Vec => { const l = Math.hypot(m[0], m[1], m[2]) || 1; return [m[0] / l, m[1] / l, m[2] / l] }), tris)
}
/** A flat face that looks ahead, for what lies in a frame and has no thickness of its own. Its outline must not have dents. */
export function face(f: Smith, look: Paint, x: number, outline: readonly Point2[]) {
  const n = outline.length, area = outline.reduce((sum, [a, b], k) => { const [c, d] = outline[(k + 1) % n]; return sum + a * d - b * c }, 0), tris: number[] = []; for (let k = 1; k < n - 1; k++) tris.push(0, area > 0 ? k + 1 : k, area > 0 ? k : k + 1)
  return f.mesh(look, outline.map(([a, b]): Vec => [x, b, a]), outline.map((): Vec => [1, 0, 0]), tris)
}
/** A strip that looks ahead: a post, a rail or a bar seen from outside. `roll` turns it about the way it looks. */
export const strip = (f: Smith, look: Paint, [x, y, z]: Vec, high: number, wide: number, roll = 0) => { const c = Math.cos(roll), s = Math.sin(roll), at = (a: number, b: number): Point2 => [z + a * c + b * s, y - a * s + b * c]; return face(f, look, x, [at(-wide / 2, -high / 2), at(-wide / 2, high / 2), at(wide / 2, high / 2), at(wide / 2, -high / 2)]) }
/** A block that stands on something: its underside is left out, and only the upper edges are worn. `spot` is the middle of its foot. */
export function tooth(f: Smith, look: Paint, [x, y, z]: Vec, [wd, h, d]: Vec, { yaw = 0, cut = .03, lean = 0 }: { yaw?: number; cut?: number; lean?: number } = {}) {
  const points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], c = f.far ? 0 : Math.min(cut, wd * .4, d * .4, h * .4), a = wd / 2, b = d / 2, quad = (p: Vec, q: Vec, r: Vec, s: Vec, n: Vec) => { const at = points.length; points.push(p, q, r, s); normals.push(n, n, n, n); tris.push(at, at + 1, at + 2, at, at + 2, at + 3) }, k = Math.SQRT1_2
  for (const [cx, cz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const spot = (out: number, up: number, side: number): Vec => cx ? [cx * out, up, side * b * cx] : [-side * a * cz, up, cz * out], half = cx ? a : b, in_ = (up: number, side: number): Vec => cx ? [cx * (half - c), up, side * (b - c) * cx] : [-side * (a - c) * cz, up, cz * (half - c)]
    quad(spot(half, 0, -1), spot(half, h - c, -1), spot(half, h - c, 1), spot(half, 0, 1), [cx, 0, cz]); if (c) quad(spot(half, h - c, -1), in_(h, -1), in_(h, 1), spot(half, h - c, 1), [cx * k, k, cz * k])
  }
  quad([-(a - c), h, -(b - c)], [-(a - c), h, b - c], [a - c, h, b - c], [a - c, h, -(b - c)], [0, 1, 0]); return f.at([x, y, z], [yaw, 0, lean], () => f.mesh(look, points, normals, tris))
}
/** A band around something round, a little proud of it. */
export const girdle = (f: Smith, look: Paint, y: number, r: number, high = .07, out = .03, round = 18) => f.turned(look, [0, y, 0], f.far ? [[r + out, -high / 2], [r + out, high / 2], [r - .02, high / 2 + .01]] : [[r + out * .8, -high / 2], [r + out, high / 2], [r - .01, high / 2 + out]], { round, crease: 2 })
/** Merlons from one spot to another. The wall they stand on is somebody else's work. */
export function merlons(f: Smith, look: Paint, a: Vec, b: Vec, { step = .42, size = [.14, .28, .25], ends = true, caps, edge = .13 }: { step?: number; size?: Vec; ends?: boolean; caps?: Paint; edge?: number } = {}) {
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(d[0], d[2]), wide = f.far > 1 ? 1.6 : 1, many = Math.max(1, Math.round(long / step / wide)), yaw = Math.atan2(d[2], d[0]) - PI / 2
  for (let k = 0; k < many + (ends ? 1 : 0); k++) { const u = (ends ? k : k + .5) / many, x = a[0] + d[0] * u, y = a[1] + d[1] * u, z = a[2] + d[2] * u; tooth(f, look, [x, y, z], [size[0], size[1], size[2] * wide], { yaw, cut: edge * .24 }); if (caps) tooth(f, caps, [x, y + size[1] - .005, z], [size[0] * 1.22, .045, size[2] * 1.12 * wide], { yaw, cut: .016 }) }
}

export interface Tower { look?: Paint; foot?: Paint; batter?: number; teeth?: number; round?: number; deck?: number; slits?: readonly (readonly [yaw: number, up: number])[]; bands?: readonly number[]; gold?: readonly number[]; high?: number; caps?: Paint; corbels?: number }
/** What the battle lets burn, smoke and shine. */
export type Breath = 'flame' | 'smoke' | 'glow' | 'spark' | 'steam' | 'leaf' | 'ghost'
export class Mason extends Yard {
  constructor(f: Smith, lv: Level, c: Colours, skin?: Skin) { super(f, lv, '', c, skin) }
  /** Moves what is told inside. */
  at_(spot: Vec, work: () => void, turn: Vec = [0, 0, 0]) { this.f.at(spot, turn, work); return this }
  private readonly told: Partial<Record<Breath, number>> = {}
  /** Marks a fire, a chimney or a light. The battle finds as many of a kind as there are. */
  breath(kind: Breath, at: Vec) { const n = this.told[kind] = (this.told[kind] ?? 0) + 1; this.f.mark(n > 1 ? kind + n : kind, at); return this }
  /** One value for each of the four levels of a castle. */
  by<T>(...of: readonly [T, T, T, T]): T { return of[Math.min(4, this.lv) - 1] }
  /** Single dressed stones, lighter than the wall: frames, courses, copings. They have no joints. */
  get ashlar() { return w.rock(shade(this.c.wall, 1.16)) }
  get coarse() { return this.wall(.4, .8) }
  /** Glass that is amber by day and shines at night. */
  get pane() { return w.glass(this.skin ? blend(this.c.glow, 0x9a6a34, .4) : 0xb8823c) }
  get boards() { return this.timber(.82) }
  get red() { return w.shingles(this.skin ? this.c.roof : RED_TILE, .15, true) }

  // ---- walls -------------------------------------------------------------------------------------------------
  /** A length of wall with a walk on top, from one spot to another; its outer face is on the right of whoever goes there. */
  curtain([ax, az]: Spot2, [bx, bz]: Spot2, high: number, { y = 0, thick = .46, look = this.wall(.32), batter = .1, teeth = true, step = .42, buttress = 0, slits = 0, walk = true, seed = 1, caps }: { y?: number; thick?: number; look?: Paint; batter?: number; teeth?: boolean; step?: number; buttress?: number; slits?: number; walk?: boolean; seed?: number; caps?: Paint } = {}) {
    const { f } = this, long = Math.hypot(bx - ax, bz - az), t = thick / 2, roll = chance(seed * 7 + 3)
    return f.at([(ax + bx) / 2, y, (az + bz) / 2], [Math.atan2(bz - az, bx - ax), 0, 0], () => {
      f.plate(look, [0, 0, 0], [[-t, 0], [t + batter, 0], [t + batter * .8, high * .12], [t, high * .34], [t, high - .2], [t + .06, high - .12], [t + .06, high + .2], [t - .07, high + .2], [t - .07, high], [-t, high]], long, { turn: FACING, edge: 0 })
      f.middle(() => { f.block(this.ashlar, [0, high - .03, t + .05], [long, .07, .07], { edge: 0 }) }); if (walk) f.middle(() => f.block(this.coarse, [0, high + .01, -.05], [long, .03, thick - .16], { edge: 0 }))
      if (teeth) merlons(f, look, [-long / 2, high + .19, t - .005], [long / 2, high + .19, t - .005], { step, ends: false, caps, size: [.13, .25, step * .58] })
      for (let k = 0; k < buttress; k++) { const x = ((k + 1) / (buttress + 1) - .5) * long; f.plate(this.wall(.3, .92), [x, 0, 0], [[t - .02, 0], [t + .3, 0], [t + .26, high * .42], [t + .14, high * .52], [t + .1, high * .74], [t - .02, high * .82]], .24, { turn: FACING, edge: 0 }) }
      for (let k = 0; k < slits; k++) this.slit([((k + .5) / slits - .5) * long + (buttress ? long * .5 / slits * (k % 2 ? .4 : -.4) : 0), high * .5, t], -PI / 2)
      // Stones that a later hand has put in, and those the frost has pushed out.
      f.fine(() => { for (let k = 0; k < long * 1.6; k++) { const s = .13 + roll() * .12; f.block(this.wall(.6, .72 + roll() * .55), [(roll() - .5) * (long - .3), high * (.38 + roll() * .48), t], [s * 1.5, s * .8, .045], { edge: 0 }) } })
    })
  }
  /** A slit for bows, with a frame. It looks along its yaw. */
  slit(spot: Vec, yaw: number, high = .34, wide = .055) { const { f } = this; return f.at(spot, [yaw, 0, 0], () => { f.middle(() => { if (f.far) strip(f, this.ashlar, [.028, 0, 0], high + .1, wide + .13); else f.block(this.ashlar, [0, 0, 0], [.05, high + .1, wide + .13], { edge: 0 }) }); strip(f, soot, [.036, 0, 0], high, wide); f.fine(() => strip(f, soot, [.036, high * .08, 0], wide * .9, wide * 3)) }) }
  /** A round tower of its own axis: foot, drum, courses, slits and a fighting deck. Whatever `work` adds is told from that axis. */
  drumTower([x, y, z]: Vec, r: number, high: number, { look = this.drum(.32), foot = this.drum(.4, .8), batter = .18, teeth = 9, round = 18, deck = 1.15, slits = [], bands = [], gold = [], high: rim = .32, caps, corbels = teeth }: Tower = {}, work?: (t: this) => void) {
    this.part({ at: [x, y, z] }, f => {
      f.turned(foot, [0, 0, 0], [[r * (1 + batter), 0], [r * (.98 + batter * .8), .14], [r * 1.05, Math.min(.62, high * .3)]], { round, crease: 2 }); f.turned(look, [0, 0, 0], [[r * 1.06, Math.min(.6, high * .29)], [r * .97, high * .7], [r * .95, high - .1]], { round, crease: 2 })
      for (const at of bands) girdle(f, this.ashlar, at, r * (1.045 - .1 * at / high), .07, .035, round)
      for (const at of gold) girdle(f, this.trim, at, r * (1.045 - .1 * at / high), .09, .03, round)
      for (const [yaw, up] of slits) f.at([0, up, 0], [yaw, 0, 0], () => this.slit([r * (1.045 - .1 * up / high), 0, 0], 0))
      if (teeth) this.deck(high, r * deck, { look, many: teeth, high: rim, wall: .1, caps, corbels, under: .26 }); work?.(this)
    }); return this
  }
  /** Like the one of the yard, for less: its teeth have no underside. */
  override deck(y: number, r: number, { look = this.drum(.24), many = 10, high = .34, sides = 0, wall = .11, teeth = true, corbels = many, caps, under = .3, shift = 0 }: { look?: Paint; many?: number; high?: number; sides?: number; wall?: number; teeth?: boolean; corbels?: number; caps?: Paint; under?: number; shift?: number } = {}) {
    const { f } = this, line: Point2[] = [[r - .14, -.14], [r, -.05], [r + .012, high * .5], [r - wall, high * .5], [r - wall, 0], [0, 0]], n = f.far > 1 ? Math.max(5, Math.round(many * .6)) : many
    if (corbels) f.fine(() => f.around(corbels, r - .13, ([x, , z], a) => f.block(look, [x, y - under * .55, z], [.2, under * .7, .11], { edge: 0, turn: [a, 0, 0], taper: [1.35, 1], lean: [.035, 0] }), .5))
    if (sides) prism(f, look, [0, y, 0], sides, line, { cap: false }); else f.turned(look, [0, y, 0], line, { round: 18, crease: .8 })
    if (teeth) f.around(n, r - wall * .46, ([x, , z], a) => { const wide = PI * 2 * r / n * .56; tooth(f, look, [x, y + high * .49, z], [wall * 1.12, high * .52, wide], { yaw: a }); if (caps) tooth(f, caps, [x, y + high, z], [wall * 1.35, .045, wide * 1.1], { yaw: a, cut: .016 }) }, shift); return this
  }
  /** Teeth and breastwork around a square roof, with the floor inside. */
  parapet([x, y, z]: Vec, hx: number, hz: number, { look = this.wall(.3), high = .2, tooth = .24, step = .42, thick = .12, floor = this.coarse, caps, corbel = true }: { look?: Paint; high?: number; tooth?: number; step?: number; thick?: number; floor?: Paint | null; caps?: Paint; corbel?: boolean } = {}) {
    const { f } = this, a = hx - thick / 2, b = hz - thick / 2
    if (corbel) stack(f, look, [x, y, z], [[hx - .1, hz - .1, -.2], [hx, hz, -.08], [hx, hz, 0]], { cap: false }); if (floor) stack(f, floor, [x, y, z], [[hx - .02, hz - .02, -.02], [hx - .02, hz - .02, .012]])
    for (const s of [-1, 1]) { f.block(look, [x + a * s, y + high / 2, z], [thick, high, hz * 2], { edge: 0 }); f.block(look, [x, y + high / 2, z + b * s], [hx * 2 - thick * 2, high, thick], { edge: 0 }) }
    const size: Vec = [thick, tooth, step * .58], top = y + high - .01; for (const s of [-1, 1]) { merlons(f, look, [x + a * s, top, z - b], [x + a * s, top, z + b], { step, size, caps }); const n = Math.round(a * 2 / step), one = a * 2 / Math.max(1, n); if (n > 1) merlons(f, look, [x - a + one, top, z + b * s], [x + a - one, top, z + b * s], { step: one, size, caps }) }
    return this
  }

  /** A wall of single stones, laid in bond across the way ahead, that fall out of it one by one: `rank` says from which state of repair on a
   *  stone is there. 0 is always there, 3 is the first to go. */
  ashlars([x, y, z]: Vec, half: number, high: number, thick: number, rows: number, many: number, { rank = () => 0, look = this.c.wall, seed = 1, yaw = 0, rough = .025, edge = .14, batter = 0 }: { rank?: (row: number, u: number, k: number) => number; look?: number; seed?: number; yaw?: number; rough?: number; edge?: number; batter?: number } = {}) {
    const { f } = this, roll = chance(seed * 23 + 11), one = half * 2 / many, tall = high / rows
    return f.at([x, y, z], [yaw, 0, 0], () => {
      for (let j = 0; j < rows; j++) for (let k = 0; k <= many; k++) {
        const from = Math.max(-half, (k - (j % 2 ? .5 : 0)) * one - half), to = Math.min(half, (k + (j % 2 ? .5 : 1)) * one - half), by = .86 + roll() * .26, out = (roll() - .5) * rough * 2, tilt = (roll() - .5) * .05, deep = thick * (1 - batter * j / rows); if (to - from < one * .2) continue
        const stone = () => f.block(w.rock(shade(look, by)), [out, (j + .5) * tall, (from + to) / 2], [deep, tall * .985, (to - from) * .985], { edge: edge * Math.min(1, thick / tall * .5), turn: [tilt, 0, 0] }), at = rank(j, (from + to) / 2 / half, k); if (at) f.rank(at, stone); else stone()
      }
    })
  }

  /** A hole that a shot has torn into a wall. Stones of a repair cover it until they fall out again, one after the other. `bend` is the
   *  radius of a round wall. */
  wound([x, y, z]: Vec, yaw: number, wide: number, high: number, { seed = 1, bend = 0, ranks = [1, 2, 1, 3, 1, 2, 2, 3, 1] }: { seed?: number; bend?: number; ranks?: readonly number[] } = {}) {
    const { f } = this, roll = chance(seed * 19 + 7), at = (u: number, up: number, out: number, work: () => void) => { const a = bend ? u / bend : 0; f.at(bend ? [Math.cos(a) * (bend + out) - bend, up, Math.sin(a) * (bend + out)] : [out, up, u], [a, 0, 0], work) }
    return f.at([x, y, z], [yaw, 0, 0], () => {
      const n = bend ? 3 : 1, one = wide / n, step = high / 4, rows = Array.from({ length: 4 }, (_, j) => { const half = wide * [.3, .5, .46, .26][j]; return [-half * (.8 + roll() * .4), half * (.8 + roll() * .4)] })
      // The hole itself has steps, as whole stones have gone.
      if (f.far) { strip(f, w.rock(0x2a2421), [.02, 0, 0], high * .94, wide * .8); const many = f.far > 1 ? 1 : 2; for (let j = 0; j < 3; j++) for (let k = 0; k < many; k++) f.rank(ranks[j * 3 + (many > 1 ? k * 2 : 1)], () => at((k - (many - 1) / 2) * wide / many * .95, (j - 1) * high / 3, .04, () => strip(f, w.rock(shade(this.c.wall, .86 + .1 * ((j + k * 2) % 3))), [.03, 0, 0], high / 3 * .96, wide / many * .92))); return }
      for (let k = 0; k < n; k++) { const mid = (k - (n - 1) / 2) * one, cut = (v: number) => Math.max(-one * .52, Math.min(one * .52, v - mid)), line: Point2[] = []; rows.forEach(([, r], j) => line.push([cut(r), (j - 2) * step], [cut(r), (j - 1) * step])); for (let j = 3; j >= 0; j--) line.push([cut(rows[j][0]), (j - 1) * step], [cut(rows[j][0]), (j - 2) * step]); at(mid, 0, .006, () => f.plate(w.rock(0x2a2421), [0, 0, 0], line, .03, { turn: FACING, edge: 0 })) }
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const u = (k - 1 + (j % 2 ? .16 : -.12)) * wide / 3, look = w.rock(shade(this.c.wall, .84 + roll() * .34)); f.rank(ranks[j * 3 + k], () => at(u, (j - 1) * high / 3, .03, () => f.block(look, [0, 0, 0], [.09, high / 3 * .94, wide / 3 * .95], { edge: 0 }))) }
      at(-wide * .5, -high * .36, .05, () => f.block(w.rock(shade(this.c.wall, .8)), [0, 0, 0], [.13, .1, .17], { edge: .2, turn: [.3, 0, .4] }))
    })
  }

  // ---- roofs ---------------------------------------------------------------------------------------------------
  /** Like the one of the yard, but it may be turned and stand anywhere: that one mirrors about its bone. */
  override gable(spot: Vec, [long, high, wide]: Vec, { look = this.slates(.16), turn = 0, over = .12, ends, boards = this.timber(.8), thick = .07 }: { look?: Paint; turn?: number; over?: number; ends?: Paint; boards?: Paint | null; thick?: number } = {}) {
    const { f } = this, a = Math.atan2(high, wide / 2), s = Math.hypot(high, wide / 2), out = over * .9
    return f.at(spot, [turn, 0, 0], () => {
      if (ends) for (const x of [0, PI]) f.at([0, 0, 0], [x, 0, 0], () => face(f, ends, long / 2 - .02, [[-wide / 2, -.01], [0, high], [wide / 2, -.01]]))
      for (const q of [-1, 1]) {
        const y = high / 2 - Math.sin(a) * out / 2 + .03, z = (wide / 4 + Math.cos(a) * out / 2) * q; f.block(look, [0, y, z], [long + over * 2, thick, s + out], { edge: .2, turn: [0, 0, a * q] })
        if (boards) for (const x of [-1, 1]) f.block(boards, [x * (long / 2 + over), y, z], [.05, thick * 1.7, s + out + .03], { edge: 0, turn: [0, 0, a * q] })
      }
      f.block(boards ?? look, [0, high + .055, 0], [long + over * 2.3, .075, .09], { edge: 0 })
    })
  }
  /** A roof with four slopes over a house, its eaves swept out. `spot` is the middle at the height of the eaves. */
  hip([x, y, z]: Vec, [long, high, wide]: Vec, { look = this.slates(.16), over = .13, ridge = lead, sweep = .28, tips = true }: { look?: Paint; over?: number; ridge?: Paint | null; sweep?: number; tips?: boolean } = {}) {
    const { f } = this, ex = long / 2 + over, ez = wide / 2 + over, e = Math.min(ex, ez), at = (u: number, up: number): Ring => [ex - e * u, ez - e * u, up * high], bend = .36
    stack(f, this.boards, [x, y, z], [[ex - .1, ez - .1, -.05], [ex - .005, ez - .005, -.045]], { cap: false }); stack(f, look, [x, y, z], [[ex, ez, -.05], [ex, ez, .02], at(bend, sweep), at(1, 1)], { cap: false })
    const [rx, rz] = at(1, 1), [bx, bz, by] = at(bend, sweep); if (ridge) f.middle(() => {
      for (const s of [-1, 1]) for (const q of [-1, 1]) { this.beam(ridge, [x + bx * s, y + by + .012, z + bz * q], [x + rx * s, y + high + .01, z + rz * q], .06, { edge: 0 }); f.fine(() => this.beam(ridge, [x + (ex - .01) * s, y + .035, z + (ez - .01) * q], [x + bx * s, y + by + .012, z + bz * q], .06, { edge: 0 })) }
      if (rx + rz > .02) this.beam(ridge, [x - rx - (rx ? .05 : 0), y + high + .02, z - rz - (rz ? .05 : 0)], [x + rx + (rx ? .05 : 0), y + high + .02, z + rz + (rz ? .05 : 0)], .09, { edge: .3 })
      if (tips) for (const s of rx + rz > .02 ? [-1, 1] : [0]) { f.ball(this.trim, [x + rx * s, y + high + .09, z + rz * s], [.045, .055, .045], { round: 7 }); f.rod(this.trim, [x + rx * s, y + high + .12, z + rz * s], .014, .003, .16, { round: 5 }) }
    }); return this
  }
  /** A ring of roof that leans on something round, so that a tower has two roofs. */
  skirt([x, y, z]: Vec, low: number, top: number, high: number, { look = this.tiles(.15), sides = 0, round = 18 }: { look?: Paint; sides?: number; round?: number } = {}) {
    const tip = high * low / (low - top); this.part({ at: [x, y + tip, z] }, f => { const line: Point2[] = [[low * .84, -tip + .02], [low, -tip - .02], [low * 1.015, -tip + .03], [(low + top) / 2 - .03, high * .46 - tip], [top, high - tip]]; if (sides) prism(f, look, [0, 0, 0], sides, line, { cap: false }); else f.turned(look, [0, 0, 0], line, { round, crease: .9 }) }); return this
  }
  /** A dome with ribs. Its tiles lie in rings, so it hangs on a bone at its tip. `bulge` over 1 makes an onion of it. */
  dome([x, y, z]: Vec, r: number, high: number, { look = this.tiles(.14), ribs = 8, bulge = 1, round = 20, tip = true, rib = this.trim }: { look?: Paint; ribs?: number; bulge?: number; round?: number; tip?: boolean; rib?: Paint } = {}) {
    const n = 9, line = Array.from({ length: n + 1 }, (_, k): Point2 => { const u = k / n; return bulge > 1 ? [r * Math.max(0, (1 + (bulge - 1) * Math.sin(Math.min(1, u * 2.1) * PI)) * Math.cos(u ** 1.5 * PI / 2) ** (.9 + u * .7)), high * u - high] : [r * Math.cos(u * PI / 2), high * Math.sin(u * PI / 2) - high] })
    this.part({ at: [x, y + high, z] }, f => {
      f.turned(look, [0, 0, 0], line, { round, crease: 2 }); if (ribs) f.middle(() => { for (let k = 0; k < ribs; k++) f.at([0, 0, 0], [(k + .5) / ribs * PI * 2, 0, 0], () => f.bent(rib, line.slice(0, -1).map(([a, b]): Vec => [a + .006, b, 0]), .026, { round: 4 })) })
      if (tip) { f.turned(rib, [0, 0, 0], [[.12, -.05], [.1, .04], [.05, .08], [.085, .16], [.05, .24], [.012, .3], [.004, .62]], { round: 9 }) }
    }); return this
  }
  /** A small window with a roof of its own that stands on a slope. It looks along its yaw. */
  dormer(spot: Vec, yaw: number, s = 1, look = this.slates(.14)) {
    const { f } = this; return f.at(spot, [yaw, 0, 0], () => { f.block(w.plain(0xd2c4a4), [-.16 * s, .15 * s, 0], [.36 * s, .32 * s, .32 * s], { edge: 0 }); this.light_([.02 * s, .04 * s, 0], 0, .16 * s, .22 * s, { frame: this.boards, sill: false }); this.gable([-.16 * s, .3 * s, 0], [.36 * s, .2 * s, .32 * s], { look, over: .06, ends: w.plain(0xd2c4a4), boards: null, thick: .05 }) })
  }
  /** A chimney that smokes. */
  chimney([x, y, z]: Vec, high: number, wide = .24, look = this.wall(.2, .86)) { const { f } = this, q = wide / 2; stack(f, look, [x, y, z], [[q, q, 0], [q, q, high - .1], [q + .035, q + .035, high - .06], [q + .035, q + .035, high]]); f.block(soot, [x, y + high, z], [wide * .62, .03, wide * .62], { edge: 0 }); f.middle(() => f.rod(w.plain(RED_TILE), [x, y + high, z], .06, .05, .15, { round: 7 })); return this.breath('smoke', [x, y + high + .2, z]) }

  // ---- openings ------------------------------------------------------------------------------------------------------
  /** A window with a frame, bars and a sill. */
  light_(spot: Vec, yaw: number, wide = .17, high = .34, { frame = this.ashlar, kind = arch, sill = true, look = this.pane, shutters }: { frame?: Paint; kind?: (wide: number, high: number) => Point2[]; sill?: boolean; look?: Paint; shutters?: Paint } = {}) {
    const { f } = this
    return f.at(spot, [yaw, 0, 0], () => {
      const hole = kind(wide, high), rim = kind(wide + .1, high + .085).map(([a, b]): Point2 => [a, b - .03]); face(f, look, .046, hole); if (sill) f.block(frame, [.04, -.03, 0], [.09, .045, wide + .16], { edge: 0 })
      f.middle(() => { face(f, frame, .034, rim); const n = rim.length, ps: Vec[] = [], ns: Vec[] = [], ts: number[] = []; for (let k = 0; k < n; k++) { const [a, b] = rim[k], [c, d] = rim[(k + 1) % n], l = Math.hypot(c - a, d - b) || 1, at = ps.length, m: Vec = [0, (c - a) / l, -(d - b) / l]; ps.push([-.03, b, a], [.034, b, a], [.034, d, c], [-.03, d, c]); ns.push(m, m, m, m); ts.push(at, at + 1, at + 2, at, at + 2, at + 3) } f.mesh(frame, ps, ns, ts) })
      f.fine(() => { strip(f, w.ebony, [.052, high * .46, 0], high * .92, .018); for (const y of wide > .2 ? [.3, .6] : [.42]) strip(f, w.ebony, [.052, high * y, 0], .018, wide) })
      if (shutters) for (const s of [-1, 1]) f.block(shutters, [.05, high * .46, (wide * .5 + .085) * s], [.03, high * .92, wide * .5], { edge: .12, turn: [.22 * s, 0, 0] })
    })
  }
  /** A wall with an archway through it, as deep as one likes: a gate one can look into. */
  gateway([x, y, z]: Vec, half: number, high: number, wide: number, tall: number, deep: number, { look = this.wall(.32), pointed = false, yaw = 0 }: { look?: Paint; pointed?: boolean; yaw?: number } = {}) {
    const { f } = this; return f.at([x, y, z], [yaw, 0, 0], () => { f.plate(look, [0, 0, 0], [[-half, 0], ...bow(wide, tall, f.far ? 5 : 10, pointed), [half, 0], [half, high], [-half, high]], deep, { turn: FACING, edge: 0 }) })
  }
  /** The stones of an arch, one by one, with a keystone. */
  voussoirs([x, y, z]: Vec, wide: number, tall: number, { size = .17, deep = .12, look = this.ashlar, pointed = false, yaw = 0, jambs = true, key = true, edge = .1 }: { size?: number; deep?: number; look?: Paint; pointed?: boolean; yaw?: number; jambs?: boolean; key?: boolean; edge?: number } = {}) {
    const { f } = this, many = f.far > 1 ? 4 : f.far ? 6 : 11, line = bow(wide + size * .96, tall + size * .48, many, pointed), spring = line[0][1]
    return f.at([x, y, z], [yaw, 0, 0], () => {
      for (let k = 1; k < line.length; k++) { const [a, b] = line[k - 1], [c, d] = line[k], mid = k - 1 === many / 2 - .5; f.block(look, [mid && key ? .025 : 0, (b + d) / 2, (a + c) / 2], [deep + (mid && key ? .05 : 0), size * (mid && key ? 1.35 : 1), Math.hypot(c - a, d - b) * .985], { edge, turn: [0, 0, -Math.atan2(d - b, c - a)] }) }
      if (jambs) { const n = Math.max(2, Math.round(spring / .24 / (f.far > 1 ? 2.4 : 1))); for (const s of [-1, 1]) for (let k = 0; k < n; k++) f.block(look, [0, (k + .5) * spring / n, (wide / 2 + size * .48) * s], [deep, spring / n * .97, size * (k % 2 ? 1.25 : .98)], { edge }) }
    })
  }
  /** Iron bars with teeth, drawn up so far that the lower ends still show. */
  portcullis([x, y, z]: Vec, wide: number, tall: number, low: number, { yaw = 0, look = blackened, pointed = false }: { yaw?: number; look?: Paint; pointed?: boolean } = {}) {
    const { f } = this, many = f.far ? 4 : Math.max(4, Math.round(wide / .2)), top = (u: number) => { const line = bow(wide, tall, 16, pointed); let best = tall; for (let k = 1; k < line.length; k++) { const [a, b] = line[k - 1], [c, d] = line[k]; if ((u - a) * (u - c) <= 0 && a !== c) best = b + (d - b) * (u - a) / (c - a) } return best }
    if (f.far) return f.at([x, y, z], [yaw, 0, 0], () => f.keep(() => {
      for (let k = 0; k < many; k++) { const u = ((k + .5) / many - .5) * wide * .94, high = top(u) + .03; if (high > low + .08) strip(f, look, [.02, (low + high) / 2, u], high - low, .06) }
      for (const v of [.1, .5]) if (low + v < tall - .1) strip(f, look, [.025, low + v, 0], .055, Math.min(wide / 2, Math.max(.1, reach(wide, tall, low + v, pointed))) * 2)
    }))
    return f.at([x, y, z], [yaw, 0, 0], () => {
      f.keep(() => { for (let k = 0; k < many; k++) { const u = ((k + .5) / many - .5) * wide * .94, high = top(u) + .03; if (high > low + .08) { f.block(look, [0, (low + high) / 2, u], [.045, high - low, .05], { edge: 0 }); f.rod(steel, [0, low + .01, u], .034, .003, .13, { round: 4, turn: [0, 0, PI] }) } }
        for (const v of [.1, .36, .62]) if (low + v < tall - .1) { const at = low + v, half = Math.min(wide / 2, Math.max(.1, reach(wide, tall, at, pointed))); f.block(look, [0, at, 0], [.06, .05, half * 2], { edge: 0 }) } })
    })
  }
  /** Two leaves that stand open into the passage, with straps and rings. */
  doors([x, y, z]: Vec, wide: number, tall: number, deep: number, { look = this.timber(.78), turn = 0, yaw = 0 }: { look?: Paint; turn?: number; yaw?: number } = {}) {
    const { f } = this; return f.at([x, y, z], [yaw, 0, 0], () => { for (const s of [-1, 1]) f.at([0, 0, (wide / 2 - .035) * s], [turn * s, 0, 0], () => { f.block(look, [-deep / 2, tall * .42, 0], [deep, tall * .84, .06], { edge: .1 }); f.middle(() => { for (const v of [.18, .62]) f.block(iron, [-deep * .46, tall * v, -.034 * s], [deep * .86, .05, .02], { edge: 0 }) }); f.fine(() => f.hoop(steel, [-deep * .84, tall * .42, -.045 * s], .045, .012, { round: 7, turn: [0, 0, PI / 2] })) }) })
  }
  /** Steps that rise from one spot to another. */
  steps(a: Vec, b: Vec, wide: number, many: number, look = this.ashlar, solid = true) {
    const { f } = this, d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[2]), yaw = Math.atan2(d[2], d[0]), n = f.far ? Math.ceil(many / 2) : many
    return f.at(a, [yaw, 0, 0], () => { for (let k = 0; k < n; k++) { const top = d[1] * (k + 1) / n, low = solid ? 0 : top - d[1] / n * 1.4; f.block(look, [flat * (k + .5) / n, (top + low) / 2, 0], [flat / n * 1.02, top - low, wide], { edge: 0 }) } })
  }

  // ---- timber --------------------------------------------------------------------------------------------------------------------
  /** A log from one spot to another. `tip` sharpens its end and shows the pale wood there. */
  log(a: Vec, b: Vec, r: number, { tip = 0, look = bark, thin = .86, round = 8, cut = 0xb08d62 }: { tip?: number; look?: Paint; thin?: number; round?: number; cut?: number } = {}) {
    const { f } = this, d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[2]), long = Math.hypot(flat, d[1]), body = long - tip
    return f.at(a, [flat < 1e-4 ? 0 : Math.atan2(d[2], d[0]), Math.atan2(d[1], flat) - PI / 2, 0], () => { f.turned(look, [0, 0, 0], tip ? [[r * .5, 0], [r, .02], [r * thin, body]] : [[0, 0], [r, .01], [r * thin, body], [0, body + .01]], { round, crease: .5 }); if (tip) f.turned(w.plain(cut), [0, body, 0], [[r * thin * 1.01, 0], [r * thin * .5, tip * .55], [.003, tip]], { round: Math.max(5, round - 2), crease: 2 }) })
  }
  /** A storey of plaster between posts, braces and rails. It stands on `spot`, the middle of its floor. */
  framed([x, y, z]: Vec, [long, high, wide]: Vec, { fill = 0xd6c8a8, look = this.boards, bays = [2, 3], thick = .06, windows = 0 }: { fill?: number; look?: Paint; bays?: readonly [number, number]; thick?: number; windows?: number } = {}) {
    const { f } = this, hx = long / 2, hz = wide / 2; f.block(w.plain(fill, shade(fill, .9)), [x, y + high / 2, z], [long, high, wide], { edge: 0 })
    const side = (yaw: number, half: number, out: number, many: number, glass: number) => f.at([x, y, z], [yaw, 0, 0], () => {
      const up = (z: number, wd: number) => f.far ? strip(f, look, [out + .02, high / 2, z], high, wd) : f.block(look, [out, high / 2, z], [thick * .8, high, wd], { edge: 0 })
      for (let k = 0; k <= many; k++) up((k / many - .5) * (half * 2 - thick), thick * 1.1); for (const v of [.03, .97]) if (f.far) strip(f, look, [out + .024, high * v, 0], thick * 1.2, half * 2 + thick * .4); else f.block(look, [out, high * v, 0], [thick, thick * 1.2, half * 2 + thick * .4], { edge: 0 })
      f.fine(() => { strip(f, look, [out + thick * .3, high * .5, 0], thick * .8, half * 2 - thick); for (const s of [0, many - 1]) { const a = (s / many - .5) * (half * 2 - thick), one = (half * 2 - thick) / many, way = s ? -1 : 1; strip(f, look, [out + thick * .28, high * .27, a + one / 2], Math.hypot(one, high * .5) * .92, thick * .8, way * Math.atan2(one, high * .5)) } })
      for (let k = 0; k < Math.min(glass, many); k++) { const u = ((k + .5 + Math.floor((many - Math.min(glass, many)) / 2)) / many - .5) * (half * 2 - thick); this.light_([out - .01, high * .4, u], 0, .17, .27, { frame: look, kind: (a, b) => [[-a / 2, 0], [-a / 2, b], [a / 2, b], [a / 2, 0]] }) }
    })
    side(0, hz, hx, bays[1], windows); side(PI, hz, hx, bays[1], windows); const few = Math.min(windows, long > 1.6 ? 2 : 1); side(PI / 2, hx, hz, bays[0], few); side(-PI / 2, hx, hz, bays[0], few); return this
  }
  /** A gallery of light on top of a tower: posts, a rail, and a lamp in the middle. Told from the axis of the tower. */
  gallery(y: number, r: number, high: number, { sides = 8, look = this.ashlar, stone = true, lamp = this.light, size = 1 }: { sides?: number; look?: Paint; stone?: boolean; lamp?: Paint; size?: number } = {}) {
    const { f } = this, n = f.far > 1 ? 4 : sides
    f.around(n, r, ([x, , z], a) => { f.block(look, [x, y + high / 2, z], [.09, high, .11], { edge: 0, turn: [a, 0, 0] }); if (stone) f.middle(() => { const next = a + PI / n; f.block(look, [Math.cos(next) * r * .97, y + high * .9, Math.sin(next) * r * .97], [.08, high * .2, PI * 2 * r / n * .9], { edge: 0, turn: [next, 0, 0] }) }) })
    f.turned(look, [0, y + high, 0], [[r - .1, -.05], [r + .07, -.05], [r + .1, 0], [r + .1, .05], [0, .05]], { round: 16 }); f.middle(() => f.turned(look, [0, y, 0], [[r + .05, -.02], [r + .05, .2], [r - .05, .2], [r - .05, 0]], { round: 16 }))
    f.rod(iron, [0, y, 0], .1 * size, .06 * size, high * .22, { round: 7 }); f.gem(lamp, [0, y + high * .2, 0], .13 * size, high * .56, { sides: 6, foot: .25, tip: .4 }); return this.breath('glow', [0, y + high * .48, 0])
  }

  // ---- signs of rank ---------------------------------------------------------------------------------------------------------------
  /** The arms of the kingdom: a shield with a star, and a crown over it from the second level on. */
  arms([x, y, z]: Vec, s = 1, yaw = 0) {
    const { f } = this, field: Point2[] = [[-.2, .26], [.2, .26], [.2, .02], [.13, -.16], [0, -.27], [-.13, -.16], [-.2, .02]]
    return f.at([x, y, z], [yaw, 0, 0], () => {
      f.plate(this.trim, [0, 0, 0], field.map(([a, b]): Point2 => [a * s * 1.18, b * s * 1.18]), .06, { turn: FACING, edge: .2 }); f.plate(w.plain(this.skin ? this.c.cloth : CLOTH_BLUE), [.03, 0, 0], field.map(([a, b]): Point2 => [a * s, b * s]), .05, { turn: FACING, edge: .2 }); f.plate(this.bright, [.062, .02 * s, 0], star(this.skin ? 8 : 4, .16 * s, .055 * s), .025, { turn: FACING, sharp: true })
      if (this.lv > 1) f.at([.02, .36 * s, 0], () => { f.block(this.bright, [0, 0, 0], [.05, .06 * s, .3 * s], { edge: .2 }); for (const k of [-1, 0, 1]) f.plate(this.bright, [0, .02 * s, k * .11 * s], [[-.055 * s, 0], [.055 * s, 0], [0, (k ? .13 : .18) * s]], .04, { turn: FACING, edge: .15 }) })
    })
  }
  /** Somebody of stone on a pedestal: a knight who leans on his sword, or a queen with a light in her hand. */
  statue([x, y, z]: Vec, yaw = 0, s = 1, { look = this.ashlar, who = 'knight', gilt = this.trim, base = .34 }: { look?: Paint; who?: 'knight' | 'queen'; gilt?: Paint; base?: number } = {}) {
    const { f } = this, stone = w.plain(shade(look.c, .84), shade(look.c, 1.1)), dark = w.plain(shade(look.c, .7), shade(look.c, .9))
    // Cloth of stone falls in folds that run out towards the shoulders.
    const folds = (paint: Paint, x: number, wide: number, many: number, rows: readonly (readonly [r: number, y: number, deep: number])[]) => f.far ? f.turned(paint, [x, 0, 0], rows.map(([r, y]): Point2 => [r * s, y * s]), { round: 10, wide }) : hide(f, paint, rows.map(([r, y, deep]) => Array.from({ length: many * 4 }, (_, k): Vec => { const a = k / many / 4 * PI * 2, q = r * s * (1 + deep * Math.cos(a * many)); return [x + Math.cos(a) * q, y * s, -Math.sin(a) * q * wide] })), { ring: true, flip: true })
    return f.at([x, y, z], [yaw, 0, 0], () => {
      stack(f, look, [0, 0, 0], [[.25 * s, .25 * s, 0], [.25 * s, .25 * s, base * .2], [.2 * s, .2 * s, base * .3], [.19 * s, .19 * s, base * .82], [.23 * s, .23 * s, base * .88], [.23 * s, .23 * s, base]]); f.fine(() => f.block(gilt, [.196 * s, base * .55, 0], [.02, base * .24, .24 * s], { edge: .2 }))
      f.at([0, base, 0], () => {
        if (who === 'knight') {
          folds(stone, 0, 1.16, 7, [[.17, 0, .07], [.13, .36, .05], [.1, .5, 0]]); f.turned(stone, [0, 0, 0], [[.1 * s, .49 * s], [.13 * s, .62 * s], [.15 * s, .76 * s], [.09 * s, .86 * s], [.05 * s, .9 * s]], { round: 10, wide: 1.16 }); folds(dark, -.05 * s, 1.18, 8, [[.21, .015, .09], [.16, .48, .06], [.135, .8, .02], [.05, .89, 0]])
          f.ball(stone, [0, .98 * s, 0], [.082 * s, .1 * s, .08 * s], { round: 9 }); f.cap(dark, [-.004 * s, .985 * s, 0], [.09 * s, .105 * s, .088 * s], .52, { round: 9 }); f.plate(gilt, [-.01 * s, 1.0 * s, 0], [[.08 * s, .06 * s], [.02 * s, .2 * s], [-.12 * s, .16 * s], [-.13 * s, .02 * s], [-.03 * s, .1 * s]], .025 * s, { edge: .2 })
          for (const q of [-1, 1]) { f.ball(stone, [0, .78 * s, .16 * s * q], [.075 * s, .07 * s, .07 * s], { round: 8 }); f.bent(stone, [[0, .76 * s, .17 * s * q], [.07 * s, .6 * s, .18 * s * q], [.17 * s, .56 * s, .05 * s * q]], [.045 * s, .04 * s, .036 * s], { round: 6 }) }
          f.block(gilt, [.19 * s, .5 * s, 0], [.03 * s, .035 * s, .22 * s], { edge: .2 }); f.rod(gilt, [.19 * s, .5 * s, 0], .02 * s, .018 * s, .13 * s, { round: 6 }); f.block(stone, [.19 * s, .25 * s, 0], [.022 * s, .5 * s, .055 * s], { edge: .3 })
        } else {
          folds(stone, 0, 1.1, 8, [[.22, 0, .1], [.15, .28, .08], [.095, .52, .02]]); f.turned(stone, [0, 0, 0], [[.095 * s, .51 * s], [.115 * s, .64 * s], [.125 * s, .75 * s], [.06 * s, .85 * s], [.04 * s, .9 * s]], { round: 11, wide: 1.1 }); f.turned(this.trim, [0, .52 * s, 0], [[.1 * s, -.012 * s], [.106 * s, .012 * s]], { round: 11, wide: 1.1 }); f.ball(stone, [.01 * s, .97 * s, 0], [.075 * s, .092 * s, .075 * s], { round: 9 }); f.ball(dark, [-.03 * s, .97 * s, 0], [.085 * s, .1 * s, .085 * s], { round: 9 }); f.bent(dark, [[-.09 * s, .96 * s, 0], [-.12 * s, .75 * s, 0], [-.1 * s, .52 * s, 0]], [.05 * s, .06 * s, .02 * s], { round: 6 })
          f.around(5, .075 * s, ([a, , b], q) => f.plate(gilt, [a, 1.03 * s, b], [[-.025 * s, 0], [.025 * s, 0], [0, .08 * s]], .015 * s, { turn: [q + PI / 2, 0, 0], edge: 0 })); f.bent(stone, [[0, .74 * s, .1 * s], [.03 * s, .9 * s, .2 * s], [.06 * s, 1.08 * s, .2 * s]], [.04 * s, .034 * s, .028 * s], { round: 6 }); f.gem(this.light, [.06 * s, 1.1 * s, .2 * s], .045 * s, .15 * s, { sides: 6, foot: .3 }); f.bent(stone, [[0, .74 * s, -.1 * s], [.05 * s, .58 * s, -.16 * s], [.14 * s, .5 * s, -.06 * s]], [.04 * s, .036 * s, .03 * s], { round: 6 })
        }
      })
    })
  }
  /** The great light on the highest tower: a crown of points around a bowl of blue fire. Told from the axis of the tower. */
  beacon(y: number, r: number, { points = 8, high = .5, light = w.lamp(this.skin ? this.c.glow : 0x78b4dc) }: { points?: number; high?: number; light?: Paint } = {}) {
    const { f } = this, n = f.far > 1 ? 5 : points
    f.turned(this.trim, [0, y, 0], [[r * .9, -.06], [r * 1.02, 0], [r * 1.02, .14], [r * .9, .14], [r * .9, .04], [0, .04]], { round: 18 }); f.around(n, r * .96, ([x, , z], a) => { f.plate(this.bright, [x, y + .08, z], [[-PI * r / n * .82, 0], [PI * r / n * .82, 0], [PI * r / n * .5, high * .42], [0, high], [-PI * r / n * .5, high * .42]], .05, { turn: [a + PI / 2, .16, 0], edge: .15 }); f.middle(() => f.ball(this.bright, [x * 1.12, y + high + .1, z * 1.12], [.045, .045, .045], { round: 7 })) })
    f.turned(this.trim, [0, y, 0], [[r * .2, .04], [r * .14, .16], [r * .36, .34], [r * .42, .42], [r * .34, .4]], { round: 12 }); f.gem(light, [0, y + .3, 0], r * .32, high * 1.9, { sides: 7, foot: .24, tip: .55 }); f.middle(() => f.around(4, r * .24, ([x, , z], a) => f.gem(light, [x, y + .34, z], r * .13, high * .95, { sides: 5, foot: .2, tip: .5, turn: [a, -.2, 0] }), .5)); return this.breath('glow', [0, y + .3 + high, 0]).breath('spark', [0, y + .5 + high * 1.3, 0])
  }

  // ---- what people leave about ----------------------------------------------------------------------------------------------------------
  /** A handcart with something in it. */
  cart([x, y, z]: Vec, yaw = 0, load: 'hay' | 'sacks' = 'hay', s = 1) {
    const { f } = this, wood = this.timber(.95); return f.middle(() => f.at([x, y, z], [yaw, .1, 0], () => { f.block(this.beamwood(1), [0, .27 * s, 0], [.74 * s, .05 * s, .42 * s], { edge: .1 }); for (const q of [-1, 1]) { f.block(this.beamwood(.9), [0, .36 * s, .2 * s * q], [.74 * s, .15 * s, .03 * s], { edge: .1, turn: [0, 0, -.12 * q] }); this.wheel(wood, [-.02 * s, .2 * s, .27 * s * q], .2 * s, 6, .026 * s); f.pipe(this.beamwood(.8), [.36 * s, .28 * s, .15 * s * q], .02 * s, .016 * s, .42 * s, 5) } if (load === 'hay') f.ball(hay, [-.02 * s, .4 * s, 0], [.33 * s, .16 * s, .19 * s], { round: 9 }); else for (const [a, b] of [[-.18, .02], [.12, -.04], [-.02, .05]]) f.ball(w.cloth(0xa3947a), [a * s, .4 * s + Math.abs(b), b * 2 * s], [.13 * s, .11 * s, .11 * s], { round: 8 }) }))
  }
  /** A wheel for a cart, cheaper than the one of the yard. */
  override wheel(look: Paint, spot: Vec, r: number, spokes = 6, thick = .035, turn: Vec = [0, 0, 0]) {
    const { f } = this; return f.at(spot, turn, () => { f.turned(look, [0, 0, 0], [[r - thick * 1.6, -thick], [r + thick * .5, -thick], [r + thick * .5, thick], [r - thick * 1.6, thick], [r - thick * 1.6, -thick]], { round: 14, turn: [0, 0, PI / 2], crease: .8 }); f.rod(iron, [0, 0, -thick * 1.6], r * .2, r * .2, thick * 3.2, { round: 6, turn: [0, 0, PI / 2] }); const n = f.far ? 2 : Math.max(2, spokes >> 1); for (let k = 0; k < n; k++) f.block(look, [0, 0, 0], [r * 1.86, thick * 1.1, thick * .9], { edge: 0, turn: [0, k / n * PI, 0] }) })
  }
  /** A well with a roof and a bucket. */
  well([x, y, z]: Vec, s = 1, yaw = 0) {
    const { f } = this; return f.middle(() => f.at([x, y, z], [yaw, 0, 0], () => { f.around(f.far ? 6 : 10, .19 * s, ([a, , b], q, k) => f.block(this.wall(.5, .9 + .2 * (k % 3) / 2), [a, .12 * s, b], [.09 * s, .25 * s, .125 * s], { edge: 0, turn: [q, 0, 0] })); f.rod(soot, [0, .02, 0], .17 * s, .17 * s, .1 * s, { round: 9 }); for (const q of [-1, 1]) f.block(this.boards, [0, .42 * s, .2 * s * q], [.05 * s, .62 * s, .05 * s], { edge: 0 }); f.rod(this.boards, [0, .56 * s, -.2 * s], .028 * s, .028 * s, .4 * s, { round: 6, turn: [0, 0, PI / 2] }); this.gable([0, .7 * s, 0], [.46 * s, .18 * s, .44 * s], { look: w.shingles(0x7d6248, .12, true), over: .05, turn: PI / 2, thick: .04 }); f.middle(() => { f.rod(cord, [0, .3 * s, .03 * s], .008 * s, .008 * s, .26 * s, { round: 4 }); f.rod(this.timber(), [0, .24 * s, .03 * s], .045 * s, .055 * s, .09 * s, { round: 7 }) }) }))
  }
  /** A line with the washing of the guard on it. */
  washing(a: Vec, b: Vec, many = 4) {
    const { f } = this, yaw = Math.atan2(b[2] - a[2], b[0] - a[0]), long = Math.hypot(b[0] - a[0], b[2] - a[2]); f.bent(cord, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .06, (a[2] + b[2]) / 2], b], .009, { round: 4 })
    f.middle(() => { for (let k = 0; k < many; k++) { const u = (k + .7) / (many + .4); f.at([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .055 * Math.sin(u * PI), a[2] + (b[2] - a[2]) * u], [yaw - PI / 2, 0, 0], () => f.drape(w.silk([0xd8ceb6, 0x8a6a5a, 0xc9bd9e, 0x6a7f92][k % 4]), [0, 0, 0], long / many * .66, .2 + .08 * (k % 2), { folds: 1, deep: .012 })) } }); return this
  }
  /** Sacks that lean on one another. */
  sacks([x, y, z]: Vec, s = 1) { const { f } = this; for (const [a, b, c, q] of [[0, .1, 0, 0], [.17, .09, .06, 1], [.05, .25, .03, 2]]) f.turned(w.cloth([0xa3947a, 0x93856d, 0xb0a187][q]), [x + a * s, y + (b - .1) * s, z + c * s], [[.05 * s, 0], [.105 * s, .03 * s], [.11 * s, .11 * s], [.05 * s, .17 * s], [.055 * s, .21 * s], [0, .2 * s]], { round: 8 }); return this }
  /** Logs for the winter. */
  logs([x, y, z]: Vec, yaw = 0, long = .5, many = 3) { const { f } = this; return f.at([x, y, z], [yaw, 0, 0], () => { for (let j = 0; j < many; j++) for (let k = 0; k < many - j; k++) f.pipe(w.pole(0x7a5a3c), [-long / 2, .055 + j * .095, (k - (many - j - 1) / 2) * .11], .055, .052, long * (.92 + .1 * ((j + k) % 2)), 7) }) }
  /** Stones at the foot of a wall, where it grows out of the ground. */
  rubble(list: readonly Spot2[], size = .2, seed = 1) { const { f } = this, roll = chance(seed * 11 + 5); list.forEach(([x, z], k) => { const s = size * (.7 + roll() * .6), look = w.rock(shade(this.c.wall, .78 + roll() * .3)); f.rock(look, [x, s * .28, z], [s, s * .72, s * .86], seed * 17 + k, { fine: 0, rough: .16, turn: [roll() * 6, 0, 0] }) }); return this }
  /** Ivy that has climbed up a wall in several arms: a mat close to the stones and single leaves over it. It hangs on whatever faces along
   *  its yaw; `bend` is the radius of a round wall. */
  ivy([x, y, z]: Vec, yaw: number, wide: number, high: number, seed = 1, { look = IVY, bend = 0 }: { look?: number; bend?: number } = {}) {
    const { f } = this, roll = chance(seed * 5 + 9), arms = Math.max(2, Math.round(wide / .27)), steps = f.far ? 3 : 7, mp: Vec[] = [], mn: Vec[] = [], mt: number[] = [], lp: Vec[] = [], ln: Vec[] = [], lt: number[] = []
    const on = (out: number, up: number, u: number): Vec => bend ? [Math.cos(u / bend) * (bend + out) - bend, up, Math.sin(u / bend) * (bend + out)] : [out, up, u]
    for (let k = 0; k < arms; k++) {
      const u0 = ((k + .5) / arms - .5) * wide, tall = high * (.5 + .5 * roll()) * (1 - .5 * Math.abs(u0) / wide), drift = (roll() - .5) * wide * .5, first = mp.length
      for (let j = 0; j <= steps; j++) {
        const v = j / steps, u = u0 + drift * v ** 1.3 + (roll() - .5) * .07, half = wide / arms * (.62 - .42 * v) * (.75 + roll() * .5), up = tall * v; mp.push(on(.004, up, u - half), on(.05 + roll() * .03, up, u), on(.004, up, u + half)); mn.push([.62, .28, -.73], [.93, .36, 0], [.62, .28, .73]); if (j) { const q = first + j * 3; mt.push(q - 3, q, q - 2, q - 2, q, q + 1, q - 2, q + 1, q - 1, q - 1, q + 1, q + 2) }
        for (let i = 0; i < (f.far ? 0 : 4); i++) { const s = .068 + roll() * .05, c = u + (roll() - .5) * half * 2.7, h = up + (roll() - .3) * tall / steps, a = roll() * 6.28, out = .045 + roll() * .045, q = lp.length, dy = Math.cos(a) * s, dz = Math.sin(a) * s; lp.push(on(out - .02, h - dy, c - dz), on(out + .012, h + dz * .72, c - dy * .72), on(out, h + dy, c + dz), on(out + .012, h - dz * .72, c + dy * .72)); const m: Vec = [.86, .2 + roll() * .34, (roll() - .5) * .8]; ln.push(m, m, m, m); lt.push(q, q + 2, q + 1, q, q + 3, q + 2, q, q + 1, q + 2, q, q + 2, q + 3) }
      }
    }
    return f.at([x, y, z], [yaw, 0, 0], () => { f.keep(() => f.mesh({ c: shade(look, .72), kind: LEAF, gloss: .3, to: look }, mp, mn, mt)); if (lp.length) f.mesh({ c: shade(look, .86), kind: LEAF, gloss: .1, to: shade(look, 1.32) }, lp, ln, lt) })
  }
  /** Grass that nobody cuts. */
  weeds([x, y, z]: Vec, many = 6, tall = .2, seed = 1, c = 0x646b42) { const { f } = this, roll = chance(seed * 31 + 3); return f.fine(() => { for (let k = 0; k < many; k++) { const a = roll() * 6.28, r = roll() * .09, out = .04 + roll() * .09, b: Vec = [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; f.blade(w.leaf(shade(c, .75), shade(c, .95 + roll() * .4)), b, [b[0] + Math.cos(a) * out, y + tall * (.6 + roll() * .5), b[2] + Math.sin(a) * out], .017, .35) } }) }
  override barrel(spot: Vec, r = .13, high = .32, { look = this.timber(), hoop = iron, turn = [0, 0, 0] }: { look?: Paint; hoop?: Paint; turn?: Vec } = {}) { const { f } = this; return f.at(spot, turn, () => { f.turned(look, [0, 0, 0], [[r * .8, 0], [r, high * .5], [r * .8, high], [r * .7, high - .02], [0, high - .02]], { round: 10 }); f.middle(() => { for (const y of [.2, .78]) f.turned(hoop, [0, high * y, 0], [[r * .93, -.022], [r * .95, .022]], { round: 10 }) }) }) }
  override brazier(spot: Vec, r = .13, high = .3, burn = true) { super.brazier(spot, r, high); return burn ? this.breath('flame', [spot[0], spot[1] + high + r * 1.2, spot[2]]) : this }
  override balls([x, y, z]: Vec, r = .085, look: Paint = iron) { const { f } = this; f.around(3, r * 1.12, ([a, , b]) => f.ball(look, [x + a, y + r, z + b], [r, r, r], { round: 7 })); f.ball(look, [x, y + r * 2.5, z], [r, r, r], { round: 7 }); return this }
  bush([x, y, z]: Vec, r: number, seed = 1, look = leaves(HEDGE)) { const { f } = this; f.at([x, y, z], () => puff(f, look, [0, r * .7, 0], [r, r * .85, r], seed, { ragged: 8, long: .14, fine: 8 })); return this }
  /** A small tree in a yard. */
  tree([x, y, z]: Vec, high: number, seed = 1, look = leaves(0x5d7340)) { const { f } = this, r = high * .27; f.at([x, y, z], () => { f.bent(w.wood(0x6b5b48), [[0, 0, 0], [.03, high * .3, .02], [0, high * .62, 0]], [high * .05, high * .036, high * .025], { round: 6 }); for (const [a, b, c, s] of [[0, .78, 0, 1], [.6, .6, .3, .78], [-.5, .62, .45, .74], [-.1, .58, -.62, .76]]) puff(f, look, [a * r, b * high, c * r], [r * s, r * s * .85, r * s], seed + a * 3, { ragged: 9, long: .15, fine: 8 }) }); return this }
  /** A bell under a little roof; it swings. */
  belfry([x, y, z]: Vec, s = 1, yaw = 0, roof = this.slates(.12)) {
    const { f } = this; f.at([x, y, z], [yaw, 0, 0], () => { for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(this.boards, [a * .13 * s, .21 * s, b * .13 * s], [.045 * s, .42 * s, .045 * s], { edge: 0 }); this.hip([0, .42 * s, 0], [.32 * s, .3 * s, .32 * s], { look: roof, over: .06, sweep: .2 }) })
    this.part({ at: [x, y + .38 * s, z], turn: [yaw, 0, 0], idle: u => ({ pitch: sway(u, .3, 0, 2) }) }, g => { g.turned(w.brass, [0, 0, 0], [[.1 * s, -.22 * s], [.095 * s, -.19 * s], [.06 * s, -.1 * s], [.045 * s, -.03 * s], [0, 0]], { round: 11 }); g.ball(iron, [0, -.22 * s, 0], [.022 * s, .03 * s, .022 * s], { round: 6 }) }); return this
  }
  /** A standard: a tall pole with a long flag, gold at its tip. */
  standard(spot: Vec, tall: number, long = .8, wide = .36, turn = 2.5) { return this.flag(spot, tall, { long, wide, turn, thick: .026, kind: 'swallow', look: this.flown }) }
  /** A long banner on a wall, with the star of the kingdom on it. */
  hanging(spot: Vec, yaw: number, wide = .34, long = .9, { look = this.hung, sign = true }: { look?: Paint; sign?: boolean } = {}) {
    const { f } = this, n = f.far ? 2 : 6, edge = w.cloth(shade(this.c.trim, .9)), at = (v: number, big = 1, out = 0) => Array.from({ length: n + 1 }, (_, k): Vec => { const u = k / n * 2 - 1, cut = v > .99 ? (1 - Math.abs(Math.abs(u) * 2 - 1)) * .16 * long * (n > 2 ? 1 : 0) - (Math.abs(u) < .01 ? .0 : 0) : 0; return [.05 + out + .016 * Math.cos(u * 7.5) * (.4 + v), -long * v - cut * .7, u * wide / 2 * big] })
    return f.at(spot, [yaw, 0, 0], () => {
      f.block(this.trim, [.03, .01, 0], [.03, .035, wide * 1.24], { edge: 0 }); const lines = [.0, .5, 1]; hide(f, look, lines.map(v => at(v)), { flip: true }); f.fine(() => { hide(f, edge, [at(.0, 1.02, .004).map(([x, y, z]): Vec => [x, y - .02, z]), at(.0, 1.02, .004).map(([x, y, z]): Vec => [x, y - .06, z])], { flip: true }); })
      if (sign) f.middle(() => { const many = 4, r = wide * .32, star4 = star(many, r, r * .36); for (let k = 0; k < many; k++) { const a = star4[k * 2], b = star4[k * 2 + 1], c = star4[(k * 2 + 7) % 8]; face(f, this.trim, .078, [c, a, b].map(([p, q]): Point2 => [p, q - long * .36])) } const mid = star4.filter((_, k) => k % 2); face(f, this.trim, .078, mid.map(([p, q]): Point2 => [p, q - long * .36])) })
    })
  }
  /** Flags in the kingdom's own dusty blue. */
  override get flown() { return w.silk(this.skin ? this.c.cloth : CLOTH_BLUE) }
  override get hung() { return w.cloth(this.skin ? this.c.cloth : CLOTH_BLUE) }
  /** A torch in a bracket. */
  torch([x, y, z]: Vec, yaw: number, s = 1) { const { f } = this; return f.at([x, y, z], [yaw, 0, 0], () => { f.block(iron, [.05 * s, 0, 0], [.1 * s, .03 * s, .03 * s], { edge: 0 }); f.at([.1 * s, -.05 * s, 0], [0, -.25, 0], () => { f.rod(this.boards, [0, 0, 0], .018 * s, .026 * s, .2 * s, { round: 6 }); f.rod(iron, [0, .17 * s, 0], .038 * s, .05 * s, .06 * s, { round: 7 }); f.ball(w.ember(0xe08a34), [0, .25 * s, 0], [.04 * s, .05 * s, .04 * s], { round: 7 }) }); this.breath('flame', [.15 * s, .23 * s, 0]) }) }
}

/** The line of an arch from its left foot over the top to its right one. */
export function bow(wide: number, tall: number, many = 8, pointed = false): Point2[] {
  const r = wide / 2; if (!pointed) return Array.from({ length: many + 1 }, (_, k): Point2 => { const a = PI - k / many * PI; return [Math.cos(a) * r, tall - r + Math.sin(a) * r] })
  // Two arcs, each about a point beyond the middle.
  const R = r * 1.5, rise = Math.sqrt(R * R - (R - r) ** 2), top = Math.acos((R - r) / R), n = Math.max(2, many >> 1), left = Array.from({ length: n + 1 }, (_, k): Point2 => { const a = k / n * top; return [R - r - Math.cos(a) * R, tall - rise + Math.sin(a) * R] })
  return [...left, ...left.slice(0, -1).reverse().map(([x, y]): Point2 => [-x, y])]
}
/** Half how wide an archway still is at a height. */
export function reach(wide: number, tall: number, y: number, pointed = false) { const line = bow(wide, tall, 16, pointed); if (y <= line[0][1]) return wide / 2; for (let k = 1; k < line.length / 2; k++) if (line[k][1] >= y) { const [a, b] = line[k - 1], [c, d] = line[k]; return -(a + (c - a) * (y - b) / (d - b || 1)) } return 0 }

/** The colours of a dress somebody has earned take the place of roof, cloth, trim and light. */
const dressed = (c: Colours, skin?: Skin): Colours => skin ? { ...c, roof: calm(skin.main), cloth: calm(skin.main), trim: calm(skin.edge), glow: skin.light, wall: blend(c.wall, calm(skin.main), .1) } : c
/** Makes the maker of a castle. The same castle is the same object every time somebody asks for it. */
export function castle(name: string, colours: Colours, plan: (t: Mason) => void): CastleMaker {
  const made = new Map<string, TowerKin>()
  return (level, skin) => {
    const key = `${level}${skin ? ` ${skin.main} ${skin.edge} ${skin.light} ${skin.variant}` : ''}`; let kin = made.get(key)
    if (!kin) { const c = dressed(colours, skin), dry = new Mason(new Smith(2), level, c, skin); plan(dry); made.set(key, kin = { model: { name: `castle ${name} ${key}`, rig: gadget(dry.parts, { frames: 96, middle: 1 }), build: f => { plan(new Mason(f, level, c, skin)) }, fine: .5 }, crew: dry.crew, round: 5.5 }) }
    return kin
  }
}
/** Something built that is no castle but has moving parts all the same. `upper` ones turn with the aim. */
export function built(name: string, colours: Colours, plan: (t: Mason) => { waist?: number } | void, more: Partial<Model> = {}): Model {
  const dry = new Mason(new Smith(2), 1, colours), { waist = 0 } = plan(dry) ?? {}
  return { name, rig: gadget(dry.parts, { upper: dry.upper, waist, frames: 96, middle: 1 }), build: f => { plan(new Mason(f, 1, colours)) }, ...more }
}
