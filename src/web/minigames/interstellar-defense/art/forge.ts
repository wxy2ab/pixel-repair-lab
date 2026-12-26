// Bodies are not loaded, they are forged: out of blocks with worn edges, turned and bent rods, plates, crystals and lumps of
// rock. Every piece hangs on one bone and is written down in the space of that bone: +x is ahead, +y up, +z to the right.
import { opennessOf } from './openness'

export type Vec = readonly [x: number, y: number, z: number]
export type Point2 = readonly [x: number, y: number]

/** Where a surface has its colour from, and whether it shines by itself. */
export const PLAIN = 0, METAL = 1, TEAM = 2, LAMP = 3, TONE = 4, GEM = 5, CLOTH = 6, TREAD = 7, FLESH = 8, ROCK = 9, EMBER = 10
/** What a surface is made of, whatever its colour: a wing case may be painted with the colour of its side and is a wing case all the same. */
export const STUFF = { painted: 1, bare: 2, woven: 3, skin: 4, chitin: 5, crystal: 6, stone: 7, bone: 8, light: 9, rubber: 10, membrane: 11, wood: 12, leather: 13, track: 14, /** Stone with fire in its cracks. */ seared: 15 } as const
export type Stuff = keyof typeof STUFF
/** What each of the kinds above is made of, unless a paint says otherwise. */
export const STUFF_OF: readonly number[] = [STUFF.painted, STUFF.bare, STUFF.painted, STUFF.light, STUFF.light, STUFF.crystal, STUFF.woven, STUFF.rubber, STUFF.skin, STUFF.stone, STUFF.light]
/** Added to the number of the stuff where a commemorative paint goes, if its owner wears one. */
export const DYED = 32
export interface Paint { c: number; kind: number; gloss: number; /** Colour at the top, when it fades from bottom to top. */ to?: number; of?: Stuff; dye?: true }
export const paint = (c: number, kind = PLAIN, gloss = .35, to?: number, of?: Stuff): Paint => ({ c, kind, gloss, to, of })
/** The same paint on a part that takes on the colour of a commemorative paint: shoulders, crests, belts, side skirts, the caps of stones. */
export const dyed = (look: Paint): Paint => ({ ...look, dye: true })

/** What a piece needs to be there: gear from this level on, drills from this rank on, or only up to a rank. */
export interface Gate { gear?: number; rank?: number; until?: number }
const gateOf = ({ gear = 0, rank = 0, until }: Gate) => gear + rank * 8 + (until === undefined ? 0 : (until + 1) * 32)

/** Pieces shorter than this are not worth drawing from afar. */
const SMALL = [0, .09, .2] as const
/** An edge narrower than this is not worth corners of its own: the worn rim that is painted on shows it as well. */
const WORN = .0115

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }
const apart = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const mixed = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
/** The same shape every time it is forged. */
export const chance = (seed: number) => { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

/** How many sides something round has at each distance. */
const sidesOf = (n: number, far: 0 | 1 | 2) => far === 0 ? n : far === 1 ? Math.max(4, Math.min(9, Math.round(n * .5))) : Math.max(3, Math.min(6, Math.round(n * .34)))

export interface Mesh {
  position: Float32Array; /** The way the surface looks, and which `STUFF` it is, and `DYED` or not. */ normal: Int8Array; /** Its colour, and how much of the sky it sees. */ color: Uint8Array
  /** Bone, kind, gloss and gate. */ meta: Uint8Array
  /** Where a corner is on its own face, in shares of `SPAN`: aside and along from the middle, then how far the face reaches to these two sides. Where that is
   *  negative the face goes on around the corner, so there is no edge. */
  grain: Int16Array
  index: Uint32Array; bones: number
}
/** Metres a whole number of `Mesh.grain` stands for. */
export const SPAN = 4
/** For one corner: aside, along, and how far its face reaches. */
type Grain = readonly [aside: number, along: number, wide: number, tall: number]

export class Forge {
  readonly p: number[] = []; readonly n: number[] = []; readonly c: number[] = []; readonly meta: number[] = []; readonly index: number[] = []
  /** What is known about each corner besides. Whoever writes down corners himself may leave these out. */
  readonly stuff: number[] = []; readonly grain: number[] = []
  private bone = 0; private gate = 0; private flip = 1; private top = 0
  /** Where the next piece goes: three columns of a turn, then the spot. */
  private frame = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
  /** 0 for the eye close by, 1 for the middle distance, 2 for far away. */
  constructor(readonly far: 0 | 1 | 2) {}

  // ---- where pieces go ---------------------------------------------------------------------
  on(bone: number) { this.bone = bone; this.top = Math.max(this.top, bone + 1); return this }
  /** Everything forged inside is moved and turned first: yaw to the right, nose up, lean to the right. */
  at(spot: Vec, turn: Vec, work: () => void): this
  at(spot: Vec, work: () => void): this
  at(spot: Vec, turn: Vec | (() => void), work?: () => void) {
    const before = this.frame, [yaw, pitch, roll] = typeof turn === 'function' ? [0, 0, 0] : turn, a = before
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
    // Columns of yaw * pitch * roll.
    const x = [cy * cp, sp, sy * cp], y = [-cy * sp * cr + -sy * -sr * -1, cp * cr, -sy * sp * cr + cy * sr], z = [cy * sp * sr - sy * cr, -cp * sr, sy * sp * sr + cy * cr]
    const turned = (v: readonly number[]) => [a[0] * v[0] + a[3] * v[1] + a[6] * v[2], a[1] * v[0] + a[4] * v[1] + a[7] * v[2], a[2] * v[0] + a[5] * v[1] + a[8] * v[2]], at = turned(spot)
    this.frame = [...turned(x), ...turned(y), ...turned(z), a[9] + at[0], a[10] + at[1], a[11] + at[2]]
    ;(typeof turn === 'function' ? turn : work!)()
    this.frame = before
    return this
  }
  /** Forges something for the right side, then the same for the left one. */
  both(work: (side: 0 | 1) => void) { const own = this.flip; work(0); this.flip = -own; work(1); this.flip = own; return this }
  /** Pieces that are only there from some gear or drill on. */
  only(gate: Gate, work: () => void) { const before = this.gate; this.gate = gateOf(gate); work(); this.gate = before; return this }
  /** Small things nobody sees from afar. */
  fine(work: () => void) { if (this.far === 0) work(); return this }
  middle(work: () => void) { if (this.far < 2) work(); return this }

  // ---- writing it down -----------------------------------------------------------------------
  private emit(points: readonly Vec[], normals: readonly Vec[], triangles: readonly number[], { c, kind, gloss, to, of, dye }: Paint, grain?: readonly Grain[], tint?: readonly number[]) {
    const f = this.frame, s = this.flip, first = this.p.length / 3, stuff = (of ? STUFF[of] : STUFF_OF[kind] ?? STUFF.painted) + (dye ? DYED : 0)
    if (this.far && kind !== TEAM) { let size = 0; for (let q = 0; q < 3; q++) { let a = Infinity, b = -Infinity; for (const v of points) { a = Math.min(a, v[q]); b = Math.max(b, v[q]) } size = Math.max(size, b - a) } if (size < SMALL[this.far]) return }
    while (this.stuff.length < first) this.stuff.push(0)
    while (this.grain.length < first * 4) this.grain.push(0)
    let low = Infinity, high = -Infinity
    if (to !== undefined) for (const [, y] of points) { low = Math.min(low, y); high = Math.max(high, y) }
    points.forEach((v, k) => {
      const m = normals[k], x = f[0] * v[0] + f[3] * v[1] + f[6] * v[2] + f[9], y = f[1] * v[0] + f[4] * v[1] + f[7] * v[2] + f[10], z = f[2] * v[0] + f[5] * v[1] + f[8] * v[2] + f[11]
      this.p.push(x, y, z * s)
      this.n.push(f[0] * m[0] + f[3] * m[1] + f[6] * m[2], f[1] * m[0] + f[4] * m[1] + f[7] * m[2], (f[2] * m[0] + f[5] * m[1] + f[8] * m[2]) * s)
      const t = to === undefined ? 0 : (v[1] - low) / (high - low || 1), shade = tint?.[k] ?? 1, part = (shift: number) => Math.min(255, ((c >> shift & 255) * (1 - t) + ((to ?? 0) >> shift & 255) * t) * shade)
      this.c.push(part(16), part(8), part(0)); this.meta.push(this.bone, kind, Math.round(gloss * 255), this.gate); this.stuff.push(stuff)
      const g = grain?.[k]; if (g) this.grain.push(g[0], g[1], g[2], g[3]); else this.grain.push(0, 0, 0, 0)
    })
    for (let k = 0; k < triangles.length; k += 3) { const [a, b, d] = [triangles[k] + first, triangles[k + 1] + first, triangles[k + 2] + first]; if (s > 0) this.index.push(a, b, d); else this.index.push(a, d, b) }
  }
  /** Flat faces with three or four corners, each with an edge of its own. Where a `way` is given for the corners the faces run into each other instead. */
  private facets(faces: readonly (readonly Vec[])[], look: Paint, shade?: (face: number) => number, way?: (face: number, corner: number, flat: Vec) => Vec) {
    const points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], tint: number[] = [], grain: Grain[] = []
    faces.forEach((face, k) => {
      const n = unit(cross(minus(face[2], face[0]), minus(face[3] ?? face[0], face[1]))), at = points.length, t = shade?.(k) ?? 1
      face.forEach((v, i) => { points.push(v); normals.push(way ? way(k, i, n) : n); tint.push(t) })
      for (let i = 2; i < face.length; i++) triangles.push(at, at + i - 1, at + i)
      // A triangle is a face that gets narrower until nothing is left of it at the top.
      const [a, b, c, d = c] = face, foot = apart(a, b) / 2, head = apart(c, d) / 2, tall = apart(mixed(a, b, .5), mixed(c, d, .5)) / 2, s = way ? -1 : 1
      grain.push([-foot, -tall, foot * s, tall * s], [foot, -tall, foot * s, tall * s]); if (face.length > 3) grain.push([head, tall, head * s, tall * s], [-head, tall, head * s, tall * s]); else grain.push([0, tall, 0, tall * s])
    })
    this.emit(points, normals, triangles, look, grain, tint)
  }
  /** A net of points with rows and columns, smooth all over. Rows may close to a ring; a row that is there twice makes an edge. `runs` says for each row
   *  how far along it is on its part of the surface, and how far that part reaches. */
  private net(rows: readonly (readonly Vec[])[], ring: boolean, look: Paint, runs: readonly (readonly [along: number, tall: number])[], loop = false) {
    const own = rows[0].length, many = own + Number(ring), triangles: number[] = [], points: Vec[] = [], grain: Grain[] = []
    // Rings close with a column of their own, or whatever is drawn on them would run back all the way round between the last one and the first.
    rows.forEach((row, r) => {
      let wide = 0
      for (let k = 0; k < many; k++) { points.push(row[k % own]); if (k) wide += apart(row[k - 1], row[k % own]) }
      let aside = -wide / 2
      for (let k = 0; k < many; k++) { if (k) aside += apart(row[k - 1], row[k % own]); grain.push([aside, runs[r][0], ring ? -wide / 2 : wide / 2, runs[r][1]]) }
    })
    const sums = points.map(() => [0, 0, 0]), join = (list: readonly number[]) => { const all = [0, 0, 0]; for (const k of list) for (let q = 0; q < 3; q++) all[q] += sums[k][q]; for (const k of list) sums[k] = all }
    for (let r = 1; r < rows.length; r++) for (let k = 0; k < many - 1; k++) {
      const a = (r - 1) * many + k, b = a + 1, d = r * many + k, e = d + 1
      for (const [i, j, l] of [[a, d, b], [b, d, e]]) {
        const n = cross(minus(points[j], points[i]), minus(points[l], points[i])), size = Math.hypot(n[0], n[1], n[2])
        if (size < 1e-9) continue
        triangles.push(i, j, l)
        for (const v of [i, j, l]) for (let q = 0; q < 3; q++) sums[v][q] += n[q]
      }
    }
    if (ring) for (let r = 0; r < rows.length; r++) join([r * many, r * many + many - 1])
    if (loop) for (let k = 0; k < many; k++) join([k, (rows.length - 1) * many + k])
    // The points of a pole all look the same way.
    for (let r = 0; r < rows.length; r++) if (rows[r].every(v => apart(v, rows[r][0]) < 1e-6)) join(Array.from({ length: many }, (_, k) => r * many + k))
    this.emit(points, sums.map(n => unit(n as unknown as Vec)), triangles, look, grain)
  }

  // ---- pieces ----------------------------------------------------------------------------------
  /** A block around a spot. Its edges are worn round; its upper side may be smaller and out of the middle. */
  block(look: Paint, spot: Vec, [w, h, d]: Vec, { edge = .12, taper = [1, 1], lean = [0, 0], turn = [0, 0, 0] }: { edge?: number; taper?: Point2; lean?: Point2; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      const worn = Math.min(w, h, d) * edge, cut = this.far > 0 || worn < WORN ? 0 : worn, at = (sx: number, sy: number, sz: number, ix: number, iy: number, iz: number): Vec => {
        const y = sy * (h / 2 - cut * iy), up = y / h + .5, tx = 1 + (taper[0] - 1) * up, tz = 1 + (taper[1] - 1) * up
        return [sx * (w / 2 * tx - cut * ix) + lean[0] * up, y, sz * (d / 2 * tz - cut * iz) + lean[1] * up]
      }
      // Three points at each corner, one for every face that meets there.
      const corners: Vec[][] = []
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([at(sx, sy, sz, 0, 1, 1), at(sx, sy, sz, 1, 0, 1), at(sx, sy, sz, 1, 1, 0)])
      const id = (sx: number, sy: number, sz: number) => (sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0), points = corners.flat(), triangles: number[] = [], normals: Vec[] = Array.from({ length: 24 }, () => [0, 1, 0])
      const quad = (a: number, b: number, c: number, e: number) => triangles.push(a, b, c, a, c, e)
      const faces: [axis: number, sign: number, order: [number, number, number][]][] = [
        [0, 1, [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
        [1, 1, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
        [2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [2, -1, [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]] ]
      for (const [axis, sign, order] of faces) {
        const [a, b, c, e] = order.map(([x, y, z]) => id(x, y, z) * 3 + axis), slope = cross(minus(points[c], points[a]), minus(points[e], points[b]))
        // Where the worn edges of two sides meet, nothing is left of the face between them, but its corners still need a direction.
        const n: Vec = Math.hypot(...slope) > 1e-9 ? unit(slope) : [axis ? 0 : sign, axis === 1 ? sign : 0, axis > 1 ? sign : 0]
        for (const k of [a, b, c, e]) normals[k] = n
        quad(a, b, c, e)
      }
      if (cut > 0) {
        const strip = (a: readonly [number, number, number], b: readonly [number, number, number], one: number, two: number) => {
          const [i, j, k, l] = [id(...a) * 3 + one, id(...b) * 3 + one, id(...b) * 3 + two, id(...a) * 3 + two], n = cross(minus(points[j], points[i]), minus(points[k], points[i])), out: Vec = mixed(normals[i], normals[l], .5)
          if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0) quad(i, j, k, l); else quad(l, k, j, i)
        }
        for (const u of [-1, 1]) for (const v of [-1, 1]) { strip([-1, u, v], [1, u, v], 1, 2); strip([u, -1, v], [u, 1, v], 0, 2); strip([u, v, -1], [u, v, 1], 0, 1) }
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const k = id(sx, sy, sz) * 3; if (sx * sy * sz > 0) triangles.push(k, k + 1, k + 2); else triangles.push(k, k + 2, k + 1) }
      }
      // Seen from outside, the four faces around the upright axis follow each other, so their upright edges match.
      const grain: Grain[] = []
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const up = (sy + 1) / 2, x = w / 2 * (1 + (taper[0] - 1) * up), z = d / 2 * (1 + (taper[1] - 1) * up)
        grain.push([sx * sz * z, sy * h / 2, z, h / 2], [sz * z, sx * x, z, x], [sz * sx * x, sy * h / 2, x, h / 2])
      }
      this.emit(points, normals, triangles, look, grain)
    })
  }
  /** Something turned on a lathe, around the upright axis: pairs of radius and height, from the bottom to the top. */
  turned(look: Paint, spot: Vec, profile: readonly Point2[], { round = 14, turn = [0, 0, 0], crease = .6, wide = 1 }: { round?: number; turn?: Vec; crease?: number; wide?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = sidesOf(round, this.far), rows: Vec[][] = [], ring = ([r, y]: Point2): Vec[] => Array.from({ length: many }, (_, k) => { const a = k / many * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r * wide] })
      const runs: [number, number][] = [], poles: boolean[] = []; let part = 0, run = 0
      // Where a part comes to a point in the middle it has only one edge, the other one is there where it ends.
      const close = () => { const ends = runs.length - 1, a = poles[part], b = poles[ends]; for (let k = part; k <= ends; k++) runs[k] = a && b ? [runs[k][0] - run / 2, -run / 2 - 1e-4] : a ? [runs[k][0], run] : b ? [runs[k][0] - run, run] : [runs[k][0] - run / 2, run / 2]; part = runs.length; run = 0 }
      const put = (at: Point2) => { rows.push(ring(at)); runs.push([run, 0]); poles.push(at[0] < 1e-6) }
      profile.forEach((at, k) => {
        const before = profile[k - 1], after = profile[k + 1]
        if (before) run += Math.hypot(at[0] - before[0], at[1] - before[1])
        put(at)
        if (before && after) { const a = Math.atan2(at[1] - before[1], at[0] - before[0]), b = Math.atan2(after[1] - at[1], after[0] - at[0]), bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (bend > crease) { close(); put(at) } }
      })
      close(); this.net(rows, true, look, runs)
    })
  }
  /** A plain rod or cone that stands upright on its spot unless it is turned. */
  rod(look: Paint, spot: Vec, low: number, high: number, tall: number, { round = 10, turn = [0, 0, 0], open = false }: { round?: number; turn?: Vec; /** Without its ends, or only without the foot that stands in something else. */ open?: boolean | 'foot' } = {}) {
    const side: Point2[] = [[low, 0], [high, tall]]; if (open !== true && high) side.push([0, tall]); if (!open) side.unshift([0, 0])
    return this.turned(look, spot, side, { round, turn })
  }
  /** A rod that lies along the way ahead, from its spot on. */
  pipe(look: Paint, spot: Vec, r0: number, r1: number, long: number, round = 10) { return this.rod(look, spot, r0, r1, long, { round, turn: [0, -Math.PI / 2, 0] }) }
  ball(look: Paint, spot: Vec, [rx, ry, rz]: Vec, { round = 12, turn = [0, 0, 0], from = 0, to = 1 }: { round?: number; turn?: Vec; from?: number; to?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = sidesOf(round, this.far), tall = Math.max(this.far ? 2 : 3, Math.round(many * .6 * (to - from)))
      const r = (rx + ry + rz) / 3 * Math.PI, long = (to - from) * r, whole = from <= 0 && to >= 1
      this.net(Array.from({ length: tall + 1 }, (_, i) => { const b = (from + (to - from) * i / tall) * Math.PI - Math.PI / 2; return Array.from({ length: many }, (_, k): Vec => { const a = k / many * Math.PI * 2; return [Math.cos(b) * Math.cos(a) * rx, Math.sin(b) * ry, Math.cos(b) * Math.sin(a) * rz] }) }), true, look,
        Array.from({ length: tall + 1 }, (_, i) => whole ? [(i / tall - .5) * long, -long / 2] : to >= 1 ? [(i / tall - 1) * long, long] : from <= 0 ? [i / tall * long, long] : [(i / tall - .5) * long, long / 2]))
    })
  }
  /** A cap of another colour on a ball, a little thicker than the ball itself. */
  cap(look: Paint, spot: Vec, [rx, ry, rz]: Vec, from = .7, { round = 14, turn = [0, 0, 0] }: { round?: number; turn?: Vec } = {}) { return this.ball(look, spot, [rx * 1.025, ry * 1.035, rz * 1.025], { round, from, turn }) }
  /** A bent rod through some points, thinner or thicker at each of them, and flattened if one likes. */
  bent(look: Paint, path: readonly Vec[], thick: readonly number[] | number, { round = 7, flat = 1, up = [0, 1, 0], open = false }: { round?: number; flat?: number; up?: Vec; /** Without its ends, where they are inside of something else. */ open?: boolean } = {}) {
    const many = sidesOf(round, this.far), radius = (k: number) => typeof thick === 'number' ? thick : thick[k], rows: Vec[][] = [], runs: [number, number][] = [], long = path.reduce((sum, at, k) => k ? sum + apart(at, path[k - 1]) : 0, 0) / 2
    let side: Vec = [0, 0, 1], run = -long
    path.forEach((at, k) => {
      const way = unit(minus(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)])), across = k ? cross(side, way) : up
      side = Math.hypot(...across) > 1e-4 ? unit(cross(way, across)) : unit(cross(way, [.3, .2, 1]))
      const over = cross(side, way), r = radius(k), ring = (s: number): Vec[] => Array.from({ length: many }, (_, i) => { const a = i / many * Math.PI * 2, u = Math.cos(a) * s, v = Math.sin(a) * s * flat; return [at[0] + side[0] * u + over[0] * v, at[1] + side[1] * u + over[1] * v, at[2] + side[2] * u + over[2] * v] })
      if (k) run += apart(at, path[k - 1])
      if (open) { rows.push(ring(r)); runs.push([run, long]) } else if (!k) { rows.push(ring(0), ring(r), ring(r)); runs.push([0, r], [r, r], [run, long]) } else if (k === path.length - 1) { rows.push(ring(r), ring(r), ring(0)); runs.push([run, long], [-r, r], [0, r]) } else { rows.push(ring(r)); runs.push([run, long]) }
    })
    // Whichever way the net has turned out, its outside has to look out.
    const probe = rows[open ? 0 : 1], n = cross(minus(rows[Math.min(rows.length - 1, open ? 1 : 3)][0], probe[0]), minus(probe[1], probe[0])), out = minus(probe[0], path[0])
    this.net(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? rows : rows.map(row => [...row].reverse()), true, look, runs)
    return this
  }
  /** A flat piece cut out of a sheet: its outline lies along the way ahead and upwards, `thick` goes to both sides. Edges may be sharp like those of a blade. */
  plate(look: Paint, spot: Vec, outline: readonly Point2[], thick: number, { edge = .25, sharp = false, turn = [0, 0, 0] }: { edge?: number; sharp?: boolean; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      let area = 0
      outline.forEach(([x, y], k) => { const [u, v] = outline[(k + 1) % outline.length]; area += x * v - u * y })
      const rim = area > 0 ? [...outline] : [...outline].reverse(), many = rim.length, worn = !sharp && (this.far > 0 || thick * edge < WORN), inset = worn ? 0 : thick * edge
      // Drawn in along the middle line of each corner.
      const inner = rim.map(([x, y], k): Point2 => {
        const [ax, ay] = rim[(k + many - 1) % many], [bx, by] = rim[(k + 1) % many], la = Math.hypot(x - ax, y - ay) || 1, lb = Math.hypot(bx - x, by - y) || 1
        const nx = -(y - ay) / la - (by - y) / lb, ny = (x - ax) / la + (bx - x) / lb, d = Math.hypot(nx, ny) || 1, wide = sharp ? thick * 1.6 * edge / .25 : inset, s = Math.min(wide, la * .45, lb * .45) * Math.min(2, 2 / d)
        return [x + nx / d * s, y + ny / d * s]
      })
      const faces = triangulate(inner), half = thick / 2, outer = sharp ? 0 : half - inset, points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], grain: Grain[] = []
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, long = 0, run = 0
      rim.forEach(([x, y], k) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); long += Math.hypot(rim[(k + 1) % many][0] - x, rim[(k + 1) % many][1] - y) })
      for (const s of [1, -1]) {
        const at = points.length
        for (const [x, y] of inner) { points.push([x, y, half * s]); normals.push([0, 0, s]); grain.push([x - (x0 + x1) / 2, y - (y0 + y1) / 2, (x0 - x1) / 2, (y0 - y1) / 2]) }
        for (let k = 0; k < faces.length; k += 3) triangles.push(at + faces[k], at + faces[s > 0 ? k + 1 : k + 2], at + faces[s > 0 ? k + 2 : k + 1])
      }
      rim.forEach(([x, y], k) => {
        const next = (k + 1) % many, [u, v] = rim[next], d = Math.hypot(u - x, v - y) || 1, nx = (v - y) / d, ny = -(u - x) / d
        const rows: [Point2, number, Vec][] = [[inner[k], half, [0, 0, 1]], [rim[k], outer, sharp ? unit([nx * .7, ny * .7, .7]) : [nx, ny, 0]]], down: [Point2, number, Vec][] = [[rim[k], -outer, sharp ? unit([nx * .7, ny * .7, -.7]) : [nx, ny, 0]], [inner[k], -half, [0, 0, -1]]]
        const from = run - long / 2, till = from + d; run += d
        const line = [...rows, ...down], ends = [[inner[next], half], [rim[next], outer], [rim[next], -outer], [inner[next], -half]] as [Point2, number][]
        for (let q = 0; q < 3; q++) {
          if (sharp ? q === 1 : worn && q !== 1) continue
          const a = points.length, one = line[q], two = line[q + 1]
          points.push([...one[0], one[1]], [...two[0], two[1]], [...ends[q + 1][0], ends[q + 1][1]], [...ends[q][0], ends[q][1]])
          normals.push(one[2], two[2], two[2], one[2]); triangles.push(a, a + 1, a + 2, a, a + 2, a + 3)
          grain.push([from, one[1], -long / 2, half], [from, two[1], -long / 2, half], [till, two[1], -long / 2, half], [till, one[1], -long / 2, half])
        }
      })
      this.emit(points, normals, triangles, look, grain)
    })
  }
  /** A band that runs around an outline and is open in the middle: a track. The outline lies along the way ahead and upwards, the band reaches `wide` / 2 to both sides, and its left rim is left out because it runs close to a hull. */
  belt(look: Paint, spot: Vec, outline: readonly Point2[], thick: number, wide: number, { turn = [0, 0, 0] }: { turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      let area = 0
      outline.forEach(([x, y], k) => { const [u, v] = outline[(k + 1) % outline.length]; area += x * v - u * y })
      const rim = area > 0 ? [...outline] : [...outline].reverse(), many = rim.length, half = wide / 2, points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], grain: Grain[] = []
      const out = rim.map(([x, y], k): Point2 => { const [ax, ay] = rim[(k + many - 1) % many], [bx, by] = rim[(k + 1) % many], la = Math.hypot(x - ax, y - ay) || 1, lb = Math.hypot(bx - x, by - y) || 1, nx = (y - ay) / la + (by - y) / lb, ny = -(x - ax) / la - (bx - x) / lb, d = Math.hypot(nx, ny) || 1; return [nx / d, ny / d] })
      let long = 0, run = 0; rim.forEach(([x, y], k) => { const [u, v] = rim[(k + 1) % many]; long += Math.hypot(u - x, v - y) })
      // Outside, inside, and the two rims. What is drawn on it runs along with the band.
      for (let k = 0; k <= many; k++) {
        const [x, y] = rim[k % many], [nx, ny] = out[k % many], [ix, iy] = [x - nx * thick, y - ny * thick], at = points.length, along = run - long / 2
        points.push([x, y, -half], [x, y, half], [ix, iy, -half], [ix, iy, half], [x, y, half], [ix, iy, half]); normals.push([nx, ny, 0], [nx, ny, 0], [-nx, -ny, 0], [-nx, -ny, 0], [0, 0, 1], [0, 0, 1])
        grain.push([along, -half, -long / 2, half], [along, half, -long / 2, half], [along, -half, -long / 2, half], [along, half, -long / 2, half], ...[1, -1].map((s): Grain => [along, s * thick / 2, -long / 2, -thick / 2]))
        if (k) { const a = at - 6; triangles.push(a, at, at + 1, a, at + 1, a + 1, a + 2, a + 3, at + 3, a + 2, at + 3, at + 2, a + 4, at + 4, at + 5, a + 4, at + 5, a + 5) }
        const [u, v] = rim[(k + 1) % many]; run += Math.hypot(u - x, v - y)
      }
      // The outline runs to the left, so its outside faces lie the other way round.
      this.emit(points, normals, facing(points, normals, triangles), look, grain)
    })
  }
  /** A piece of shell over a long body: between two places along it (-1 the tail, 1 the head) and from one angle to another, counted from the line along the back down the right side. */
  husk(look: Paint, spot: Vec, [rx, ry, rz]: Vec, { along: [a, b] = [-1, 1], down: [c, d] = [0, 1.7], cells: [long, wide] = [8, 4], lining, turn = [0, 0, 0] }: { along?: Point2; down?: Point2; cells?: Point2; /** What it looks like from inside, if anybody can see that. */ lining?: Paint; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      const few = (n: number) => this.far ? Math.max(1, Math.round(n * (this.far > 1 ? .34 : .6))) : n, nu = Math.max(2, few(long)), nv = few(wide)
      const rows = Array.from({ length: nu + 1 }, (_, i) => { const u = Math.max(-1, Math.min(1, -Math.cos(Math.acos(-a) + (Math.acos(-b) - Math.acos(-a)) * i / nu))), s = Math.sqrt(1 - u * u); return { u, row: Array.from({ length: nv + 1 }, (_, k): Vec => { const v = d + (c - d) * k / nv; return [u * rx, Math.cos(v) * ry * s, Math.sin(v) * rz * s] }) } })
      const runs = rows.map(({ u }): [number, number] => [(u - (a + b) / 2) * rx, (b - a) * rx / 2])
      this.net(rows.map(({ row }) => row), false, look, runs); if (lining) this.net(rows.map(({ row }) => [...row].reverse()), false, lining, runs)
    })
  }
  /** Cloth that hangs down from a line across, in folds that open towards its end. `bow` brings its edges ahead, `ragged` tears its end, `hem` gives that another colour. It can be seen from both sides. */
  hanging(look: Paint, spot: Vec, wide: number, long: number, { folds = 4, flare = 1.25, deep = .02, bow = 0, ragged = 0, hem, turn = [0, 0, 0] }: { folds?: number; flare?: number; deep?: number; bow?: number; ragged?: number; hem?: Paint; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      const many = [folds * 2, folds, 2][this.far] + 1, steps = [3, 2, 1][this.far], edge = hem && this.far < 2 ? Math.min(.45, .06 / long) : 0
      const row = (u: number) => Array.from({ length: many }, (_, k): Vec => { const s = k / (many - 1) - .5; return [(k % 2 ? 1 : -1) * deep * (.2 + .8 * u) + bow * s * s * 4, -long * u * (1 - ragged * (k * 7 + 3) % 5 / 5 * ragged), s * wide * (1 + (flare - 1) * u)] })
      const part = (paint: Paint, from: number, to: number, count: number) => {
        const rows = Array.from({ length: count + 1 }, (_, r) => row(from + (to - from) * r / count)), runs = rows.map((_, r): [number, number] => [(.5 - r / count) * (to - from) * long, (to - from) * long / 2])
        this.net(rows, false, paint, runs); this.net(rows.map(r => [...r].reverse()), false, paint, runs)
      }
      part(look, 0, 1 - edge, steps); if (hem && edge) part(hem, 1 - edge, 1, 1)
    })
  }
  /** A garment around a body: pairs of radius and height from its hem up, laid in pleats that open downwards. `open` leaves it open in front, by so many radians to either side, and then it can be seen from inside as well. */
  gown(look: Paint, spot: Vec, profile: readonly Point2[], { folds = 8, deep = .014, wide = 1, open = 0, hem, turn = [0, 0, 0] }: { folds?: number; deep?: number; wide?: number; open?: number; hem?: Paint; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      const many = [folds * 2, Math.max(6, Math.round(folds * .8)), 5][this.far], count = open ? many + 1 : many, foot = profile[0][1], head = profile[profile.length - 1][1], edge = hem && this.far < 2 ? Math.min(.45, .045 / (profile[1][1] - foot || 1)) : 0
      const row = ([r, y]: Point2) => Array.from({ length: count }, (_, k): Vec => { const a = open + k / many * (Math.PI * 2 - open * 2), s = r + (this.far ? 0 : (k % 2 ? 1 : -1) * deep * (head - y) / (head - foot)); return [Math.cos(a) * s, y, Math.sin(a) * s * wide] })
      const part = (paint: Paint, points: readonly Point2[]) => {
        const rows = points.map(row), tall = points[points.length - 1][1] - points[0][1], runs = points.map(([, y]): [number, number] => [y - points[0][1] - tall / 2, tall / 2])
        this.net(rows, !open, paint, runs); if (open) this.net(rows.map(r => [...r].reverse()), false, paint, runs)
      }
      const cut: Point2 = [profile[0][0] + (profile[1][0] - profile[0][0]) * edge, foot + (profile[1][1] - foot) * edge]
      if (hem && edge) part(hem, [profile[0], cut]); part(look, [edge ? cut : profile[0], ...this.far ? [] : profile.slice(1, -1), profile[profile.length - 1]])
    })
  }
  /** A crystal: a prism with a point at one or both ends, standing on its spot. */
  gem(look: Paint, spot: Vec, r: number, tall: number, { sides = 6, tip = .35, foot = .12, turn = [0, 0, 0], wide = 1 }: { sides?: number; tip?: number; foot?: number; turn?: Vec; wide?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = this.far > 1 ? Math.min(4, sides) : sides, ring = (y: number, s: number): Vec[] => Array.from({ length: many }, (_, k) => { const a = (k + .5) / many * Math.PI * 2; return [Math.cos(a) * r * s, y, Math.sin(a) * r * s * wide] })
      const low = ring(tall * foot, 1), high = ring(tall * (1 - tip), .86), faces: Vec[][] = []
      for (let k = 0; k < many; k++) { const l = (k + 1) % many; faces.push([low[k], high[k], high[l], low[l]], [high[k], [0, tall, 0], high[l]]); if (foot > 0) faces.push([low[l], [0, 0, 0], low[k]]) }
      this.facets(faces, look, k => [.86, 1, 1.12][(k * 7 + many) % 3])
    })
  }
  /** A lump of rock: something round that has been broken along a few planes. `rough` says how deep they cut, `soft` how far the weather has worn its edges away. */
  rock(look: Paint, spot: Vec, [rx, ry, rz]: Vec, seed: number, { rough = .2, turn = [0, 0, 0], fine = 1, soft = .45 }: { rough?: number; turn?: Vec; fine?: 0 | 1 | 2; soft?: number } = {}) {
    return this.at(spot, turn, () => {
      const random = chance(seed + 3), { points, faces } = sphere(this.far > 0 ? 0 : fine), many = 11
      const planes = Array.from({ length: many }, (_, k) => { const y = 1 - (k + .5) * 2 / many, a = k * 2.4 + random() * 1.1 + seed, r = Math.sqrt(1 - y * y); return { way: unit([Math.cos(a) * r, y + (random() - .5) * .4, Math.sin(a) * r]), reach: 1 - rough * (.7 + random() * 1.3), tint: .93 + random() * .15 } })
      const broken = points.map(v => { const s = 1 + (random() - .5) * rough * .3; let p: Vec = [v[0] * s, v[1] * s, v[2] * s]; for (const { way, reach } of planes) { const over = p[0] * way[0] + p[1] * way[1] + p[2] * way[2] - reach; if (over > 0) p = [p[0] - way[0] * over, p[1] - way[1] * over, p[2] - way[2] * over] } return p })
      // Whatever has been cut away, it is as large as was asked for.
      const size = [0, 1, 2].map(q => Math.max(...broken.map(v => Math.abs(v[q])))), lump = broken.map(v => [v[0] * rx / size[0], v[1] * ry / size[1], v[2] * rz / size[2]] as Vec), ways = lump.map(() => [0, 0, 0])
      for (const [a, b, c] of faces) { const n = cross(minus(lump[b], lump[a]), minus(lump[c], lump[a])); for (const k of [a, b, c]) for (let q = 0; q < 3; q++) ways[k][q] += n[q] }
      const worn = ways.map(n => unit(n as unknown as Vec)), tints = faces.map(([a, b, c]) => { const n = unit(cross(minus(broken[b], broken[a]), minus(broken[c], broken[a]))); return planes.find(({ way }) => way[0] * n[0] + way[1] * n[1] + way[2] * n[2] > .96)?.tint ?? 1 })
      this.facets(faces.map(f => f.map(k => lump[k])), look, face => tints[face], (face, corner, flat) => unit(mixed(flat, worn[faces[face][corner]], soft)))
    })
  }
  /** A ring that lies flat around its spot. */
  hoop(look: Paint, spot: Vec, r: number, thick: number, { round = 18, turn = [0, 0, 0], tall = 1, from = 0, to = 1 }: { round?: number; turn?: Vec; tall?: number; from?: number; to?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = Math.max(6, sidesOf(round, this.far)), whole = to - from > .999, cut = this.far > 0 ? 3 : 6
      this.net(Array.from({ length: many + 1 }, (_, i) => { const a = (from + (to - from) * i / many) * Math.PI * 2; return Array.from({ length: cut }, (_, k): Vec => { const b = -(k + .5) / cut * Math.PI * 2, s = r + Math.cos(b) * thick; return [Math.cos(a) * s, Math.sin(b) * thick * tall, Math.sin(a) * s] }) }), true, look,
        Array.from({ length: many + 1 }, (_, i) => [(i / many - .5) * (to - from) * Math.PI * 2 * r, (whole ? -1 : 1) * (to - from) * Math.PI * r]), whole)
      if (!whole && !this.far) for (const e of [from, to]) { const a = e * Math.PI * 2; this.ball(look, [Math.cos(a) * r, 0, Math.sin(a) * r], [thick, thick * tall, thick], { round: 6 }) }
    })
  }

  // ---- finished ----------------------------------------------------------------------------------
  /** Finds out for every corner how much of the sky is hidden by the rest of the body. `place` says where the bones are while somebody just stands there. */
  finish(place: (bone: number, x: number, y: number, z: number) => Vec): Mesh {
    const { p, n, c, meta } = this, many = p.length / 3, spots = new Float32Array(many * 3), ways = new Float32Array(many * 3)
    for (let k = 0; k < many; k++) {
      const q = k * 3, bone = meta[k * 4], at = place(bone, p[q], p[q + 1], p[q + 2]), to = place(bone, p[q] + n[q], p[q + 1] + n[q + 1], p[q + 2] + n[q + 2])
      for (let i = 0; i < 3; i++) { spots[q + i] = at[i]; ways[q + i] = to[i] - at[i] }
    }
    const open = opennessOf(spots, ways, 3, this.index, corner => meta[corner * 4 + 3] > 0), color = new Uint8Array(many * 4), normal = new Int8Array(many * 4), grain = new Int16Array(many * 4)
    for (let k = 0; k < many; k++) {
      for (let q = 0; q < 3; q++) { color[k * 4 + q] = c[k * 3 + q]; normal[k * 4 + q] = Math.round(n[k * 3 + q] * 127) }
      color[k * 4 + 3] = Math.round(open[k] * 255); normal[k * 4 + 3] = this.stuff[k] || (STUFF_OF[meta[k * 4 + 1]] ?? STUFF.painted)
      for (let q = k * 4; q < k * 4 + 4; q++) grain[q] = Math.round(Math.max(-1, Math.min(1, (this.grain[q] ?? 0) / SPAN)) * 32767)
    }
    return { position: Float32Array.from(this.p), normal, color, meta: Uint8Array.from(this.meta), grain, index: Uint32Array.from(this.index), bones: this.top }
  }
}
/** Turns every triangle so that it can be seen from the side its corners look to. */
function facing(points: readonly Vec[], normals: readonly Vec[], triangles: readonly number[]): number[] {
  const out: number[] = []
  for (let k = 0; k < triangles.length; k += 3) { const [a, b, c] = [triangles[k], triangles[k + 1], triangles[k + 2]], n = cross(minus(points[b], points[a]), minus(points[c], points[a])), m = normals[a]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) out.push(a, b, c); else out.push(a, c, b) }
  return out
}
/** Cuts an outline that runs to the left into triangles, whatever its shape. */
function triangulate(rim: readonly Point2[]): number[] {
  const left = rim.map((_, k) => k), out: number[] = [], turn = (a: Point2, b: Point2, c: Point2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (let guard = rim.length * rim.length; left.length > 3 && guard > 0; guard--) {
    let cut = -1
    for (let k = 0; k < left.length && cut < 0; k++) {
      const [a, b, c] = [left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]]
      if (turn(rim[a], rim[b], rim[c]) <= 1e-9 || left.some(o => o !== a && o !== b && o !== c && turn(rim[a], rim[b], rim[o]) > -1e-9 && turn(rim[b], rim[c], rim[o]) > -1e-9 && turn(rim[c], rim[a], rim[o]) > -1e-9)) continue
      cut = k; out.push(a, b, c)
    }
    if (cut < 0) break
    left.splice(cut, 1)
  }
  for (let k = 2; k < left.length; k++) out.push(left[0], left[k - 1], left[k])
  return out
}
const spheres: { points: Vec[]; faces: number[][] }[] = []
/** Twenty faces, or four and sixteen times as many. */
function sphere(fine: 0 | 1 | 2) {
  if (spheres[fine]) return spheres[fine]
  const g = (1 + Math.sqrt(5)) / 2, points: Vec[] = ([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]] as Vec[]).map(unit)
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  for (let pass = 0; pass < fine; pass++) {
    const seen = new Map<string, number>(), half = (a: number, b: number) => { const key = a < b ? a + ' ' + b : b + ' ' + a; let k = seen.get(key); if (k === undefined) { seen.set(key, k = points.length); points.push(unit(mixed(points[a], points[b], .5))) } return k }
    faces = faces.flatMap(([a, b, c]) => { const d = half(a, b), e = half(b, c), f = half(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]] })
  }
  return spheres[fine] = { points, faces }
}
