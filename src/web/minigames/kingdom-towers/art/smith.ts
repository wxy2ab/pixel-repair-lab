// The kingdom's own forge. It works like the one of Interstellar Defense and knows more materials: skin and fur, wood and masonry,
// roof tiles, leaves that sway. Their grain is drawn by the shader, so a wall of a thousand stones costs no more than a plain one.
import { Forge, paint, type Paint, type Point2, type Vec } from '../../interstellar-defense/art/forge'

export { chance, type Mesh as Cast, type Paint, type Point2, type Vec } from '../../interstellar-defense/art/forge'
export const PLAIN = 0, METAL = 1, TEAM = 2, LAMP = 3, TONE = 4, GEM = 5, CLOTH = 6, TREAD = 7, FLESH = 8, ROCK = 9, EMBER = 10,
  SKIN = 11, FUR = 12, SCALE = 13, WOOD = 14, GHOST = 15, LEAF = 16, WALL = 17, DRUM = 18, TILES = 19, ICE = 20, PAPER = 21, GLASS = 22, SLIME = 23, FEATHER = 24, THATCH = 25,
  /** Cloth that flutters, and tiles on flat roofs. */
  SILK = 26, SLATES = 27
/** This much is added to the kind of whatever turns with the shoulders. */
export const UPPER = 32
const stuff = (kind: number, gloss: number) => (c: number, to?: number): Paint => paint(c, kind, gloss, to)
export const plain = stuff(PLAIN, .28), matt = stuff(PLAIN, .06), metal = stuff(METAL, .62), iron = stuff(METAL, .4), polished = stuff(METAL, .86), skin = stuff(SKIN, .3), fur = stuff(FUR, .1), scale = stuff(SCALE, .5), wood = stuff(WOOD, .14),
  cloth = stuff(PLAIN, .07), dyed = stuff(CLOTH, .07), leather = stuff(PLAIN, .34), bone = stuff(PLAIN, .42), lamp = stuff(LAMP, .3), gem = stuff(GEM, .92), rock = stuff(ROCK, .16), ember = stuff(EMBER, .2), ghost = stuff(GHOST, .5), leaf = stuff(LEAF, .12),
  wall = stuff(WALL, .5), drum = stuff(DRUM, .5), tiles = stuff(TILES, .5), ice = stuff(ICE, .95), paper = stuff(PAPER, .1), glass = stuff(GLASS, .8), slime = stuff(SLIME, .95), feather = stuff(FEATHER, .16), thatch = stuff(THATCH, .05), team = stuff(TEAM, .3), silk = stuff(SILK, .1)
/** Wood whose grain runs along the way ahead: poles, planks, shafts. */
export const pole = (c: number, to?: number) => paint(c, WOOD, .64, to)
/** Masonry whose stones are `size` metres long: walls that are flat, and towers that are round. */
export const stones = (c: number, size = .3, round = false, to?: number) => paint(c, round ? DRUM : WALL, Math.min(1, size), to)
export const shingles = (c: number, size = .2, flat = false, to?: number) => paint(c, flat ? SLATES : TILES, Math.min(1, size), to)
/** The same colour, lighter or darker. */
export const shade = (c: number, by: number) => [16, 8, 0].reduce((sum, at) => sum | Math.max(0, Math.min(255, Math.round((c >> at & 255) * by))) << at, 0)
export const blend = (a: number, b: number, t: number) => [16, 8, 0].reduce((sum, at) => sum | Math.round((a >> at & 255) * (1 - t) + (b >> at & 255) * t) << at, 0)

export class Smith extends Forge {
  /** Spots that will be looked for again, each on its bone: the tip of a blade, a mouth, the end of a barrel. */
  readonly points: Record<string, readonly [bone: number, at: Vec]> = {}
  /** Gives the spot a name. The same name on another bone gets a 2 behind it: the blade in the other hand. */
  mark(name: string, [x, y, z]: Vec = [0, 0, 0]) { const f = this.frame, at: Vec = [f[0] * x + f[3] * y + f[6] * z + f[9], f[1] * x + f[4] * y + f[7] * z + f[10], (f[2] * x + f[5] * y + f[8] * z + f[11]) * this.flip], known = this.points[name], key = known && known[0] !== this.bone ? name + '2' : name; this.points[key] ??= [this.bone, at]; return this }
  /** Rounder from afar than the war machines: bellies, helmets and slimes show every corner. */
  protected override round(n: number) { return this.far === 0 ? n : this.far === 1 ? Math.max(5, Math.min(12, Math.round(n * .62))) : Math.max(4, Math.min(8, Math.round(n * .42))) }
  /** Pieces that only some of a crowd wear: everybody is one of five sorts. */
  sorts(which: readonly number[], work: () => void) { const before = this.gate; this.gate = this.gate & 0xe0 | which.reduce((sum, k) => sum | 1 << k, 0); work(); this.gate = before; return this }
  /** Pieces that are only there from some rank on, 1 to 7. */
  rank(from: number, work: () => void) { const before = this.gate; this.gate = this.gate & 0x1f | from << 5; work(); this.gate = before; return this }

  /** Small pieces that must be seen from afar all the same: without its tail a rat is a sausage. */
  keep(work: () => void) { this.held++; work(); this.held--; return this }
  private held = 0
  protected override emit(...piece: Parameters<Forge['emit']>) { if (!this.held || !this.far) return super.emit(...piece); const own = this as { far: number }, { far } = this; own.far = 0; super.emit(...piece); own.far = far }
  /** Like the one of the common forge, but a rod that runs straight along `up` keeps its thickness. */
  override bent(look: Paint, path: readonly Vec[], thick: readonly number[] | number, more: { round?: number; flat?: number; up?: Vec } = {}) {
    const [a, b] = path, { up = [0, 1, 0] } = more, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], across = Math.hypot(y * up[2] - z * up[1], z * up[0] - x * up[2], x * up[1] - y * up[0]), long = Math.hypot(x, y, z)
    return super.bent(look, path, thick, across < long * .002 ? { ...more, up: Math.abs(up[0]) > .5 ? [0, 0, 1] : [1, 0, 0] } : more)
  }

  /** Triangles that somebody else has made, flat or smooth, one colour. */
  mesh(look: Paint, points: readonly Vec[], normals: readonly Vec[], triangles: readonly number[]) { this.emit(points, normals, triangles, look); return this }
  /** A bent horn or claw with a sharp end: from its spot along a curve. */
  horn(look: Paint, path: readonly Vec[], thick: number, { round = 7, flat = 1 }: { round?: number; flat?: number } = {}) {
    const n = path.length - 1; return this.bent(look, path, path.map((_, k) => Math.max(.004, thick * (1 - k / n) ** .8)), { round, flat })
  }
  /** A body drawn through rings along the way ahead, back to front: x, height of its middle, half its height, half its width. */
  loft(look: Paint, spot: Vec, rings: readonly (readonly [x: number, y: number, h: number, w: number])[], { round = 12, turn = [0, 0, 0], square = 0 }: { round?: number; turn?: Vec; square?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = this.round(round), row = ([x, y, h, w]: readonly [number, number, number, number]): Vec[] => Array.from({ length: many }, (_, k) => { const a = k / many * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = square ? 1 / Math.max(Math.abs(c), Math.abs(s)) ** square : 1; return [x, y - c * h * q, s * w * q] })
      const first = rings[0], last = rings[rings.length - 1], rows = rings.map(row)
      if (first[2] > .001) rows.unshift(row([first[0] - Math.min(first[2], first[3]) * .35, first[1], first[2] * .62, first[3] * .62]), row([first[0] - Math.min(first[2], first[3]) * .5, first[1], 0, 0])); if (first[2] > .001) [rows[0], rows[1]] = [rows[1], rows[0]]
      if (last[2] > .001) rows.push(row([last[0] + Math.min(last[2], last[3]) * .35, last[1], last[2] * .62, last[3] * .62]), row([last[0] + Math.min(last[2], last[3]) * .5, last[1], 0, 0]))
      this.net(rows, true, look)
    })
  }
  /** A thin sheet through a net of spots, seen from both sides: wing skins, sails, fins. */
  sheet(look: Paint, rows: readonly (readonly Vec[])[], thick = .008) {
    const many = rows[0].length, points = rows.flat(), n = points.length, tris: number[] = [], sums = points.map(() => [0, 0, 0])
    for (let r = 1; r < rows.length; r++) for (let k = 0; k < many - 1; k++) { const a = (r - 1) * many + k, b = a + 1, c = r * many + k, d = c + 1; for (const t of [[a, c, b], [b, c, d]]) { const [p, q, s] = t.map(i => points[i]), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...m) < 1e-9) continue; tris.push(...t); for (const i of t) for (let q2 = 0; q2 < 3; q2++) sums[i][q2] += m[q2] } }
    const normals = sums.map((m): Vec => { const l = Math.hypot(m[0], m[1], m[2]) || 1; return [m[0] / l, m[1] / l, m[2] / l] })
    this.emit([...points, ...points.map((p, k): Vec => [p[0] - normals[k][0] * thick, p[1] - normals[k][1] * thick, p[2] - normals[k][2] * thick])], [...normals, ...normals.map((m): Vec => [-m[0], -m[1], -m[2]])], [...tris, ...tris.map((_, k) => tris[k - k % 3 + 2 - k % 3] + n)], look); return this
  }
  /** Tufts that stand off a body: flat blades around a ring. */
  tufts(look: Paint, spot: Vec, r: number, many: number, long: number, { droop = .5, wide = .5, turn = [0, 0, 0], from = 0, to = 1 }: { droop?: number; wide?: number; turn?: Vec; from?: number; to?: number } = {}) {
    if (this.far > 0) many = Math.max(5, Math.round(many * .6))
    return this.at(spot, turn, () => {
      for (let k = 0; k < many; k++) {
        const a = (from + (to - from) * (k + (k % 2) * .25) / many) * Math.PI * 2, l = long * (.8 + .4 * ((k * 7) % 5) / 5), c = Math.cos(a), s = Math.sin(a), w = r * Math.PI * wide / many * 1.6
        const root: Vec = [c * r * .82, 0, s * r * .82], tip: Vec = [c * (r + l * (1 - droop)), -l * droop, s * (r + l * (1 - droop))]
        this.blade(look, root, tip, w, .35)
      }
    })
  }
  /** One flat lock of hair, leaf or feather between two spots, as wide as `w` in its middle, with two faces. */
  blade(look: Paint, from: Vec, to: Vec, w: number, belly = .4) {
    const way: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], long = Math.hypot(...way) || 1, x: Vec = [way[0] / long, way[1] / long, way[2] / long]
    let side: Vec = [x[2], 0, -x[0]]; const l = Math.hypot(...side); side = l < .05 ? [0, 0, 1] : [side[0] / l, 0, side[2] / l]
    const n: Vec = [side[1] * x[2] - side[2] * x[1], side[2] * x[0] - side[0] * x[2], side[0] * x[1] - side[1] * x[0]], out: Vec = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n, mid = (s: number, up: number): Vec => [from[0] + way[0] * belly + side[0] * w * s + out[0] * up, from[1] + way[1] * belly + side[1] * w * s + out[1] * up, from[2] + way[2] * belly + side[2] * w * s + out[2] * up]
    const points: Vec[] = [from, mid(1, 0), to, mid(-1, 0), mid(0, w * .5)], lean = (s: number): Vec => [out[0] + side[0] * s, out[1] + side[1] * s, out[2] + side[2] * s], normals: Vec[] = [out, lean(.8), out, lean(-.8), out], order = [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]
    // Seen from either side.
    this.emit([...points, ...points], [...normals, ...normals.map((m): Vec => [m[0] * .8, m[1] * .8, m[2] * .8])], [...order, ...order.map((_, k) => order[k - k % 3 + 2 - k % 3] + 5)], look)
    return this
  }
  /** Studs or rivets in a row between two spots. */
  studs(look: Paint, from: Vec, to: Vec, many: number, r: number) { if (this.far === 0) for (let k = 0; k < many; k++) { const t = many < 2 ? .5 : k / (many - 1); this.ball(look, [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], [r, r, r], { round: 6 }) } return this }
  /** A sheet of cloth that hangs down from a bar, in soft folds. Seen from both sides. */
  drape(look: Paint, spot: Vec, wide: number, long: number, { folds = 3, deep = .03, taper = 1, turn = [0, 0, 0], tails = 0, sag = 0 }: { folds?: number; deep?: number; taper?: number; turn?: Vec; tails?: number; sag?: number } = {}) {
    return this.at(spot, turn, () => {
      const across = this.far > 0 ? 4 : folds * 4, down = this.far > 0 ? 2 : 5, points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
      for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
        const u = i / across, v = j / down, a = u * folds * Math.PI * 2, w = wide * (1 + (taper - 1) * v), d = deep * (.35 + .65 * v), cut = tails ? Math.abs((u * tails) % 1 - .5) * 2 * long * .16 * v * v : 0
        points.push([Math.sin(a) * d - sag * v * v, -long * v + cut, (u - .5) * w]); const slope = Math.cos(a) * d * folds * Math.PI * 2 / w, l = Math.hypot(1, slope); normals.push([1 / l, 0, -slope / l])
      }
      for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; tris.push(a, a + 1, b, a + 1, b + 1, b) }
      const n = points.length, back = tris.map((_, k) => tris[k - k % 3 + 2 - k % 3] + n)
      this.emit([...points, ...points.map((p): Vec => [p[0] - .006, p[1], p[2]])], [...normals, ...normals.map((m): Vec => [-m[0], -m[1], -m[2]])], [...tris, ...back], look)
    })
  }
  /** A chain of links between two spots. */
  chain(look: Paint, from: Vec, to: Vec, r: number, sag = 0) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), many = Math.max(1, Math.round(long / (r * 2.6)))
    if (this.far > 0) return this.bent(look, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - sag, (from[2] + to[2]) / 2], to], r * .4, { round: 4 })
    const yaw = Math.atan2(to[2] - from[2], to[0] - from[0]), pitch = Math.atan2(to[1] - from[1], Math.hypot(to[0] - from[0], to[2] - from[2]))
    for (let k = 0; k < many; k++) { const t = (k + .5) / many; this.at([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t], [yaw, pitch, k % 2 ? Math.PI / 2 : 0], () => this.hoop(look, [0, 0, 0], r, r * .28, { round: 8 })) }
    return this
  }
  /** Teeth along a wall: merlons around a ring. */
  merlons(look: Paint, spot: Vec, r: number, many: number, [w, h, d]: Vec, { from = 0, to = 1, edge = .14 }: { from?: number; to?: number; edge?: number } = {}) {
    for (let k = 0; k < many; k++) { const a = (from + (to - from) * k / many) * Math.PI * 2; this.block(look, [spot[0] + Math.cos(a) * r, spot[1] + h / 2, spot[2] + Math.sin(a) * r], [w, h, d], { edge, turn: [a, 0, 0] }) }
    return this
  }
  /** Points on a circle, for whatever stands around something. */
  around(many: number, r: number, work: (spot: Vec, yaw: number, k: number) => void, shift = 0) { for (let k = 0; k < many; k++) { const a = (k + shift) / many * Math.PI * 2; work([Math.cos(a) * r, 0, Math.sin(a) * r], a, k) } return this }
}
export type Outline = readonly Point2[]
