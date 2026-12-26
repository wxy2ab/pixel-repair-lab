// Flesh for bodies that stand right in front of the camera. Muscles, fat and bones are lumps that flow into each other, and one skin is
// drawn over all of them, so that no rod shows where it has been stuck into a ball. A brush adds dirt, stripes and worn edges.
import { type Quat, turn } from '../moves'
import { chance, plain, type Paint, type Smith, type Vec } from '../smith'

/** An egg with three radii, or a rod from `at` to `to` with a radius at either end. */
export interface Lump {
  at: Vec; r: Vec | number; to?: Vec; end?: number; turn?: Vec
  /** How softly it flows into what is already there. */
  k?: number
  /** Takes away instead of adding: eye sockets, mouths, the furrow between two muscles. */
  cut?: true
  /** The same on the other side of the body. */
  two?: true
}
/** Two of them, right and left. */
export const two = (l: Lump): Lump => ({ ...l, two: true }), cut = (l: Lump): Lump => ({ ...l, cut: true })
type Field = (x: number, y: number, z: number) => number
const near = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / (k || 1); return Math.min(a, b) - h * h * k * .25 }

function distance({ at, r, to, end, turn: way }: Lump): Field {
  const [ax, ay, az] = at
  if (to) {
    const r0 = typeof r === 'number' ? r : r[0], r1 = end ?? r0, bx = to[0] - ax, by = to[1] - ay, bz = to[2] - az, l = bx * bx + by * by + bz * bz || 1
    return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, u = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l)); return Math.hypot(px - bx * u, py - by * u, pz - bz * u) - r0 - (r1 - r0) * u }
  }
  if (typeof r === 'number') return (x, y, z) => Math.hypot(x - ax, y - ay, z - az) - r
  const [rx, ry, rz] = r, q: Quat | null = way ? turn(...way as [number, number, number]) : null, small = Math.min(rx, ry, rz)
  return (x, y, z) => {
    let px = x - ax, py = y - ay, pz = z - az
    if (q) { const [qx, qy, qz] = [-q[0], -q[1], -q[2]], w = q[3], tx = 2 * (qy * pz - qz * py), ty = 2 * (qz * px - qx * pz), tz = 2 * (qx * py - qy * px); px += w * tx + qy * tz - qz * ty; py += w * ty + qz * tx - qx * tz; pz += w * tz + qx * ty - qy * tx }
    const a = Math.hypot(px / rx, py / ry, pz / rz), b = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return b < 1e-6 ? -small : a * (a - 1) / b
  }
}
/** How far a spot is from the skin over all these lumps. */
export function field(lumps: readonly Lump[], soft: number, skin?: Field): Field {
  const parts = lumps.map(l => ({ far: distance(l), k: l.k ?? soft, cut: !!l.cut, two: !!l.two }))
  return (x, y, z) => { let d = 9; for (const p of parts) { const e = p.far(x, y, p.two ? Math.abs(z) : z); d = p.cut ? -near(-d, e, p.k) : near(d, e, p.k) } return skin ? d + skin(x, y, z) : d }
}

// ---- the brush -----------------------------------------------------------------------------------------
/** What the brush does to a spot of a bone that looks a certain way: nothing, lighter or darker, or another colour and how much of it. */
export type Stroke = (at: Vec, out: Vec) => number | readonly [colour: number, much: number] | undefined
/** Goes over everything forged inside with a brush. */
export function brushed(f: Smith, stroke: Stroke, work: () => void) { const from = f.p.length / 3; work(); dab(f, from, stroke); return f }
function dab(f: Smith, from: number, stroke: Stroke) {
  for (let v = from; v < f.p.length / 3; v++) {
    const i = v * 3, s = stroke([f.p[i], f.p[i + 1], f.p[i + 2]], [f.n[i], f.n[i + 1], f.n[i + 2]]); if (s === undefined) continue
    for (let q = 0; q < 3; q++) { const c = f.c[i + q]; f.c[i + q] = Math.max(0, Math.min(255, Math.round(typeof s === 'number' ? c * s : c + ((s[0] >> (16 - q * 8) & 255) - c) * Math.max(0, Math.min(1, s[1]))))) }
  }
}
/** Several strokes, one over the other. */
export const over = (...strokes: Stroke[]) => (f: Smith, work: () => void) => { const from = f.p.length / 3; work(); for (const s of strokes) dab(f, from, s); return f }
/** 0 below `a`, 1 above `b`. */
export const rise = (v: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u) }
/** Spots and blotches that are the same every time: from -1 to 1. */
export function speck(x: number, y: number, z: number, size = .1) {
  const i = Math.floor(x / size), j = Math.floor(y / size), k = Math.floor(z / size), u = x / size - i, v = y / size - j, w = z / size - k, s = (t: number) => t * t * (3 - 2 * t)
  const h = (a: number, b: number, c: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1 }
  const mix = (a: number, b: number, t: number) => a + (b - a) * t, e = s(u), g = s(v), o = s(w)
  return mix(mix(mix(h(i, j, k), h(i + 1, j, k), e), mix(h(i, j + 1, k), h(i + 1, j + 1, k), e), g), mix(mix(h(i, j, k + 1), h(i + 1, j, k + 1), e), mix(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), e), g), o)
}

// ---- the skin --------------------------------------------------------------------------------------------
export interface Wrap {
  /** The skin is drawn around the line between these two spots, or around one. All of the body has to be seen from there. */
  from: Vec; to?: Vec
  rings?: number; round?: number
  /** The share of the rings that closes its start and its end. */
  caps?: readonly [number, number]
  /** Only this part of it, 0 to 1: the rest is hidden inside something else. */
  part?: readonly [number, number]
  soft?: number
  /** More points ahead than behind, up to .7. `side` is where most of them are, seen from the line. */
  front?: number; side?: Vec
  /** Warts, bark and wrinkles: added to the distance. */
  skin?: Field
  stroke?: Stroke
  /** How dark folds are, and how large something has to be to count as one. */
  dark?: number; fold?: number
}
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }, cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const E = .004, outward = (d: Field, x: number, y: number, z: number): Vec => { const a = d(x + E, y - E, z - E), b = d(x - E, y - E, z + E), c = d(x - E, y + E, z - E), e = d(x + E, y + E, z + E); return unit([a - b - c + e, -a - b + c + e, -a + b - c + e]) }
/** Finds spots of the skin: `v` goes along the line from 0 to 1, `turn` once around it, with 0 ahead (or on its `side`) and .25 to the right. */
export function skinOf(lumps: readonly Lump[], { from, to = from, caps, soft = .05, front = 0, side, skin }: Wrap) {
  const dist = field(lumps, soft, skin), along: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], long = Math.hypot(...along), axis: Vec = long < 1e-5 ? [0, 1, 0] : unit(along), [a0, a1] = caps ?? (long < 1e-5 ? [.5, .5] : [.24, .24])
  let ahead = side ?? (Math.abs(axis[0]) > .8 ? [0, 1, 0] as Vec : [1, 0, 0] as Vec); const d0 = ahead[0] * axis[0] + ahead[1] * axis[1] + ahead[2] * axis[2]; ahead = unit([ahead[0] - axis[0] * d0, ahead[1] - axis[1] * d0, ahead[2] - axis[2] * d0]); const right = cross(ahead, axis)
  let far = 0; for (const l of lumps) { const s = typeof l.r === 'number' ? Math.max(l.r, l.end ?? 0) : Math.max(...l.r); if (!l.cut) for (const p of [l.at, l.to ?? l.at]) for (const o of [from, to]) far = Math.max(far, Math.hypot(p[0] - o[0], p[1] - o[1], Math.abs(p[2]) + Math.abs(o[2])) + s) }
  const at = (v: number, turned: number): Vec => {
    const up = v < a0 ? -(1 - v / a0) * Math.PI / 2 : v > 1 - a1 ? (v - 1 + a1) / a1 * Math.PI / 2 : 0, u = v <= a0 ? 0 : v >= 1 - a1 ? 1 : (v - a0) / (1 - a0 - a1 || 1), o: Vec = [from[0] + along[0] * u, from[1] + along[1] * u, from[2] + along[2] * u], c = Math.cos(up), s = Math.sin(up)
    const b = turned * Math.PI * 2, a = b - front * Math.sin(b), ca = Math.cos(a) * c, sa = Math.sin(a) * c, way: Vec = [ahead[0] * ca + right[0] * sa + axis[0] * s, ahead[1] * ca + right[1] * sa + axis[1] * s, ahead[2] * ca + right[2] * sa + axis[2] * s]
    let t = far * 1.15; for (let k = 0; k < 60 && t > 0; k++) { const d = dist(o[0] + way[0] * t, o[1] + way[1] * t, o[2] + way[2] * t); if (d < 6e-4) break; t -= Math.max(d * .8, 8e-4) }
    t = Math.max(t, .002); return [o[0] + way[0] * t, o[1] + way[1] * t, o[2] + way[2] * t]
  }
  return { dist, at, out: (p: Vec) => outward(dist, p[0], p[1], p[2]) }
}
/** Lays a path on the skin, `lift` above it: straps, seams, chains and vines that follow every muscle. */
export function laid(lumps: readonly Lump[], soft: number, path: readonly Vec[], lift = .004): Vec[] {
  const dist = field(lumps, soft)
  return path.map(p => { let [x, y, z] = p; for (let k = 0; k < 12; k++) { const d = dist(x, y, z) - lift; if (Math.abs(d) < 4e-4) break; const g = outward(dist, x, y, z); x -= g[0] * d * .9; y -= g[1] * d * .9; z -= g[2] * d * .9 } return [x, y, z] })
}
/** One skin over many lumps. */
export function mould(f: Smith, look: Paint, lumps: readonly Lump[], wrap: Wrap) {
  const { rings = 14, round = 16, part = [0, 1], stroke, dark = .42, fold = .05 } = wrap, less = f.far === 0 ? 1 : f.far === 1 ? .56 : .41, n = Math.max(4, Math.round(rings * less)), m = Math.max(5, Math.round(round * less)), { dist, at, out } = skinOf(lumps, f.far ? { ...wrap, skin: undefined } : wrap)
  const points: Vec[] = [], normals: Vec[] = [], light: number[] = [], tris: number[] = []
  for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const p = at(part[0] + (part[1] - part[0]) * i / n, j / m), g = out(p); points.push(p); normals.push(g); light.push(1 - dark * (1 - Math.max(0, Math.min(1, dist(p[0] + g[0] * fold, p[1] + g[1] * fold, p[2] + g[2] * fold) / fold)))) }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; if (i || part[0] > 0) tris.push(a, c, b); if (i < n - 1 || part[1] < 1) tris.push(b, c, d) }
  const first = f.p.length / 3; f.mesh(look, points, normals, tris); if (f.p.length / 3 === first) return f
  for (let k = 0; k < points.length; k++) for (let q = 0; q < 3; q++) f.c[(first + k) * 3 + q] = Math.round(f.c[(first + k) * 3 + q] * light[k])
  if (stroke) dab(f, first, stroke); return f
}
/** One lock that lies on a skin: a ridge, dark at its root and bright at its tip. It has no underside unless it is `closed`. */
export function lock(f: Smith, look: Paint, root: Vec, mid: Vec, end: Vec, out: Vec, wide: number, closed = false, high = .42, shade = .62) {
  const way = unit([mid[0] - root[0], mid[1] - root[1], mid[2] - root[2]]), side = unit(cross(way, out)), up = cross(side, way), row = (p: Vec, w: number): Vec[] => [[p[0] - side[0] * w, p[1] - side[1] * w, p[2] - side[2] * w], [p[0] + up[0] * w * high, p[1] + up[1] * w * high, p[2] + up[2] * w * high], [p[0] + side[0] * w, p[1] + side[1] * w, p[2] + side[2] * w]]
  const n = [-.62, 0, .62].map((s): Vec => unit([out[0] * .8 + side[0] * s, out[1] * .8 + side[1] * s, out[2] * .8 + side[2] * s])), tris = [1, 4, 0, 0, 4, 3, 2, 5, 1, 1, 5, 4, 4, 6, 3, 5, 6, 4]; if (closed) tris.push(0, 3, 5, 0, 5, 2, 3, 6, 5)
  const first = f.p.length / 3; f.mesh(look, [...row(root, wide), ...row(mid, wide * .78), end], [...n, ...n, n[1]], tris)
  if (f.p.length / 3 > first) for (let v = 0; v < 7; v++) for (let q = 0; q < 3; q++) { const i = (first + v) * 3 + q; f.c[i] = Math.min(255, Math.round(f.c[i] * (v < 3 ? shade : v < 6 ? .94 : 1.1))) }
  return f
}
/** Locks of fur, leaves or scales that stand on a skin and lie along `way`: one row above the other, those above over those below. */
export function shaggy(f: Smith, look: Paint | ((k: number) => Paint), skin: { at: (v: number, turned: number) => Vec; out: (p: Vec) => Vec }, { from = .1, to = .9, rows = 4, many = 12, long = .1, wide = .03, way = [0, -1, 0], off = .45, left = 0, right = 1, seed = 1, closed = off > .4, high = .42, shade, unless }: { from?: number; to?: number; rows?: number; many?: number; long?: number; wide?: number; way?: Vec | ((p: Vec) => Vec); /** How far their tips stand off. */ off?: number; left?: number; right?: number; seed?: number; closed?: boolean; high?: number; /** How dark it is between them. */ shade?: number; unless?: (p: Vec, out: Vec) => boolean } = {}) {
  const next = chance(seed), r = f.far > 1 ? Math.ceil(rows * .5) : f.far ? Math.ceil(rows * .72) : rows, m = f.far > 1 ? Math.ceil(many * .4) : f.far ? Math.ceil(many * .54) : many, big = f.far > 1 ? 1.9 : f.far ? 1.42 : 1
  for (let i = 0; i < r; i++) for (let j = 0; j < m; j++) {
    const p = skin.at(from + (to - from) * (r < 2 ? .5 : (i + (next() - .5) * .3) / (r - 1)), left + (right - left) * (j + (i % 2) * .5 + (next() - .5) * .4) / m), o = skin.out(p), l = long * (.75 + .5 * next()) * big ** .2; if (unless?.(p, o)) continue
    const g = typeof way === 'function' ? way(p) : way, d0 = g[0] * o[0] + g[1] * o[1] + g[2] * o[2], lie = unit([g[0] - o[0] * d0 + .001, g[1] - o[1] * d0, g[2] - o[2] * d0]), mid: Vec = [0, 1, 2].map(q => p[q] + lie[q] * l * .5 + o[q] * l * off * .62) as unknown as Vec, end: Vec = [0, 1, 2].map(q => p[q] + lie[q] * l + o[q] * l * off * .5) as unknown as Vec, root: Vec = [0, 1, 2].map(q => p[q] - o[q] * wide * .3) as unknown as Vec
    lock(f, typeof look === 'function' ? look(i * m + j) : look, root, mid, end, o, wide * big, closed, high, shade)
  }
  return f
}

/** Broad scales across a breast or a belly, one over the other like tiles, along a line that is drawn down its middle. */
export function scutes(f: Smith, look: Paint, lumps: readonly Lump[], soft: number, line: readonly Vec[], many: number, wide: (u: number) => number, { lift = .02, over = 1.3, across = 6 }: { lift?: number; over?: number; across?: number } = {}) {
  const n = f.far > 1 ? Math.ceil(many * .4) : f.far ? Math.ceil(many * .6) : many, m = f.far ? 3 : across, path = curve(line, 40), at = (u: number): Vec => path[Math.max(0, Math.min(path.length - 1, Math.round(u * (path.length - 1))))], { out } = skinOf(lumps, { from: path[0], soft }), points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = []
  for (let k = 0; k < n; k++) {
    const rows = [[k / n, .002, .62], [(k + over * .8) / n, lift, 1], [(k + over) / n, lift * .92, 1.12], [(k + over * 1.02) / n, -.002, .4]] as const, first = points.length
    for (const [u, up, light] of rows) { const c = at(Math.min(1, u)), w = wide(Math.min(1, (k + .5) / n)); for (const p of laid(lumps, soft, Array.from({ length: m + 1 }, (_, j): Vec => { const s = j / m * 2 - 1; return [c[0], c[1] + Math.abs(s) ** 3 * w * .16, c[2] + s * w] }), up)) { points.push(p); normals.push(out(p)); shade.push(light) } }
    for (let r = 0; r < 3; r++) for (let j = 0; j < m; j++) { const a = first + r * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; tris.push(a, c, b, b, c, d) }
  }
  return facets(f, look, points, normals, tris, shade)
}
// ---- horns, eyes, teeth --------------------------------------------------------------------------------------
/** A smooth curve through some spots, cut into `many` pieces. */
export function curve(path: readonly Vec[], many: number): Vec[] {
  const last = path.length - 1, at = (k: number): Vec => path[Math.max(0, Math.min(last, k))]
  return Array.from({ length: many + 1 }, (_, i): Vec => { const s = Math.min(i / many * last, last - 1e-6), k = Math.floor(s), t = s - k, [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; return [0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)) as unknown as Vec })
}
/** A horn with rings, from its root to a sharp tip, which may have another colour. */
export function horned(f: Smith, look: Paint, path: readonly Vec[], thick: number, { many = 13, round = 9, ribs = .1, tip, root, flat = 1, blunt = .75 }: { many?: number; round?: number; ribs?: number; tip?: number; root?: number; flat?: number; blunt?: number } = {}) {
  const n = f.far > 1 ? 4 : f.far ? Math.max(4, Math.round(many * .5)) : many, line = curve(path, n), at = f.p.length / 3
  f.bent(look, line, line.map((_, k) => Math.max(.003, thick * (1 - k / n) ** blunt * (f.far ? 1 : 1 + (k % 2 ? -ribs : ribs)))), { round, flat }); const all = f.p.length / 3 - at, rows = n + 5
  for (let v = 0; v < all; v++) { const t = Math.floor(v / all * rows) / (rows - 1), c = tip !== undefined && t > .45 ? tip : root; if (c === undefined) continue; const much = c === tip ? rise(t, .45, .95) : 1 - rise(t, 0, .35); for (let q = 0; q < 3; q++) { const i = (at + v) * 3 + q; f.c[i] = Math.round(f.c[i] + ((c >> (16 - q * 8) & 255) - f.c[i]) * much) } }
  return f
}
/** A tooth, a rivet or a spike: a few triangles that end in a point, bent through a spot in the middle if one likes. */
export function fang(f: Smith, look: Paint, from: Vec, to: Vec, r: number, { sides = 4, by, thick = .7, flat = 1, up: over }: { sides?: number; by?: Vec; thick?: number; flat?: number; /** Which way its flat side looks. */ up?: Vec } = {}) {
  const soft = !!over && flat < .6, n = f.far > 1 ? 3 : f.far ? Math.max(3, sides - 1) : sides, points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], line = by ? [from, by, to] : [from, to]
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], next = line[i + 1], way = unit([next[0] - a[0], next[1] - a[1], next[2] - a[2]]), side = unit(cross(way, over ?? (Math.abs(way[1]) > .8 ? [1, 0, 0] : [0, 1, 0]))), up = cross(side, way), s = i ? r * thick : r, slope = r / (Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1)
    for (let k = 0; k < n; k++) { const b = k / n * Math.PI * 2 + Math.PI / 2, c = Math.cos(b), d = Math.sin(b), e = d * flat, g = c * flat; points.push([a[0] + (side[0] * c + up[0] * e) * s, a[1] + (side[1] * c + up[1] * e) * s, a[2] + (side[2] * c + up[2] * e) * s]); const x = soft ? c * .6 : g, y = soft ? .55 + .45 * d : d; normals.push(unit([side[0] * x + up[0] * y + way[0] * slope, side[1] * x + up[1] * y + way[1] * slope, side[2] * x + up[2] * y + way[2] * slope])) }
    if (i) for (let k = 0; k < n; k++) { const e = k, g = (k + 1) % n; tris.push(e, e + n, g, g, e + n, g + n) }
  }
  const last = points.length - n; for (let k = 0; k < n; k++) { const o = normals[last + k], q = normals[last + (k + 1) % n]; points.push(to); normals.push(unit([o[0] + q[0], o[1] + q[1], o[2] + q[2]])); tris.push(last + k, points.length - 1, last + (k + 1) % n) }
  return f.mesh(look, points, normals, tris)
}
/** Rivets around a ring that lies flat. */
export const rivets = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, many: number, size: number, wide = 1) => f.fine(() => { for (let k = 0; k < many; k++) { const a = (k + .5) / many * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); fang(f, look, [x + c * r, y, z + s * r * wide], [x + c * (r + size * .9), y, z + s * (r + size * .9) * wide], size) } })
/** A thin worn edge around something round: the cheapest ring there is. */
export const edge = (f: Smith, look: Paint, spot: Vec, r: number, thick: number, { round = 14, turn: way = [0, 0, 0], tall = 1, wide = 1 }: { round?: number; turn?: Vec; tall?: number; wide?: number } = {}) => f.turned(look, spot, [[r - thick * .4, -thick * tall], [r + thick, 0], [r - thick * .4, thick * tall]], { round, turn: way, wide, crease: 3 })
const black = plain(0x14110f), shine = plain(0xffffff)
export interface Eye { white?: Paint; iris: Paint; slit?: number; lid: Paint; /** How much of it is covered from above and from below, 0 to 1, and how angry the upper lid slopes. */ top?: number; low?: number; mean?: number; /** Where it looks: to its right, up. */ to?: readonly [number, number]; pupil?: Paint }
/** An eye that looks ahead: a ball, its iris and pupil, and two lids that give it a mood. */
export function eye(f: Smith, at: Vec, r: number, { white = plain(0xd8cfae), iris, slit = 0, lid, top = .4, low = .2, mean = .3, to = [0, 0], pupil = black }: Eye) {
  if (f.far > 1) { f.keep(() => f.ball(iris, [at[0] + r * .35, at[1], at[2]], [r * .8, r * .8, r * 1.1], { round: 5 })); return f }
  f.ball(white, at, [r, r, r], { round: 7, turn: [0, -Math.PI / 2, 0], from: .4 })
  f.at(at, [to[0], to[1], 0], () => { const x = r * .42; f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => f.ball(iris, [0, 0, 0], [r * .62, r * .62, r * .62], { round: 8, from: .5 })); f.at([x + r * .28, 0, 0], [0, -Math.PI / 2, 0], () => f.ball(pupil, [0, 0, 0], slit ? [r * .5, r * .4, r * .16 * slit] : [r * .3, r * .38, r * .3], { round: 6, from: .5 })); f.fine(() => fang(f, shine, [x + r * .5, r * .26, r * .18], [x + r * .68, r * .3, r * .2], r * .13)) })
  // The lids are caps of a slightly larger ball: tilted ahead they come down over the eye.
  if (top > 0) f.at(at, [0, 0, -mean], () => f.ball(lid, [0, 0, 0], [r * 1.16, r * 1.16, r * 1.2], { round: 8, from: .56, turn: [0, (1 - 2 * top) * .9 - .19, 0] }))
  if (low > 0) f.ball(lid, at, [r * 1.12, r * 1.12, r * 1.16], { round: 7, to: .42, turn: [0, .25 - (1 - 2 * low) * .9, 0] })
  return f
}
/** Eyes that are nothing but fire in a dark hole: a slit, brighter in its middle. `mean` is how steep it stands. */
export const glare = (f: Smith, [x, y, z]: Vec, r: number, look: Paint, heart: Paint, mean = .5) => f.keep(() => f.at([x, y, z], [0, 0, -mean], () => { fang(f, look, [0, 0, 0], [r * 1.1, 0, r * .1], r * 1.25, { sides: 8, flat: .46, up: [0, 1, 0] }); f.fine(() => fang(f, heart, [r * .5, 0, 0], [r * 1.5, 0, r * .1], r * .5, { sides: 6, flat: .8, up: [0, 1, 0] })) }))
/** Teeth along the edge of a jaw, which is a bow open to the back. Up or down, none like the other. */
export function teeth(f: Smith, look: Paint, [x, y, z]: Vec, [deep, wide]: readonly [number, number], many: number, long: number, { seed = 3, thick = long * .3, spread = 1.15, lean = 0, down = false }: { seed?: number; thick?: number; spread?: number; lean?: number; down?: boolean } = {}) {
  const next = chance(seed), s = down ? -1 : 1, n = f.far ? Math.max(3, Math.round(many * .6)) : many
  if (f.far > 1) return f
  for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 2 * spread, c = Math.cos(a), b = Math.sin(a), l = long * (.7 + .6 * next()), p: Vec = [x - deep + c * deep, y, z + b * wide]; fang(f, look, [p[0], p[1] - s * l * .25, p[2]], [p[0] + c * l * (.05 + lean), p[1] + s * l, p[2]], thick, { by: long > .05 ? [p[0] + c * l * (.12 + lean), p[1] + s * l * .5, p[2] + b * l * .1] : undefined }) }
  return f
}
/** A leaf, a feather or a small fin: a bent rhomb seen from both sides. `out` is where its upper one looks; through the lower one shines the sun. */
export function leaflet(f: Smith, look: Paint, root: Vec, tip: Vec, wide: number, out: Vec, { bend = .14, at = .45, shade = .62 }: { bend?: number; /** Where it is widest. */ at?: number; shade?: number } = {}) {
  const way: Vec = [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]], l = Math.hypot(...way) || 1, side = unit(cross(way, out)), up = unit(cross(side, way)), mid: Vec = [0, 1, 2].map(q => root[q] + way[q] * at + up[q] * l * bend) as unknown as Vec, a: Vec = [0, 1, 2].map(q => mid[q] + side[q] * wide - up[q] * wide * .3) as unknown as Vec, b: Vec = [0, 1, 2].map(q => mid[q] - side[q] * wide - up[q] * wide * .3) as unknown as Vec
  const lit = (s: number, k: number): Vec => unit([0, 1, 2].map(q => up[q] * k + side[q] * s * .4) as unknown as Vec), five = [root, a, mid, b, tip], first = f.p.length / 3
  f.mesh(look, [...five, ...five], [lit(0, 1), lit(1, 1), lit(0, 1), lit(-1, 1), lit(0, 1), lit(0, -1), lit(1, -1), lit(0, -1), lit(-1, -1), lit(0, -1)], [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3, 5, 7, 6, 5, 8, 7, 6, 7, 9, 7, 8, 9])
  if (f.p.length / 3 > first) for (let v = 0; v < 10; v++) for (let q = 0; q < 3; q++) { const i = (first + v) * 3 + q; f.c[i] = Math.min(255, Math.round(f.c[i] * (v % 5 ? v % 5 === 4 ? 1.1 : 1 : shade) * (v > 4 ? [1.42, 1.32, 1][q] : 1))) }
  return f
}
/** A mesh whose triangles turn themselves the way their normals look. `shade` makes single corners darker or brighter. */
export function facets(f: Smith, look: Paint, points: readonly Vec[], normals: readonly Vec[], tris: readonly number[], shade?: readonly number[]) {
  const right: number[] = [], less = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]], g = cross(less(points[b], points[a]), less(points[c], points[a])), n = [0, 1, 2].reduce((q, k) => q + g[k] * (normals[a][k] + normals[b][k] + normals[c][k]), 0); right.push(a, ...n > 0 ? [b, c] : [c, b]) }
  const first = f.p.length / 3; f.mesh(look, points, normals, right)
  if (shade && f.p.length / 3 > first) shade.forEach((k, v) => { for (let q = 0; q < 3; q++) { const i = (first + v) * 3 + q; f.c[i] = Math.max(0, Math.min(255, Math.round(f.c[i] * k))) } })
  return f
}
/** Broad scales along the underside of something that lies along +x, like those of a snake: each covers the beginning of the next. `r` tells how thick it is at `x`. */
export function bands(f: Smith, look: Paint, r: (x: number) => number, from: number, to: number, many: number, { half = 1, lift = .012, round = 4, dark = .5, wide = 1 }: { half?: number; lift?: number; round?: number; dark?: number; wide?: number } = {}) {
  const n = f.far > 1 ? 0 : f.far ? Math.ceil(many * .6) : many, m = f.far ? Math.max(2, round - 1) : round, step = (to - from) / (n || 1), points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = []
  for (let k = 0; k < n; k++) {
    const a = from + k * step, b = a + step, base = points.length
    for (const [x, up, lean, tone] of [[a - step * .04, .1, 0, dark], [b, 1, .3, 1.08], [b + step * .05, 0, 1.4, dark * .8]]) for (let i = 0; i <= m; i++) { const u = i / m * 2 - 1, q = u * half, c = Math.cos(q), z = Math.sin(q), o = r(x) + lift * up * (1 - Math.abs(u) ** 3) + .001; points.push([x, -c * o, z * o * wide]); normals.push(unit([lean, -c, z])); shade.push(tone) }
    for (let j = 0; j < 2; j++) for (let i = 0; i < m; i++) { const v = base + j * (m + 1) + i; tris.push(v, v + m + 1, v + 1, v + 1, v + m + 1, v + m + 2) }
  }
  return n ? facets(f, look, points, normals, tris, shade) : f
}
/** A small eye for one head among many: it glows, has a slit and an angry lid, and costs next to nothing. */
export function bead(f: Smith, at: Vec, r: number, iris: Paint, lid: Paint, { mean = .5, to = .5, slit = .14 }: { mean?: number; /** How far it looks outwards. */ to?: number; slit?: number } = {}) {
  const n = f.far ? 5 : 8, points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
  return f.at(at, [to, 0, 0], () => {
    for (const [x, o, w] of [[-.1, 1, .5], [.48, .66, 1.2]]) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), b = Math.sin(a); points.push([x * r, c * o * r, b * o * r]); normals.push(unit([w, c, b])) }
    points.push([r * .64, 0, 0]); normals.push([1, 0, 0]); for (let k = 0; k < n; k++) { const e = (k + 1) % n; tris.push(k, e, n + k, e, n + e, n + k, n + k, n + e, n * 2) }
    f.keep(() => facets(f, iris, points, normals, tris)); f.middle(() => { facets(f, black, [[r * .5, r * .72, 0], [r * .69, 0, r * slit], [r * .5, -r * .72, 0], [r * .69, 0, -r * slit]], [[1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]], [0, 1, 3, 1, 2, 3]); fang(f, lid, [r * .5, r * (.62 - mean), -r * .95], [-r * .2, r * (.75 + mean * .8), r * 1.5], r * .62, { sides: 4, flat: .7, by: [r * .5, r * .78, r * .2], thick: .95 }) }); f.fine(() => fang(f, lid, [r * .4, -r * .72, -r], [-r * .1, -r * .7, r * 1.3], r * .4, { sides: 4, by: [r * .36, -r * .92, 0], thick: 1 }))
  })
}
/** A sucker: a pale rim around a dark hollow. */
export function cup(f: Smith, look: Paint, at: Vec, out: Vec, r: number, sides = 6) {
  const way = unit(out), side = unit(cross(way, Math.abs(way[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), points: Vec[] = [[at[0] + way[0] * r * .12, at[1] + way[1] * r * .12, at[2] + way[2] * r * .12]], normals: Vec[] = [way], tris: number[] = [], shade = [.3]
  for (const [o, h, lean, tone] of [[.82, .5, .2, 1.15], [1.1, -.15, 1.2, .8]]) for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2, c = Math.cos(a) , b = Math.sin(a), d: Vec = [side[0] * c + up[0] * b, side[1] * c + up[1] * b, side[2] * c + up[2] * b]; points.push([0, 1, 2].map(q => at[q] + d[q] * o * r + way[q] * h * r) as unknown as Vec); normals.push(unit([0, 1, 2].map(q => way[q] + d[q] * lean) as unknown as Vec)); shade.push(tone) }
  for (let k = 0; k < sides; k++) { const e = (k + 1) % sides; tris.push(0, 1 + k, 1 + e, 1 + k, 1 + sides + k, 1 + e, 1 + e, 1 + sides + k, 1 + sides + e) }
  return facets(f, look, points, normals, tris, shade)
}
/** A barnacle: a stump with a dark hole at its top. */
export function barnacle(f: Smith, look: Paint, at: Vec, out: Vec, r: number, sides = 6) {
  const way = unit(out), side = unit(cross(way, Math.abs(way[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = [], n = f.far ? 5 : sides
  for (const [o, h, lean, tone] of [[1.1, -.2, 1, .72], [.52, 1.25, .8, 1.15], [.36, 1.15, -.3, .3]]) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), b = Math.sin(a), d: Vec = [side[0] * c + up[0] * b, side[1] * c + up[1] * b, side[2] * c + up[2] * b]; points.push([0, 1, 2].map(q => at[q] + d[q] * o * r + way[q] * h * r) as unknown as Vec); normals.push(unit([0, 1, 2].map(q => way[q] * (lean < 0 ? 1 : .4) + d[q] * lean) as unknown as Vec)); shade.push(tone * (lean > 0 && k % 2 ? .86 : 1)) }
  points.push([0, 1, 2].map(q => at[q] + way[q] * r * .7) as unknown as Vec); normals.push(way); shade.push(.1)
  for (let k = 0; k < n; k++) { const e = (k + 1) % n; for (const j of [0, n]) tris.push(j + k, j + e, j + n + k, j + e, j + n + e, j + n + k); tris.push(n * 2 + k, n * 2 + e, n * 3) }
  return facets(f, look, points, normals, tris, shade)
}
/** A spot in the hide: thin, uneven, and lying close to whatever `on` lays it on. */
export function fleck(f: Smith, look: Paint, on: (path: Vec[], lift: number) => Vec[], [x, y, z]: Vec, out: Vec, r: number, { sides = 8, seed = 1, rim = 1.25, long = 1 }: { sides?: number; seed?: number; rim?: number; long?: number } = {}) {
  const next = chance(seed), way = unit(out), side = unit(cross(way, Math.abs(way[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), ring = Array.from({ length: sides }, (_, k): Vec => { const a = k / sides * Math.PI * 2, o = r * (.8 + .4 * next()), c = Math.cos(a) * o * long, b = Math.sin(a) * o; return [x + side[0] * c + up[0] * b, y + side[1] * c + up[1] * b, z + side[2] * c + up[2] * b] })
  return facets(f, look, [...on([[x, y, z]], .006), ...on(ring, .0015)], Array.from({ length: sides + 1 }, () => way), Array.from({ length: sides }, (_, k) => [0, 1 + k, 1 + (k + 1) % sides]).flat(), [.9, ...ring.map(() => rim)])
}
/** A plate that lies on something: its upper side alone, and an edge which is rolled over, so that it looks thick. `out` tells where outwards is. */
export function crust(f: Smith, look: Paint, trim: Paint | null, rows: readonly (readonly Vec[])[], out: (p: Vec) => Vec, r = .008, deep = .012, stroke?: Stroke) {
  const n = rows.length - 1, m = rows[0].length - 1, flat = rows.flat(), outs = flat.map(out), at = (j: number, i: number) => j * (m + 1) + i, tris: number[] = [], [a, b, c] = [flat[at(n >> 1, m >> 1)], flat[at(n >> 1, (m >> 1) + 1)], flat[at((n >> 1) + (n > 1 ? 1 : n), m >> 1)]]
  const g = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), o = outs[at(n >> 1, m >> 1)], turned = g[0] * o[0] + g[1] * o[1] + g[2] * o[2] > 0, add = (x: number, y: number, z: number) => tris.push(x, ...turned ? [z, y] : [y, z])
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { add(at(j, i), at(j + 1, i), at(j, i + 1)); add(at(j, i + 1), at(j + 1, i), at(j + 1, i + 1)) }
  const from = f.p.length / 3; f.mesh(look, flat, outs, tris); if (stroke) dab(f, from, stroke)
  if (f.far > 1) return f
  // Once around the border: up on the rolled edge, and down again on its other side.
  const loop: number[] = []; for (let i = 0; i < m; i++) loop.push(at(0, i)); for (let j = 0; j < n; j++) loop.push(at(j, m)); for (let i = m; i > 0; i--) loop.push(at(n, i)); for (let j = n; j > 0; j--) loop.push(at(j, 0))
  const many = loop.length, points: Vec[] = [], normals: Vec[] = [], more: number[] = [], roll = !f.far && !!trim, high = trim ? r : 0, wide = roll ? 3 : 2
  loop.forEach((v, k) => {
    const p = flat[v], u = outs[v], q = flat[loop[(k + many - 1) % many]], s = flat[loop[(k + 1) % many]], e0 = cross([s[0] - q[0], s[1] - q[1], s[2] - q[2]], u), sign = turned ? 1 : -1, e = unit([e0[0] * sign, e0[1] * sign, e0[2] * sign]), spot = (x: number, y: number): Vec => [p[0] + e[0] * x + u[0] * y, p[1] + e[1] * x + u[1] * y, p[2] + e[2] * x + u[2] * y], way = (x: number, y: number): Vec => unit([e[0] * x + u[0] * y, e[1] * x + u[1] * y, e[2] * x + u[2] * y])
    if (roll) { points.push(spot(-r * 1.8, 0)); normals.push(way(-.7, 1)) } points.push(spot(0, high)); normals.push(way(.35, 1)); points.push(spot(high * .5, -deep)); normals.push(way(1, .1))
  })
  for (let k = 0; k < many; k++) for (let w = 0; w < wide - 1; w++) { const x = k * wide + w, y = (k + 1) % many * wide + w; if (turned) more.push(x, x + 1, y, y, x + 1, y + 1); else more.push(x, y, x + 1, y, y + 1, x + 1) }
  return f.mesh(trim ?? look, points, normals, more)
}
/** A plate that follows what lies under it, `lift` above the skin: from one share of the line to another, and between two turns around it, which may change on its way. Returns its rows. */
export function plated(f: Smith, look: Paint, lumps: readonly Lump[], wrap: Wrap, [low, high]: readonly [number, number], sides: readonly [number, number] | ((v: number) => readonly [number, number]), { down = 5, across = 8, lift = .01, thick = .012, trim, r = .008, stroke }: { down?: number; across?: number; lift?: number | ((v: number, u: number) => number); thick?: number; /** A rim along its two sides and its far end. */ trim?: Paint; r?: number; stroke?: Stroke } = {}): Vec[][] {
  const n = f.far > 1 ? Math.max(2, Math.round(down * .4)) : f.far ? Math.max(2, Math.round(down * .6)) : down, m = f.far > 1 ? 4 : f.far ? Math.max(4, Math.round(across * .6)) : across, skin = skinOf(lumps, wrap)
  const rows = Array.from({ length: n + 1 }, (_, j) => { const v = low + (high - low) * j / n, [a, b] = typeof sides === 'function' ? sides(j / n) : sides; return Array.from({ length: m + 1 }, (_, i): Vec => { const p = skin.at(v, a + (b - a) * i / m), o = skin.out(p), l = typeof lift === 'number' ? lift : lift(j / n, i / m); return [p[0] + o[0] * l, p[1] + o[1] * l, p[2] + o[2] * l] }) })
  crust(f, look, trim ?? null, rows, p => skin.out(p), r, thick, stroke)
  return rows
}
