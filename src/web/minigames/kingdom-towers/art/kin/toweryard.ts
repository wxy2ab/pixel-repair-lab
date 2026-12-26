// The builders' yard: what all towers are put together from. A tower is told in one go, its walls, its moving parts and the people
// on it, so that a part and the bone it hangs on can never get out of step.
import { gadget, type Moving, sway } from '../gadget'
import type { Crew, Skin, TowerKin, TowerMaker } from '../kin'
import type { Model } from '../../scene/cast'
import * as w from '../wear'
import { blend, type Paint, type Point2, shade, Smith, type Vec } from '../smith'

export { kick, sway, swell } from '../gadget'
export { w, blend, shade, type Paint, type Point2, type Vec, type Smith }
export const PI = Math.PI
/** Lays down along the way ahead what is built upwards; turns a plate so that it looks ahead. */
export const AHEAD: Vec = [0, -PI / 2, 0], FACING: Vec = [PI / 2, 0, 0]
export type Level = 1 | 2 | 3 | 4 | 5
/** What a kind of tower is painted with. An earned dress puts its own colours in place of some of them. */
export interface Colours { roof: number; cloth: number; trim: number; glow: number; wall: number; wood: number }

export const FIELD = 0x8f887a, EARTH = 0x7d6a50, SLATE = 0x59626f, STRAW = 0xb59d6c, ROPE = 0xbb9d6c, BLUE = 0x2f62b0
export const iron = w.iron(0x4d5159), steel = w.metal(0xa6afb9), silver = w.polished(0xc4ccd6), rope = w.plain(ROPE), soot = w.matt(0x24222a), night = w.glass(0x26303e), straw = w.thatch(STRAW), bark = w.wood(0x5e4630), chalk = w.plain(0xe9e2d2)

/** Takes the loudness out of a colour, so that it goes with wood and stone. */
export const calm = (c: number, by = .32) => { const v = [c >> 16 & 255, c >> 8 & 255, c & 255], grey = v[0] * .35 + v[1] * .5 + v[2] * .15; if (v[0] > v[1] + 50 && v[2] > v[1] + 20) by = Math.max(by, .54); return v.reduce((sum, x) => sum << 8 | Math.round((x + (grey - x) * by) * .94), 0) }
export const arch = (wide: number, high: number, many = 6): Point2[] => [[-wide / 2, 0], [wide / 2, 0], ...Array.from({ length: many + 1 }, (_, k): Point2 => { const a = k / many * PI; return [Math.cos(a) * wide / 2, high - wide / 2 + Math.sin(a) * wide / 2] })]
export const lancet = (wide: number, high: number): Point2[] => [[-wide / 2, 0], [wide / 2, 0], [wide / 2, high * .6], [wide * .32, high * .82], [0, high], [-wide * .32, high * .82], [-wide / 2, high * .6]]
export const star = (many: number, out: number, inner: number): Point2[] => Array.from({ length: many * 2 }, (_, k) => { const a = k / many * PI + PI / 2, r = k % 2 ? inner : out; return [Math.cos(a) * r, Math.sin(a) * r] })

/** Like something turned on a lathe, but with corners: pairs of the distance to a face and height. The first face looks ahead. */
export function prism(f: Smith, look: Paint, spot: Vec, sides: number, line: readonly Point2[], { turn = 0, wide = 1, cap = true }: { turn?: number; wide?: number; cap?: boolean } = {}) {
  const points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], out = 1 / Math.cos(PI / sides), corner = (k: number, r: number, y: number): Vec => { const a = (k - .5) / sides * PI * 2; return [Math.cos(a) * r * out, y, Math.sin(a) * r * out * wide] }
  for (let j = 1; j < line.length; j++) {
    const [r0, y0] = line[j - 1], [r1, y1] = line[j], dy = y1 - y0, dr = r1 - r0, l = Math.hypot(dy, dr)
    if (l < 1e-6) continue
    for (let k = 0; k < sides; k++) {
      const m = k / sides * PI * 2, n: Vec = [Math.cos(m) * dy / l, -dr / l, Math.sin(m) * dy / l], at = points.length
      points.push(corner(k, r0, y0), corner(k + 1, r0, y0), corner(k, r1, y1), corner(k + 1, r1, y1)); normals.push(n, n, n, n)
      if (r0 > 1e-4) tris.push(at, at + 2, at + 1); if (r1 > 1e-4) tris.push(at + 1, at + 2, at + 3)
    }
  }
  const [r, y] = line[line.length - 1]
  if (cap && r > 1e-4) { const at = points.length; points.push([0, y, 0]); normals.push([0, 1, 0]); for (let k = 0; k <= sides; k++) { points.push(corner(k, r, y)); normals.push([0, 1, 0]); if (k) tris.push(at, at + k + 1, at + k) } }
  return f.at(spot, [turn, 0, 0], () => { f.mesh(look, points, normals, tris) })
}

/** A short rod that sticks out of a spot in any direction, from `near` to `far` away from it. */
export function spike(f: Smith, look: Paint, [x, y, z]: Vec, [a, b, c]: Vec, near: number, far: number, r: number) { const l = Math.hypot(a, b, c), dx = a / l, dy = b / l, dz = c / l; return f.at([x + dx * near, y + dy * near, z + dz * near], [Math.hypot(dx, dz) < 1e-5 ? 0 : Math.atan2(dz, dx), Math.asin(dy), 0], () => { f.pipe(look, [0, 0, 0], r, r * .7, far - near, 5) }) }

/** A chain of few, stout links; the smith's own is made for what hangs on a belt. */
export function links(f: Smith, look: Paint, a: Vec, b: Vec, sag = .1, r = .062) {
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d), n = Math.max(2, Math.round(long / (r * 2.5))), at = (u: number): Vec => [a[0] + d[0] * u, a[1] + d[1] * u - Math.sin(u * PI) * sag, a[2] + d[2] * u]
  if (f.far) return f.bent(look, Array.from({ length: 5 }, (_, k) => at(k / 4)), r * .42, { round: 4 })
  for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n), x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], l = Math.hypot(x, y, z) * .66, flat = Math.hypot(x, z); f.at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [flat < 1e-4 ? 0 : Math.atan2(z, x), Math.atan2(y, flat), k % 2 ? PI / 2 : 0], () => { f.bent(look, [[-l, 0, 0], [-l * .55, r * .6, 0], [l * .55, r * .6, 0], [l, 0, 0], [l * .55, -r * .6, 0], [-l * .55, -r * .6, 0], [-l, 0, 0]], r * .27, { round: 4 }) }) }
  return f
}
/** Wire wound round something that stands upright. */
export const coil = (f: Smith, look: Paint, [x, y, z]: Vec, r0: number, r1: number, high: number, turns: number, thick: number) => { const n = Math.round(turns * (f.far ? 7 : 11)); return f.bent(look, Array.from({ length: n + 1 }, (_, k): Vec => { const u = k / n, a = u * turns * PI * 2, r = r0 + (r1 - r0) * u; return [x + Math.cos(a) * r, y + high * u, z + Math.sin(a) * r] }), thick, { round: 5 }) }

/** A wing with real feathers: the arm, a row of long ones in `dark` and a row of short ones in `look` over their roots. The shoulder is
 * the middle, `side` is 1 for the right one, and `up` says how high it is held: 0 flat, 1.3 nearly upright. */
export function wing(f: Smith, look: Paint, dark: Paint, side: number, { span = 1, chord = .5, up = .6, many = 9, arm = .07 }: { span?: number; chord?: number; up?: number; many?: number; arm?: number } = {}) {
  const sy = Math.sin(up), cy = Math.cos(up), n: Vec = [0, cy, -sy * side], bone = (u: number, off = 0): Vec => { const e = span * u * .66, lift = span * .1 * Math.sin(u * PI) + off; return [span * (.17 * Math.sin(u * PI * .85) - .1 * u), sy * e + cy * lift, (cy * e - sy * lift) * side] }
  const row = (paint: Paint, count: number, long: number, off: number, grow: number) => {
    const points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], k9 = f.far > 1 ? Math.ceil(count / 2) : count
    for (let k = 0; k < k9; k++) {
      const u = (k + .4) / k9, p = 1.3 * u ** 1.5, c = Math.cos(p), s = Math.sin(p), l = long * (.74 + grow * u), w = span * .66 / k9 * (.86 + .3 * u), at = bone(u, off - .005 * span * k)
      const to = (d: number, q: number): Vec => [at[0] - c * d + s * q, at[1] + sy * (s * d + c * q), at[2] + cy * side * (s * d + c * q)]
      for (const face of [1, -1]) { const i = points.length; points.push(to(0, -w), to(0, w), to(l * .68, w * .98), to(l * .68, -w * .98), to(l, w * .1)); for (let q = 0; q < 5; q++) normals.push([n[0] * face, n[1] * face, n[2] * face]); tris.push(...(face * side < 0 ? [i, i + 1, i + 2, i, i + 2, i + 3, i + 3, i + 2, i + 4] : [i, i + 2, i + 1, i, i + 3, i + 2, i + 3, i + 4, i + 2])) }
    }
    f.mesh(paint, points, normals, tris)
  }
  row(dark, many, chord, 0, .7); row(look, Math.max(4, many - 2), chord * .56, .018 * span, .4)
  return f.bent(look, [bone(0), bone(.34), bone(.7), bone(1.02)], [arm, arm * .86, arm * .56, arm * .2], { round: 7 })
}

export class Yard {
  readonly parts: Moving[] = []; readonly upper: number[] = []; readonly crew: Crew[] = []
  private readonly stack = [0]; private aside = 0; private flags = 0
  /** How far the footing reaches, how high its top lies, and how high the whole tower stands. */
  readonly r: number; readonly y: number; readonly h: number
  /** `spec` is what the tower has specialised in, by the name the rules give it; empty below level 5. */
  constructor(readonly f: Smith, readonly lv: Level, readonly spec: string, readonly c: Colours, readonly skin?: Skin) {
    this.r = this.pick(1.15, 1.19, 1.23, 1.28, 1.32); this.y = this.pick(.13, .2, .3, .32, .34); this.h = this.pick(2.7, 3.2, 3.7, 4.2, 4.7)
  }
  /** One value for every level. */
  pick<T>(...of: readonly [T, T, T, T, T]): T { return of[this.lv - 1] }
  is(...specs: string[]) { return specs.includes(this.spec) }
  private get bone() { return this.stack[this.stack.length - 1] }
  /** A piece with a bone of its own. It hangs on whatever is being built just now; `head` turns with the aim. Never inside `at`, `fine` or `middle`. */
  part({ head = false, ...way }: Omit<Moving, 'on'> & { head?: boolean }, work: (f: Smith) => void = () => {}) {
    const on = this.bone, bone = this.parts.push({ ...way, on }); if (head || this.upper.includes(on)) this.upper.push(bone)
    this.stack.push(bone); this.f.on(bone); work(this.f); this.stack.pop(); this.f.on(on); return bone
  }
  /** Wood that lies across shows its grain the right way only on a bone turned by a quarter: there x is to the right and z is back. */
  across(work: (f: Smith) => void) { if (!this.aside) this.aside = this.part({ at: [0, 0, 0], turn: [PI / 2, 0, 0] }); this.f.on(this.aside); work(this.f); this.f.on(this.bone); return this }
  man(model: Model, at: Vec, does: Crew['does'], more: Partial<Crew> = {}) { this.crew.push({ model, at, does, size: .78, ...more }); return this }

  // ---- what things are made of -----------------------------------------------------------------------------
  drum(size = .3, by = 1) { return w.stones(shade(this.c.wall, by), size, true) }
  wall(size = .3, by = 1) { return w.stones(shade(this.c.wall, by), size) }
  tiles(size = .17) { return w.shingles(this.c.roof, size) }
  slates(size = .17) { return w.shingles(this.c.roof, size, true) }
  timber(by = 1) { return w.wood(shade(this.c.wood, by)) }
  beamwood(by = 1) { return w.pole(shade(this.c.wood, by)) }
  get trim() { return w.metal(this.c.trim) }
  get bright() { return w.polished(shade(this.c.trim, 1.14)) }
  get light() { return w.lamp(this.c.glow) }
  get stone_() { return w.gem(this.c.glow) }
  /** The kingdom's blue, until a specialisation or an earned dress brings its own colour. Flags stay blue. */
  get hung() { return this.skin || this.spec ? w.cloth(this.c.cloth) : w.dyed(0xffffff) }
  get flown() { return w.silk(this.skin ? this.c.cloth : BLUE) }
  get dress() { return w.cloth(this.c.cloth) }

  // ---- the ground it stands on -----------------------------------------------------------------------------
  /** Trodden earth and field stones, then steps of dressed stone, richer with every level. A specialised tower may ring itself with
   *  spikes or with light. */
  footing(sides = 0, edge?: 'spikes' | 'light') {
    const { f, lv, r, y } = this, step = (look: Paint, line: readonly Point2[]) => { if (sides) prism(f, look, [0, 0, 0], sides, line); else f.turned(look, [0, 0, 0], line, { round: 22 }) }
    if (lv === 1) {
      f.turned(w.rock(EARTH), [0, 0, 0], [[r * .97, 0], [r * .9, .08], [r * .78, y], [0, y]], { round: 16 })
      f.around(f.far > 1 ? 8 : 12, r * .9, ([x, , z], a, k) => f.rock(w.rock([0x958e80, 0x837c70, 0xa0998a][k % 3]), [x, .06, z], [.15 + .025 * (k % 3), .1 + .035 * (k * 5 % 4) / 2, .2], k * 7 + 3, { fine: 0, turn: [a, 0, 0], rough: .14 }))
      return this
    }
    const low = this.drum(.36, .92), top = this.drum(.32)
    if (lv === 2) step(top, [[r, 0], [r, .1], [r - .05, .13], [r - .09, y - .02], [r - .13, y], [0, y]])
    else step(low, [[r, 0], [r, .12], [r - .04, .15], [r - .15, .16], [r - .15, y - .03], [r - .19, y], [0, y]])
    if (lv >= 4) { if (!sides) f.hoop(this.trim, [0, .155, 0], r - .09, .02, { round: 24, tall: .7 }); else f.middle(() => prism(f, this.trim, [0, 0, 0], sides, [[r - .02, .1], [r + .012, .11], [r + .012, .145], [r - .02, .155]], { cap: false })) }
    if (edge === 'spikes') f.around(f.far > 1 ? 4 : 8, r - .1, ([x, , z], a) => f.at([x, .02, z], [a, 0, 0], () => f.plate(steel, [0, 0, 0], [[.1, 0], [.13, .16], [.02, .56], [-.06, .2], [-.06, 0]], .07, { sharp: true })), .5)
    if (edge === 'light') { f.turned(this.light, [0, .158, 0], [[r - .13, 0], [r - .06, .004], [r - .06, .012], [r - .13, .012]], { round: 24 }); f.around(4, r - .1, ([x, , z], a) => f.at([x, .12, z], [a, 0, 0], () => { f.block(top, [0, .1, 0], [.17, .24, .17], { edge: .18, taper: [.8, .8] }); f.gem(this.stone_, [0, .2, 0], .065, .26, { sides: 5, foot: .2 }) }), .5) }
    return this
  }

  // ---- walls and decks -------------------------------------------------------------------------------------
  /** A beam from one spot to another. */
  beam(look: Paint, a: Vec, b: Vec, thick = .1, { edge = .14, flat = 1 }: { edge?: number; flat?: number } = {}) {
    const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d), yaw = Math.atan2(d[2], d[0]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]))
    this.f.block(look, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [long, thick * flat, thick], { edge, turn: [Math.hypot(d[0], d[2]) < 1e-4 ? 0 : yaw, pitch, 0] }); return this
  }
  /** A round floor of planks. */
  planks(spot: Vec, r: number, { look = this.c.wood, many = 9, thick = .06 }: { look?: number; many?: number; thick?: number } = {}) {
    const { f } = this
    if (f.far) f.turned(w.pole(look), spot, [[r * .97, -thick], [r, -thick * .5], [r * .98, 0], [0, 0]], { round: 14 })
    else for (let k = 0; k < many; k++) { const z = ((k + .5) / many * 2 - 1) * r, half = Math.sqrt(Math.max(.02, r * r - z * z)) * (.97 + .05 * (k * 7 % 3) / 2); f.block(w.pole(shade(look, .88 + .08 * (k * 5 % 4))), [spot[0], spot[1] - thick / 2, spot[2] + z], [half * 2, thick, r * 2 / many * .95], { edge: .16 }) }
    return this
  }
  /** A fighting deck: corbels that carry it, a floor, a breastwork with teeth. */
  deck(y: number, r: number, { look = this.drum(.24), many = 10, high = .34, sides = 0, wall = .11, teeth = true, corbels = many, caps, under = .3, shift = 0 }: { look?: Paint; many?: number; high?: number; sides?: number; wall?: number; teeth?: boolean; corbels?: number; caps?: Paint; under?: number; shift?: number } = {}) {
    const { f } = this, ring = (line: readonly Point2[]) => { if (sides) prism(f, look, [0, y, 0], sides, line, { cap: false }); else f.turned(look, [0, y, 0], line, { round: 20 }) }
    if (corbels) f.middle(() => f.around(corbels, r - .13, ([x, , z], a) => f.block(look, [x, y - under * .55, z], [.2, under * .7, .11], { edge: 0, turn: [a, 0, 0], taper: [1.35, 1], lean: [.035, 0] }), .5))
    ring([[r - .14, -.13], [r, -.06], [r + .015, 0], [r + .015, high * .5], [r - wall, high * .5], [r - wall, 0], [0, 0]])
    if (teeth) f.around(many, r - wall * .46, ([x, , z], a) => { f.block(look, [x, y + high * .74, z], [wall * 1.12, high * .52, PI * 2 * r / many * .56], { edge: .12, turn: [a, 0, 0] }); if (caps) f.block(caps, [x, y + high * 1.02, z], [wall * 1.35, .035, PI * 2 * r / many * .62], { edge: .2, turn: [a, 0, 0] }) }, shift)
    return this
  }
  /** A pointed roof on a bone of its own, so that its tiles lie around it in rings. `spot` is the middle of its eaves. */
  cone([x, y, z]: Vec, r: number, h: number, { look = this.tiles(), sides = 0, bell = .16, round = 16, top = true, work }: { look?: Paint; sides?: number; bell?: number; round?: number; top?: boolean; work?: (f: Smith) => void } = {}) {
    this.part({ at: [x, y + h, z] }, f => {
      const line: Point2[] = [[r * .86, -h + .01], [r * 1.06, -h - .025], [r * 1.07, -h + .02], [r * (.74 - bell * .55), -h * .62], [r * (.38 - bell * .5), -h * .28], [.014, 0]]
      if (sides) prism(f, look, [0, 0, 0], sides, line); else f.turned(look, [0, 0, 0], line, { round, crease: .9 })
      if (top) { f.ball(this.trim, [0, .02, 0], [.045, .05, .045], { round: 8 }); f.rod(this.trim, [0, .04, 0], .018, .003, .2, { round: 6 }) }
      work?.(f)
    }); return this
  }
  /** A roof with two slopes over a house. `spot` is the middle at the height of the eaves; it runs along x before it is turned. */
  gable(spot: Vec, [long, high, wide]: Vec, { look = this.slates(), turn = 0, over = .12, ends, boards = this.timber(.8), thick = .07 }: { look?: Paint; turn?: number; over?: number; ends?: Paint; boards?: Paint | null; thick?: number } = {}) {
    const { f } = this, a = Math.atan2(high, wide / 2), s = Math.hypot(high, wide / 2), out = over * .9
    return f.at(spot, [turn, 0, 0], () => {
      if (ends) for (const x of [-1, 1]) f.plate(ends, [x * (long / 2 - .05), 0, 0], [[-wide / 2, -.01], [wide / 2, -.01], [0, high]], .08, { turn: FACING, edge: 0 })
      // Not `both`: that would mirror across the whole model and not across this house, once it is turned.
      for (const z of [-1, 1]) {
        f.block(look, [0, high / 2 - Math.sin(a) * out / 2 + .03, z * (wide / 4 + Math.cos(a) * out / 2)], [long + over * 2, thick, s + out], { edge: .2, turn: [0, 0, z * a] })
        if (boards) for (const x of [-1, 1]) f.block(boards, [x * (long / 2 + over), high / 2 - Math.sin(a) * out / 2 + .03, z * (wide / 4 + Math.cos(a) * out / 2)], [.05, thick * 1.7, s + out + .03], { edge: .15, turn: [0, 0, z * a] })
      }
      f.block(boards ?? look, [0, high + .055, 0], [long + over * 2.3, .075, .09], { edge: .3 })
    })
  }

  // ---- openings --------------------------------------------------------------------------------------------
  window(spot: Vec, yaw: number, wide = .15, high = .32, { lit = this.lv > 3, frame = this.drum(.4, 1.12), kind = arch, sill = true }: { lit?: boolean; frame?: Paint; kind?: (wide: number, high: number) => Point2[]; sill?: boolean } = {}) {
    const { f } = this
    return f.at(spot, [yaw, 0, 0], () => {
      f.middle(() => f.plate(frame, [0, -.035, 0], kind(wide + .1, high + .09), .08, { turn: FACING, edge: .25 }))
      f.plate(lit ? this.light : night, [.024, 0, 0], kind(wide, high), .06, { turn: FACING, edge: 0 })
      if (sill) f.block(frame, [.045, -.03, 0], [.09, .045, wide + .15], { edge: .2 })
      f.fine(() => { f.block(w.ebony, [.06, high * .46, 0], [.014, high * .92, .018], { edge: 0 }); f.block(w.ebony, [.06, high * .4, 0], [.014, .018, wide], { edge: 0 }) })
    })
  }
  /** A door with its frame. Towers that send somebody out give it the name the battle looks for. */
  door(spot: Vec, yaw: number, wide = .46, high = .72, { look = this.timber(.8), frame = this.drum(.4, 1.12), named = false, open = false, kind = arch }: { look?: Paint; frame?: Paint; named?: boolean; open?: boolean; kind?: (wide: number, high: number) => Point2[] } = {}) {
    const { f } = this
    return f.at(spot, [yaw, 0, 0], () => {
      f.plate(frame, [0, 0, 0], kind(wide + .2, high + .11), .16, { turn: FACING, edge: .18 }); f.plate(soot, [.04, 0, 0], kind(wide, high), .1, { turn: FACING, edge: 0 })
      if (!open) { f.plate(look, [.065, 0, 0], kind(wide * .96, high * .97), .08, { turn: FACING, edge: 0 }); f.fine(() => { for (const y of [.2, .62]) f.block(iron, [.11, high * y, 0], [.02, .05, wide * .92], { edge: .2 }); f.hoop(this.trim, [.13, high * .42, wide * .26], .04, .01, { round: 8, turn: [0, 0, PI / 2] }) }) }
      f.block(frame, [.16, .015, 0], [.22, .06, wide + .24], { edge: .2 })
      if (named) f.mark('door', [.42, 0, 0])
    })
  }

  // ---- what flies, hangs and shines ------------------------------------------------------------------------
  /** A pole with a flag that flutters. */
  flag([x, y, z]: Vec, tall: number, { long = .52, wide = .27, look = this.flown, kind = 'swallow', turn = 2.5, thick = .02, tip = this.trim, pole = this.timber(.75) }: { long?: number; wide?: number; look?: Paint; kind?: 'swallow' | 'pennon' | 'square'; turn?: number; thick?: number; tip?: Paint; pole?: Paint } = {}) {
    const { f } = this, shift = this.flags++ * .37; f.rod(pole, [x, y, z], thick * 1.15, thick * .8, tall, { round: 6 }); f.gem(tip, [x, y + tall - .01, z], .036, .12, { sides: 5, foot: .3 })
    this.part({ at: [x, y + tall - .03, z], turn: [turn, 0, 0], idle: t => ({ yaw: sway(t, .16, shift) + sway(t, .05, shift, 3), roll: sway(t, .05, shift, 2) }) }, g => {
      const n = 6; g.sheet(look, Array.from({ length: n + 1 }, (_, i): Vec[] => { const u = i / n, a = long * u, h = wide * (kind === 'pennon' ? 1 - u * .94 : 1 - u * .16), mid = wide * .5 + .02 * u; return [[a, -mid + h / 2, 0], [kind === 'swallow' && i === n ? a - long * .24 : a, -mid, 0], [a, -mid - h / 2, 0]] }))
    }); return this
  }
  /** A banner that hangs from a rod on a wall. */
  banner(spot: Vec, yaw: number, wide = .32, long = .7, { look = this.hung, sign = true, tails = 1 }: { look?: Paint; sign?: boolean; tails?: number } = {}) {
    const { f } = this
    return f.at(spot, [yaw, 0, 0], () => {
      f.rod(this.trim, [.03, 0, -wide * .6], .016, .016, wide * 1.2, { round: 6, turn: [0, 0, PI / 2] }); f.drape(look, [.035, 0, 0], wide, long, { folds: 2, deep: .016, tails })
      if (sign) f.middle(() => f.plate(this.trim, [.06, -long * .36, 0], star(4, wide * .3, wide * .11), .02, { turn: FACING, edge: 0 }))
    })
  }
  /** A lamp on a bracket. */
  lantern(spot: Vec, yaw: number, size = 1) {
    const { f } = this, s = size
    return f.at(spot, [yaw, 0, 0], () => { f.block(iron, [.08 * s, .02, 0], [.18 * s, .025, .025], { edge: 0 }); f.at([.15 * s, -.17 * s, 0], () => { f.gem(this.light, [0, 0, 0], .055 * s, .15 * s, { sides: 6, tip: .15, foot: .1 }); f.turned(iron, [0, .13 * s, 0], [[.075 * s, 0], [.02 * s, .05 * s], [0, .06 * s]], { round: 7 }) }) })
  }
  /** A bowl of glowing coals. */
  brazier([x, y, z]: Vec, r = .13, high = .3) {
    const { f } = this; f.rod(iron, [x, y, z], r * .34, r * .2, high, { round: 6 }); f.turned(iron, [x, y + high, z], [[r * .3, -.02], [r * .95, r * .5], [r * 1.05, r * .85], [r * .85, r * .82], [r * .5, r * .5]], { round: 9 }); f.ball(w.ember(0xe87a28), [x, y + high + r * .7, z], [r * .78, r * .5, r * .78], { round: 8, from: .4 }); return this
  }
  gear(look: Paint, spot: Vec, r: number, teeth: number, thick = .06, turn: Vec = [0, 0, 0]) {
    const { f } = this, line: Point2[] = []; const n = f.far ? Math.max(5, Math.round(teeth * .6)) : teeth
    for (let k = 0; k < n; k++) for (const [a, s] of [[-.28, .82], [-.2, 1], [.2, 1], [.28, .82]]) { const b = (k + a) / n * PI * 2; line.push([Math.cos(b) * r * s, Math.sin(b) * r * s]) }
    return f.at(spot, turn, () => { f.plate(look, [0, 0, 0], line, thick, { edge: .1 }); f.rod(iron, [0, 0, -thick], r * .22, r * .22, thick * 2, { round: 7, turn: [0, 0, PI / 2] }) })
  }
  /** A spoked wheel that stands upright and rolls ahead. */
  wheel(look: Paint, spot: Vec, r: number, spokes = 6, thick = .035, turn: Vec = [0, 0, 0]) {
    const { f } = this
    return f.at(spot, turn, () => { f.hoop(look, [0, 0, 0], r, thick, { round: 16, turn: [0, 0, PI / 2] }); f.rod(iron, [0, 0, -thick * 1.6], r * .2, r * .2, thick * 3.2, { round: 7, turn: [0, 0, PI / 2] }); for (let k = 0, n = f.far > 1 ? Math.min(4, spokes) : spokes; k < n; k++) f.at([0, 0, 0], [0, k / n * PI * 2, 0], () => f.pipe(look, [r * .12, 0, 0], thick * .6, thick * .5, r * .86, 5)) })
  }
  ladder(a: Vec, b: Vec, wide = .3, look = this.timber(.95)) {
    const { f } = this, d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], yaw = Math.atan2(d[2], d[0]), sx = -Math.sin(yaw) * wide / 2, sz = Math.cos(yaw) * wide / 2, many = Math.round(Math.hypot(...d) / .2)
    for (const s of [-1, 1]) this.beam(look, [a[0] + sx * s, a[1], a[2] + sz * s], [b[0] + sx * s, b[1], b[2] + sz * s], .045, { edge: 0 })
    f.middle(() => { for (let k = 1; k < many; k++) { const t = k / many; f.block(look, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], [.03, .03, wide], { edge: 0, turn: [yaw, 0, 0] }) } }); return this
  }
  barrel(spot: Vec, r = .13, high = .32, { look = this.timber(), hoop = iron, turn = [0, 0, 0] }: { look?: Paint; hoop?: Paint; turn?: Vec } = {}) { const { f } = this; return f.at(spot, turn, () => { f.turned(look, [0, 0, 0], [[r * .8, 0], [r, high * .5], [r * .8, high], [r * .7, high - .02], [0, high - .02]], { round: 10 }); for (const y of [.2, .78]) f.hoop(hoop, [0, high * y, 0], r * .9, .013, { round: 10, tall: 1.6 }) }) }
  crate(spot: Vec, [wd, h, d]: Vec, yaw = 0) { const { f } = this; return f.at([spot[0], spot[1] + h / 2, spot[2]], [yaw, 0, 0], () => { f.block(this.timber(1.05), [0, 0, 0], [wd, h, d], { edge: .06 }); f.fine(() => { for (const y of [-1, 1]) f.block(this.timber(.7), [0, y * h * .42, 0], [wd * 1.05, h * .12, d * 1.05], { edge: 0 }) }) }) }
  /** A little heap of balls. */
  balls(spot: Vec, r = .085, look: Paint = iron) { const { f } = this; f.around(3, r * 1.12, ([x, , z]) => f.ball(look, [spot[0] + x, spot[1] + r, spot[2] + z], [r, r, r], { round: 9 })); f.ball(look, [spot[0], spot[1] + r * 2.5, spot[2]], [r, r, r], { round: 9 }); return this }
  /** Crystals that grow out of the ground. */
  crystals(spot: Vec, size: number, look: Paint = this.stone_, many = 5) { const { f } = this; f.gem(look, spot, .1 * size, .5 * size, { sides: 5, foot: .02 }); f.around(many - 1, .1 * size, ([x, , z], a, k) => f.gem(look, [spot[0] + x, spot[1], spot[2] + z], (.05 + .015 * (k % 2)) * size, (.24 + .07 * (k % 3)) * size, { sides: 5, foot: .02, turn: [a, -.45, 0] }), .3); return this }

  /** What an earned dress puts on top of a tower: every kind and form has its own. */
  crest(which: readonly [Crest, Crest], size = 1, spot: Vec = [0, 0, 0]) {
    if (!this.skin) return this
    const { f } = this, s = size * 1.3, edge = this.trim, main = w.cloth(this.c.cloth), glow = this.stone_, what = which[this.skin.variant % 2]
    return f.at(spot, () => {
      if (what === 'feathers') f.both(() => { for (let k = 0; k < 4; k++) f.blade(k % 2 ? edge : main, [0, 0, .05 * s], [-.08 * s, (.5 - k * .1) * s, (.16 + k * .15) * s], .07 * s, .6) })
      else if (what === 'sun') { f.hoop(edge, [0, .28 * s, 0], .2 * s, .026 * s, { round: 18, turn: [0, 0, PI / 2] }); f.around(10, .2 * s, ([x, , z], a) => f.at([0, .28 * s, 0], [PI / 2, 0, 0], () => f.blade(edge, [x * 1.1, z * 1.1, 0], [x * (1.7 + .3 * Math.sin(a * 5)), z * (1.7 + .3 * Math.sin(a * 5)), 0], .035 * s, .3))); f.ball(glow, [0, .28 * s, 0], [.06 * s, .11 * s, .11 * s], { round: 10 }) }
      else if (what === 'ice') { f.gem(w.ice(0xa8dcf4), [0, -.03, 0], .085 * s, .62 * s, { sides: 6, foot: .02 }); f.both(() => { f.gem(w.ice(0xc4ecfa), [0, 0, .06 * s], .06 * s, .44 * s, { sides: 6, foot: .02, turn: [0, 0, .5] }); f.gem(w.ice(0x90c8ec), [.02, 0, .1 * s], .04 * s, .3 * s, { sides: 5, foot: .02, turn: [0, 0, 1] }) }) }
      else if (what === 'trident') { f.rod(edge, [0, 0, 0], .024 * s, .022 * s, .34 * s, { round: 7 }); f.blade(edge, [0, .3 * s, 0], [0, .72 * s, 0], .05 * s, .3); f.both(() => { f.bent(edge, [[0, .3 * s, 0], [0, .34 * s, .13 * s], [0, .46 * s, .17 * s]], .02 * s, { round: 6 }); f.blade(edge, [0, .44 * s, .17 * s], [0, .66 * s, .15 * s], .036 * s, .3) }); f.ball(glow, [0, .3 * s, 0], [.05 * s, .05 * s, .05 * s], { round: 8 }) }
      else if (what === 'rings') { for (const [r, a] of [[.27, .5], [.21, -.7], [.15, 1.4]]) f.hoop(edge, [0, .3 * s, 0], r * s, .016 * s, { round: 18, turn: [a, a, 0] }); f.ball(glow, [0, .3 * s, 0], [.08 * s, .08 * s, .08 * s], { round: 10 }) }
      else if (what === 'blossom') { for (let k = 0; k < 3; k++) f.at([0, (.14 + .12 * k) * s, (k - 1) * .2 * s], [k * 2, .3, 0], () => { f.around(5, .085 * s, ([x, , z], a) => f.ball(main, [x, 0, z], [.075 * s, .022 * s, .05 * s], { round: 7, turn: [a, .3, 0] })); f.ball(edge, [0, .02 * s, 0], [.04 * s, .035 * s, .04 * s], { round: 7 }) }) }
      else if (what === 'cage') { for (let k = 0; k < 6; k++) f.at([0, 0, 0], [k / 6 * PI * 2, 0, 0], () => f.bent(edge, [[.05 * s, 0, 0], [.2 * s, .14 * s, 0], [.19 * s, .32 * s, 0], [.02 * s, .5 * s, 0]], .013 * s, { round: 5 })); f.ball(glow, [0, .22 * s, 0], [.08 * s, .09 * s, .08 * s], { round: 9 }); f.gem(edge, [0, .48 * s, 0], .03 * s, .14 * s, { sides: 5 }) }
      else if (what === 'star') { f.plate(edge, [0, .3 * s, 0], star(5, .3 * s, .13 * s), .06 * s, { turn: FACING, sharp: true }); f.ball(glow, [0, .3 * s, 0], [.05 * s, .07 * s, .07 * s], { round: 9 }) }
      else if (what === 'fork') f.both(() => { f.bent(edge, [[0, 0, 0], [0, .12 * s, .2 * s], [0, .3 * s, .2 * s]], .026 * s, { round: 6 }); f.at([0, .3 * s, .2 * s], () => { f.plate(edge, [0, 0, 0], [[-.05 * s, 0], [.05 * s, 0], [.0, .16 * s], [.07 * s, .16 * s], [-.04 * s, .4 * s], [-.01 * s, .22 * s], [-.07 * s, .22 * s]], .03 * s, { turn: FACING, sharp: true }) }) })
      else if (what === 'moon') { f.plate(edge, [0, .32 * s, 0], Array.from({ length: 15 }, (_, k): Point2 => { const out = k < 8, a = out ? -2.5 + k / 7 * 5 : 2.2 - (k - 8) / 6 * 4.4, r = out ? .3 : .24; return [(Math.sin(a) * r) * s, (-Math.cos(a) * r + (out ? 0 : .09)) * s] }), .05 * s, { turn: FACING, sharp: true }); f.ball(glow, [0, .36 * s, 0], [.05 * s, .06 * s, .06 * s], { round: 9 }) }
      else if (what === 'horns') f.both(() => { f.horn(edge, [[0, 0, .05 * s], [.02 * s, .1 * s, .26 * s], [.05 * s, .32 * s, .36 * s], [.1 * s, .56 * s, .28 * s]], .055 * s); f.horn(main, [[0, 0, .03 * s], [.03 * s, .16 * s, .12 * s], [.06 * s, .4 * s, .14 * s]], .04 * s) })
      else if (what === 'honey') { for (const [y, z] of [[.12, 0], [.3, .1], [.3, -.1], [.12, .2], [.12, -.2], [.48, 0]]) f.rod(k_(edge, glow, y + z), [-.04 * s, y * s, z * s], .1 * s, .1 * s, .08 * s, { round: 6, turn: AHEAD }) }
      else if (what === 'lamps') f.both(() => { f.bent(edge, [[0, 0, 0], [0, .3 * s, .06 * s], [0, .36 * s, .26 * s]], .018 * s, { round: 5 }); f.gem(this.light, [0, .1 * s, .26 * s], .065 * s, .2 * s, { sides: 6, tip: .3, foot: .25 }); f.turned(edge, [0, .28 * s, .26 * s], [[.08 * s, 0], [.02 * s, .06 * s], [0, .07 * s]], { round: 7 }) })
      else if (what === 'berries') { f.around(6, .1 * s, ([x, , z], a, k) => f.ball(k % 2 ? main : glow, [x, (.1 + .05 * (k % 3)) * s, z], [.08 * s, .085 * s, .08 * s], { round: 8 })); f.both(() => f.blade(edge, [0, .16 * s, .02], [0, .4 * s, .2 * s], .08 * s, .5)) }
      else { f.blade(edge, [0, 0, 0], [0, .75 * s, 0], .07 * s, .22); f.both(() => f.blade(edge, [0, .06 * s, .02], [0, .34 * s, .24 * s], .05 * s, .35)); f.ball(glow, [0, .1 * s, 0], [.05 * s, .05 * s, .05 * s], { round: 8 }) }
    })
  }
}
const k_ = (a: Paint, b: Paint, n: number) => Math.round(n * 100) % 4 ? a : b
export type Crest = 'feathers' | 'sun' | 'ice' | 'trident' | 'rings' | 'blossom' | 'cage' | 'star' | 'fork' | 'moon' | 'horns' | 'honey' | 'lamps' | 'berries' | 'lance'

export interface Told { waist?: number; aims?: boolean; tilt?: number; round?: number; windup?: number; frames?: number }
/** The colour of a specialisation shows in roof, banner, metal and light, but quietly: the kind of tower must still be known by them. */
const accent = (c: Colours, a: number): Colours => ({ ...c, roof: blend(c.roof, a, .5), cloth: a, trim: blend(c.trim, a, .35), glow: shade(blend(a, (a >> 16) - (a & 255) > 60 ? 0xffd488 : 0xf6f4ea, .42), .86) })
/** Makes the maker of a kind. `specs` are its specialisations with their colours, in the order of the rules; the first one stands in for a
 *  name nobody knows. The same tower is the same object every time somebody asks for it. */
export function tower(name: string, colours: Colours, specs: Record<string, number>, plan: (t: Yard) => Told | void): TowerMaker {
  const made = new Map<string, TowerKin>()
  return (level, branch, skin) => {
    const spec = level < 5 ? '' : branch && branch in specs ? branch : Object.keys(specs)[0] ?? '', key = `${level}${spec && ' ' + spec}${skin ? ` ${skin.main} ${skin.edge} ${skin.light} ${skin.variant}` : ''}`; let kin = made.get(key)
    if (!kin) {
      const own = spec ? accent(colours, specs[spec]) : colours, c = skin ? { ...own, roof: calm(skin.main), cloth: calm(skin.main), trim: calm(skin.edge), glow: calm(skin.light, .42), wall: blend(own.wall, calm(skin.main), .3) } : own, dry = new Yard(new Smith(2), level, spec, c, skin), { waist = 0, frames = 72, ...rest } = plan(dry) ?? {}
      // From where the game is seen a tower needs its middle stage of detail; the fine one is for whoever comes closer.
      made.set(key, kin = { model: { name: `tower ${name} ${key}`, rig: gadget(dry.parts, { upper: dry.upper, waist, frames, middle: 1 }), build: f => { plan(new Yard(f, level, spec, c, skin)) }, fine: .5 }, crew: dry.crew, ...rest })
    }
    return kin
  }
}
