// Kingdom Guardian and Kingdom Towers draw with this file. It is the one Interstellar Defense had when they were built on it; since then that game has light, stuff and shapes of its own.
// Bodies are not loaded, they are forged: out of blocks with worn edges, turned and bent rods, plates, crystals and lumps of
// rock. Every piece hangs on one bone and is written down in the space of that bone: +x is ahead, +y up, +z to the right.

export type Vec = readonly [x: number, y: number, z: number]
export type Point2 = readonly [x: number, y: number]

/** What a surface is made of. The shader treats each its own way. */
export const PLAIN = 0, METAL = 1, TEAM = 2, LAMP = 3, TONE = 4, GEM = 5, CLOTH = 6, TREAD = 7, FLESH = 8, ROCK = 9, EMBER = 10
export interface Paint { c: number; kind: number; gloss: number; /** Colour at the top, when it fades from bottom to top. */ to?: number }
export const paint = (c: number, kind = PLAIN, gloss = .35, to?: number): Paint => ({ c, kind, gloss, to })

/** What a piece needs to be there: gear from this level on, drills from this rank on, or only up to a rank. */
export interface Gate { gear?: number; rank?: number; until?: number }
const gateOf = ({ gear = 0, rank = 0, until }: Gate) => gear + rank * 8 + (until === undefined ? 0 : (until + 1) * 32)

/** Pieces shorter than this are not worth drawing from afar. */
const SMALL = [0, .09, .2] as const

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }
const mixed = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
/** The same shape every time it is forged. */
export const chance = (seed: number) => { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

export interface Mesh { position: Float32Array; normal: Int8Array; color: Uint8Array; meta: Uint8Array; index: Uint32Array; bones: number }

export class Forge {
  readonly p: number[] = []; readonly n: number[] = []; readonly c: number[] = []; readonly meta: number[] = []; readonly index: number[] = []
  protected bone = 0; protected gate = 0; protected flip = 1; protected top = 0
  /** Where the next piece goes: three columns of a turn, then the spot. */
  protected frame = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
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
  both(work: (side: 0 | 1) => void) { work(0); this.flip = -1; work(1); this.flip = 1; return this }
  /** Pieces that are only there from some gear or drill on. */
  only(gate: Gate, work: () => void) { const before = this.gate; this.gate = gateOf(gate); work(); this.gate = before; return this }
  /** Small things nobody sees from afar. */
  fine(work: () => void) { if (this.far === 0) work(); return this }
  middle(work: () => void) { if (this.far < 2) work(); return this }
  protected round(n: number) { return this.far === 0 ? n : this.far === 1 ? Math.max(4, Math.min(9, Math.round(n * .5))) : Math.max(3, Math.min(6, Math.round(n * .34))) }

  // ---- writing it down -----------------------------------------------------------------------
  protected emit(points: readonly Vec[], normals: readonly Vec[], triangles: readonly number[], { c, kind, gloss, to }: Paint, tint?: readonly number[]) {
    const f = this.frame, s = this.flip, first = this.p.length / 3
    if (this.far && kind !== TEAM) { let size = 0; for (let q = 0; q < 3; q++) { let a = Infinity, b = -Infinity; for (const v of points) { a = Math.min(a, v[q]); b = Math.max(b, v[q]) } size = Math.max(size, b - a) } if (size < SMALL[this.far]) return }
    let low = Infinity, high = -Infinity
    if (to !== undefined) for (const [, y] of points) { low = Math.min(low, y); high = Math.max(high, y) }
    points.forEach((v, k) => {
      const m = normals[k], x = f[0] * v[0] + f[3] * v[1] + f[6] * v[2] + f[9], y = f[1] * v[0] + f[4] * v[1] + f[7] * v[2] + f[10], z = f[2] * v[0] + f[5] * v[1] + f[8] * v[2] + f[11]
      this.p.push(x, y, z * s)
      this.n.push(f[0] * m[0] + f[3] * m[1] + f[6] * m[2], f[1] * m[0] + f[4] * m[1] + f[7] * m[2], (f[2] * m[0] + f[5] * m[1] + f[8] * m[2]) * s)
      const t = to === undefined ? 0 : (v[1] - low) / (high - low || 1), shade = tint?.[k] ?? 1, part = (shift: number) => Math.min(255, ((c >> shift & 255) * (1 - t) + ((to ?? 0) >> shift & 255) * t) * shade)
      this.c.push(part(16), part(8), part(0)); this.meta.push(this.bone, kind, Math.round(gloss * 255), this.gate)
    })
    for (let k = 0; k < triangles.length; k += 3) { const [a, b, d] = [triangles[k] + first, triangles[k + 1] + first, triangles[k + 2] + first]; if (s > 0) this.index.push(a, b, d); else this.index.push(a, d, b) }
  }
  /** Flat faces, each with an edge of its own. */
  protected facets(faces: readonly (readonly Vec[])[], look: Paint, shade?: (face: number) => number) {
    const points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], tint: number[] = []
    faces.forEach((face, k) => {
      const n = unit(cross(minus(face[1], face[0]), minus(face[2], face[0]))), at = points.length, t = shade?.(k) ?? 1
      for (const v of face) { points.push(v); normals.push(n); tint.push(t) }
      for (let i = 2; i < face.length; i++) triangles.push(at, at + i - 1, at + i)
    })
    this.emit(points, normals, triangles, look, tint)
  }
  /** A net of points with rows and columns, smooth all over. Rows may close to a ring; a row that is there twice makes an edge. */
  protected net(rows: readonly (readonly Vec[])[], ring: boolean, look: Paint) {
    const many = rows[0].length, points = rows.flat(), sums = points.map(() => [0, 0, 0]), triangles: number[] = []
    for (let r = 1; r < rows.length; r++) for (let k = 0; k < (ring ? many : many - 1); k++) {
      const a = (r - 1) * many + k, b = (r - 1) * many + (k + 1) % many, d = r * many + k, e = r * many + (k + 1) % many
      for (const [i, j, l] of [[a, d, b], [b, d, e]]) {
        const n = cross(minus(points[j], points[i]), minus(points[l], points[i])), size = Math.hypot(...n)
        if (size < 1e-9) continue
        triangles.push(i, j, l)
        for (const v of [i, j, l]) for (let q = 0; q < 3; q++) sums[v][q] += n[q]
      }
    }
    // The points of a pole all look the same way.
    for (let r = 0; r < rows.length; r++) if (rows[r].every(v => Math.hypot(...minus(v, rows[r][0])) < 1e-6)) { const all = [0, 0, 0]; for (let k = 0; k < many; k++) for (let q = 0; q < 3; q++) all[q] += sums[r * many + k][q]; for (let k = 0; k < many; k++) sums[r * many + k] = all }
    this.emit(points, sums.map(n => unit(n as unknown as Vec)), triangles, look)
  }

  // ---- pieces ----------------------------------------------------------------------------------
  /** A block around a spot. Its edges are worn round; its upper side may be smaller and out of the middle. */
  block(look: Paint, spot: Vec, [w, h, d]: Vec, { edge = .12, taper = [1, 1], lean = [0, 0], turn = [0, 0, 0] }: { edge?: number; taper?: Point2; lean?: Point2; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      const cut = this.far > 0 ? 0 : Math.min(w, h, d) * edge, at = (sx: number, sy: number, sz: number, ix: number, iy: number, iz: number): Vec => {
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
      for (const [axis, , order] of faces) {
        const [a, b, c, e] = order.map(([x, y, z]) => id(x, y, z) * 3 + axis), n = unit(cross(minus(points[b], points[a]), minus(points[c], points[a])))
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
      this.emit(points, normals, triangles, look)
    })
  }
  /** Something turned on a lathe, around the upright axis: pairs of radius and height, from the bottom to the top. */
  turned(look: Paint, spot: Vec, profile: readonly Point2[], { round = 14, turn = [0, 0, 0], crease = .6, wide = 1 }: { round?: number; turn?: Vec; crease?: number; wide?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = this.round(round), rows: Vec[][] = [], ring = ([r, y]: Point2): Vec[] => Array.from({ length: many }, (_, k) => { const a = k / many * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r * wide] })
      profile.forEach((at, k) => {
        rows.push(ring(at))
        const before = profile[k - 1], after = profile[k + 1]
        if (before && after) { const a = Math.atan2(at[1] - before[1], at[0] - before[0]), b = Math.atan2(after[1] - at[1], after[0] - at[0]), bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (bend > crease) rows.push(ring(at)) }
      })
      this.net(rows, true, look)
    })
  }
  /** A plain rod or cone that stands upright on its spot unless it is turned. */
  rod(look: Paint, spot: Vec, low: number, high: number, tall: number, { round = 10, turn = [0, 0, 0], open = false }: { round?: number; turn?: Vec; open?: boolean } = {}) {
    return this.turned(look, spot, open ? [[low, 0], [high, tall]] : [[0, 0], [low, 0], [high, tall], [0, tall]], { round, turn })
  }
  /** A rod that lies along the way ahead, from its spot on. */
  pipe(look: Paint, spot: Vec, r0: number, r1: number, long: number, round = 10) { return this.rod(look, spot, r0, r1, long, { round, turn: [0, -Math.PI / 2, 0] }) }
  ball(look: Paint, spot: Vec, [rx, ry, rz]: Vec, { round = 12, turn = [0, 0, 0], from = 0, to = 1 }: { round?: number; turn?: Vec; from?: number; to?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = this.round(round), tall = Math.max(this.far ? 2 : 3, Math.round(many * .6 * (to - from)))
      this.net(Array.from({ length: tall + 1 }, (_, i) => { const b = (from + (to - from) * i / tall) * Math.PI - Math.PI / 2; return Array.from({ length: many }, (_, k): Vec => { const a = k / many * Math.PI * 2; return [Math.cos(b) * Math.cos(a) * rx, Math.sin(b) * ry, Math.cos(b) * Math.sin(a) * rz] }) }), true, look)
    })
  }
  /** A cap of another colour on a ball, a little thicker than the ball itself. */
  cap(look: Paint, spot: Vec, [rx, ry, rz]: Vec, from = .7, { round = 14, turn = [0, 0, 0] }: { round?: number; turn?: Vec } = {}) { return this.ball(look, spot, [rx * 1.025, ry * 1.035, rz * 1.025], { round, from, turn }) }
  /** A bent rod through some points, thinner or thicker at each of them, and flattened if one likes. */
  bent(look: Paint, path: readonly Vec[], thick: readonly number[] | number, { round = 7, flat = 1, up = [0, 1, 0] }: { round?: number; flat?: number; up?: Vec } = {}) {
    const many = this.round(round), radius = (k: number) => typeof thick === 'number' ? thick : thick[k], rows: Vec[][] = []
    let side: Vec = [0, 0, 1]
    path.forEach((at, k) => {
      const way = unit(minus(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)])), across = k ? cross(side, way) : up
      side = Math.hypot(...across) > 1e-4 ? unit(cross(way, across)) : unit(cross(way, [.3, .2, 1]))
      const over = cross(side, way), r = radius(k), ring = (s: number): Vec[] => Array.from({ length: many }, (_, i) => { const a = i / many * Math.PI * 2, u = Math.cos(a) * s, v = Math.sin(a) * s * flat; return [at[0] + side[0] * u + over[0] * v, at[1] + side[1] * u + over[1] * v, at[2] + side[2] * u + over[2] * v] })
      if (!k) rows.push(ring(0), ring(r), ring(r)); else if (k === path.length - 1) rows.push(ring(r), ring(r), ring(0)); else rows.push(ring(r))
    })
    // Whichever way the net has turned out, its outside has to look out.
    const probe = rows[1], n = cross(minus(rows[Math.min(rows.length - 1, 3)][0], probe[0]), minus(probe[1], probe[0])), out = minus(probe[0], path[0])
    this.net(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? rows : rows.map(row => [...row].reverse()), true, look)
    return this
  }
  /** A flat piece cut out of a sheet: its outline lies along the way ahead and upwards, `thick` goes to both sides. Edges may be sharp like those of a blade. */
  plate(look: Paint, spot: Vec, outline: readonly Point2[], thick: number, { edge = .25, sharp = false, turn = [0, 0, 0] }: { edge?: number; sharp?: boolean; turn?: Vec } = {}) {
    return this.at(spot, turn, () => {
      let area = 0
      outline.forEach(([x, y], k) => { const [u, v] = outline[(k + 1) % outline.length]; area += x * v - u * y })
      const rim = area > 0 ? [...outline] : [...outline].reverse(), many = rim.length, inset = this.far > 0 && !sharp ? 0 : thick * edge
      // Drawn in along the middle line of each corner.
      const inner = rim.map(([x, y], k): Point2 => {
        const [ax, ay] = rim[(k + many - 1) % many], [bx, by] = rim[(k + 1) % many], la = Math.hypot(x - ax, y - ay) || 1, lb = Math.hypot(bx - x, by - y) || 1
        const nx = -(y - ay) / la - (by - y) / lb, ny = (x - ax) / la + (bx - x) / lb, d = Math.hypot(nx, ny) || 1, wide = sharp ? thick * 1.6 * edge / .25 : inset, s = Math.min(wide, la * .45, lb * .45) * Math.min(2, 2 / d)
        return [x + nx / d * s, y + ny / d * s]
      })
      const faces = triangulate(inner), half = thick / 2, outer = sharp ? 0 : half - inset, points: Vec[] = [], normals: Vec[] = [], triangles: number[] = []
      for (const s of [1, -1]) {
        const at = points.length
        for (const [x, y] of inner) { points.push([x, y, half * s]); normals.push([0, 0, s]) }
        for (let k = 0; k < faces.length; k += 3) triangles.push(at + faces[k], at + faces[s > 0 ? k + 1 : k + 2], at + faces[s > 0 ? k + 2 : k + 1])
      }
      rim.forEach(([x, y], k) => {
        const next = (k + 1) % many, [u, v] = rim[next], d = Math.hypot(u - x, v - y) || 1, nx = (v - y) / d, ny = -(u - x) / d
        const rows: [Point2, number, Vec][] = [[inner[k], half, [0, 0, 1]], [rim[k], outer, sharp ? unit([nx * .7, ny * .7, .7]) : [nx, ny, 0]]], down: [Point2, number, Vec][] = [[rim[k], -outer, sharp ? unit([nx * .7, ny * .7, -.7]) : [nx, ny, 0]], [inner[k], -half, [0, 0, -1]]]
        const line = [...rows, ...down], ends = [[inner[next], half], [rim[next], outer], [rim[next], -outer], [inner[next], -half]] as [Point2, number][]
        for (let q = 0; q < 3; q++) {
          if (sharp ? q === 1 : this.far > 0 && q !== 1) continue
          const a = points.length, one = line[q], two = line[q + 1]
          points.push([...one[0], one[1]], [...two[0], two[1]], [...ends[q + 1][0], ends[q + 1][1]], [...ends[q][0], ends[q][1]])
          normals.push(one[2], two[2], two[2], one[2]); triangles.push(a, a + 1, a + 2, a, a + 2, a + 3)
        }
      })
      this.emit(points, normals, triangles, look)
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
  /** A lump of rock, never quite round. */
  rock(look: Paint, spot: Vec, [rx, ry, rz]: Vec, seed: number, { rough = .2, turn = [0, 0, 0], fine = 1 }: { rough?: number; turn?: Vec; fine?: 0 | 1 } = {}) {
    return this.at(spot, turn, () => {
      const random = chance(seed + 3), { points, faces } = sphere(this.far > 0 ? 0 : fine), bumpy = points.map(v => { const s = 1 - rough + random() * rough * 2; return [v[0] * rx * s, v[1] * ry * s, v[2] * rz * s] as Vec })
      this.facets(faces.map(f => f.map(k => bumpy[k])), look, () => .88 + random() * .26)
    })
  }
  /** A ring that lies flat around its spot. */
  hoop(look: Paint, spot: Vec, r: number, thick: number, { round = 18, turn = [0, 0, 0], tall = 1, from = 0, to = 1 }: { round?: number; turn?: Vec; tall?: number; from?: number; to?: number } = {}) {
    return this.at(spot, turn, () => {
      const many = Math.max(6, this.round(round)), whole = to - from > .999, cut = this.far > 0 ? 3 : 6
      this.net(Array.from({ length: many + 1 }, (_, i) => { const a = (from + (to - from) * i / many) * Math.PI * 2; return Array.from({ length: cut }, (_, k): Vec => { const b = -(k + .5) / cut * Math.PI * 2, s = r + Math.cos(b) * thick; return [Math.cos(a) * s, Math.sin(b) * thick * tall, Math.sin(a) * s] }) }), true, look)
      if (!whole && !this.far) for (const e of [from, to]) { const a = e * Math.PI * 2; this.ball(look, [Math.cos(a) * r, 0, Math.sin(a) * r], [thick, thick * tall, thick], { round: 6 }) }
    })
  }

  // ---- finished ----------------------------------------------------------------------------------
  /** Darkens every corner by how much of the body stands around it. `place` says where the bones are while somebody just stands there. */
  finish(place: (bone: number, x: number, y: number, z: number) => Vec): Mesh {
    const many = this.p.length / 3, spots = new Float32Array(many * 3), ways = new Float32Array(many * 3)
    let low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
    for (let k = 0; k < many; k++) {
      const bone = this.meta[k * 4], at = place(bone, this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]), to = place(bone, this.p[k * 3] + this.n[k * 3], this.p[k * 3 + 1] + this.n[k * 3 + 1], this.p[k * 3 + 2] + this.n[k * 3 + 2])
      for (let q = 0; q < 3; q++) { spots[k * 3 + q] = at[q]; ways[k * 3 + q] = to[q] - at[q]; low = low.map((v, i) => i === q ? Math.min(v, at[q]) : v); high = high.map((v, i) => i === q ? Math.max(v, at[q]) : v) }
    }
    const span = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) || 1, N = 26, cell = span / (N - 4), full = new Uint8Array(N * N * N)
    const slot = (x: number, y: number, z: number) => { const i = ((x - low[0]) / cell + 2) | 0, j = ((y - low[1]) / cell + 2) | 0, k = ((z - low[2]) / cell + 2) | 0; return i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N ? -1 : (i * N + j) * N + k }
    for (let t = 0; t < this.index.length; t += 3) {
      // Pieces that not everybody has throw no shade.
      if (this.meta[this.index[t] * 4 + 3]) continue
      const [a, b, c] = [this.index[t] * 3, this.index[t + 1] * 3, this.index[t + 2] * 3], long = Math.max(Math.hypot(spots[b] - spots[a], spots[b + 1] - spots[a + 1], spots[b + 2] - spots[a + 2]), Math.hypot(spots[c] - spots[a], spots[c + 1] - spots[a + 1], spots[c + 2] - spots[a + 2]), Math.hypot(spots[c] - spots[b], spots[c + 1] - spots[b + 1], spots[c + 2] - spots[b + 2])), steps = Math.min(24, Math.ceil(long / cell * 1.4) + 1)
      for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) { const u = i / steps, v = j / steps, w = 1 - u - v, k = slot(spots[a] * w + spots[b] * u + spots[c] * v, spots[a + 1] * w + spots[b + 1] * u + spots[c + 1] * v, spots[a + 2] * w + spots[b + 2] * u + spots[c + 2] * v); if (k >= 0) full[k] = 1 }
    }
    const color = new Uint8Array(many * 4), normal = new Int8Array(many * 4)
    for (let k = 0; k < many; k++) {
      const nx = ways[k * 3], ny = ways[k * 3 + 1], nz = ways[k * 3 + 2]
      let open = 0, all = 0
      for (const [x, y, z] of RAYS) {
        const dot = x * nx + y * ny + z * nz
        if (dot < .15) continue
        // Light from above counts more than light from below.
        const weight = dot * (1 + y * .6); all += weight
        let free = 1
        for (let s = 2; s <= 7; s++) { const c = slot(spots[k * 3] + (nx * .9 + x * s) * cell, spots[k * 3 + 1] + (ny * .9 + y * s) * cell, spots[k * 3 + 2] + (nz * .9 + z * s) * cell); if (c < 0) break; if (full[c]) { free = (s - 2) / 9; break } }
        open += weight * free
      }
      const shade = all ? open / all : 1, ground = Math.min(1, .62 + (spots[k * 3 + 1] - low[1]) / span * 1.1)
      for (let q = 0; q < 3; q++) { color[k * 4 + q] = this.c[k * 3 + q]; normal[k * 4 + q] = Math.round(this.n[k * 3 + q] * 127) }
      color[k * 4 + 3] = Math.round(Math.max(.12, Math.min(1, (.22 + .86 * shade) * ground)) * 255)
    }
    return { position: Float32Array.from(this.p), normal, color, meta: Uint8Array.from(this.meta), index: Uint32Array.from(this.index), bones: this.top }
  }
}
const RAYS: readonly Vec[] = Array.from({ length: 22 }, (_, k) => { const y = 1 - (k + .5) / 11, a = k * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r] })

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
/** Twenty faces, or eighty of them. */
function sphere(fine: 0 | 1) {
  if (spheres[fine]) return spheres[fine]
  const g = (1 + Math.sqrt(5)) / 2, points: Vec[] = ([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]] as Vec[]).map(unit)
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  if (fine) {
    const seen = new Map<string, number>(), half = (a: number, b: number) => { const key = a < b ? a + ' ' + b : b + ' ' + a; let k = seen.get(key); if (k === undefined) { seen.set(key, k = points.length); points.push(unit(mixed(points[a], points[b], .5))) } return k }
    faces = faces.flatMap(([a, b, c]) => { const d = half(a, b), e = half(b, c), f = half(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]] })
  }
  return spheres[fine] = { points, faces }
}
