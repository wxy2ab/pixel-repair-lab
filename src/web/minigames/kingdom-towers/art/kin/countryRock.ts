// How the large landscapes at the edge of the map are cut: ridges and spurs with gullies between them, beds of rock, scree at the foot,
// and small trees that tell how big all this is.
import { type Smith } from '../smith'
import { bumps } from '../wild'
import { chance, clamp, crossed, faces, lerp, type Paint, shaft, sub, TAU, unit, type Vec } from './countryKit'

export { bumps }
/** A ridge from spot to spot: x, z and height of each. The land falls away to both sides of it. */
export type Spine = readonly (readonly [x: number, z: number, high: number])[]
/** The highest of all ridges at a spot; `steep` is how much the land falls in a metre. */
export function ridges(list: readonly Spine[], steep: number, wander = .3) {
  const parts = list.flatMap(line => line.slice(1).map((b, k) => ({ a: line[k], b })))
  return (x: number, z: number) => {
    const u = x + wander * bumps(x * .8, 4, z * .8), v = z + wander * bumps(x * .8, 9, z * .8); let top = -9
    for (const { a, b } of parts) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((u - a[0]) * dx + (v - a[1]) * dz) / (dx * dx + dz * dz || 1)), d = Math.sqrt((u - a[0] - dx * t) ** 2 + (v - a[1] - dz * t) ** 2 + .075) - .274, h = lerp(a[2], b[2], t) - d * steep; const k = .35, e = clamp(.5 + .5 * (h - top) / k); top = lerp(top, h, e) + k * e * (1 - e) }
    return top
  }
}
/** Beds of rock: a gentle ledge, then a wall, again and again. `much` 0 leaves the land as it is. */
export const terraced = (y: number, step: number, much: number, ledge = .5) => { const t = y / step, i = Math.floor(t), r = t - i, g = r < ledge ? r / ledge * .22 : .22 + (r - ledge) / (1 - ledge) * .78; return lerp(y, (i + g) * step, much) }
/** Fine unevenness of three sizes. */
export const rough = (x: number, z: number, much: number, seed = 0) => much * (.55 * bumps(x * .7 + seed, 1, z * .7) + .3 * bumps(x * 1.7, 2, z * 1.7 + seed) + .22 * bumps(x * 3.9 + seed, 3, z * 3.9))
export interface Relief {
  from: readonly [x: number, z: number]; to: readonly [x: number, z: number]; cell: number; high: (x: number, z: number) => number; paints: readonly Paint[]
  /** Which paint a facet gets: its middle, the way it looks, and how much the land around it rises above it. -1 leaves it out. */
  pick: (at: Vec, n: Vec, hollow: number) => number; /** How crisp the edges are, 0 to 1. */ crisp?: number; /** Paints that flow without edges: snow, lava. */ soft?: readonly number[]; low?: number; /** Paint of the edge that goes on into the ground; else that of the land above it. */ rim?: number; /** Moves the points after they are cut, for overhangs. */ bend?: (v: Vec) => Vec
}
/** Cuts a landscape out of a function of height. */
export function relief(f: Smith, { from, to, cell, high, paints, pick, crisp = .62, soft: flowing = [], low = -.12, rim, bend }: Relief) {
  const size = cell * [1, 1.75, 2.75][f.far], nx = Math.max(4, Math.round((to[0] - from[0]) / size)), nz = Math.max(4, Math.round((to[1] - from[1]) / size)), sx = (to[0] - from[0]) / nx, sz = (to[1] - from[1]) / nz, wide = nx + 1, p: Vec[] = []
  const shake = (i: number, k: number, q: number) => { const s = Math.sin(i * 127.1 + k * 311.7 + q * 74.7) * 43758.5453; return s - Math.floor(s) - .5 }
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const x = from[0] + (i + shake(i, k, 1) * .66 + (k % 2 ? .25 : -.25)) * sx, z = from[1] + (k + shake(i, k, 2) * .66) * sz; p.push([x, high(x, z), z]) }
  const tri: [number, number, number][] = [], h = (q: number) => p[q][1]
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * wide + i, b = a + 1, c = a + wide + 1, d = a + wide; if (Math.max(h(a), h(b), h(c), h(d)) < low) continue; const list: [number, number, number][] = Math.abs(h(a) - h(c)) < Math.abs(h(b) - h(d)) ? [[a, c, b], [a, d, c]] : [[a, d, b], [b, d, c]]; for (const t of list) if (Math.max(h(t[0]), h(t[1]), h(t[2])) >= low) tri.push(t) }
  const q = bend ? p.map(bend) : p, soft = q.map(() => [0, 0, 0]), own = tri.map(([a, b, c]): Vec => { const n = crossed(sub(q[b], q[a]), sub(q[c], q[a])); for (const v of [a, b, c]) for (let e = 0; e < 3; e++) soft[v][e] += n[e]; return unit(n) }), sort = paints.map(() => ({ p: [] as Vec[], n: [] as Vec[], t: [] as number[] }))
  // A single triangle does not stand against its neighbours: snow and turf lie in patches.
  const mids = tri.map(([a, b, c]): Vec => [(q[a][0] + q[b][0] + q[c][0]) / 3, (q[a][1] + q[b][1] + q[c][1]) / 3, (q[a][2] + q[b][2] + q[c][2]) / 3]); let kind = tri.map((_, k) => { const mid = mids[k], r = size * 1.3; return pick(mid, own[k], f.far ? 0 : (high(mid[0] + r, mid[2]) + high(mid[0] - r, mid[2]) + high(mid[0], mid[2] + r) + high(mid[0], mid[2] - r)) / 4 - mid[1]) }); const edges = new Map<number, number[]>(); tri.forEach((t, k) => { for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], key = Math.min(a, b) * p.length + Math.max(a, b), l = edges.get(key); if (l) l.push(k); else edges.set(key, [k]) } })
  for (let pass = 0; pass < 2; pass++) kind = tri.map((t, k) => { const near: number[] = []; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; for (const o of edges.get(Math.min(a, b) * p.length + Math.max(a, b))!) if (o !== k) near.push(kind[o]) } return near.length > 1 ? near.find((v, i) => v !== kind[k] && near.indexOf(v) !== i) ?? kind[k] : kind[k] })
  tri.forEach(([a, b, c], k) => {
    const n = own[k], which = kind[k], to_ = sort[which], hard = flowing.includes(which) ? .12 : crisp; if (!to_) return
    for (const v of [a, b, c]) { const s = unit(soft[v] as unknown as Vec); to_.t.push(to_.p.length); to_.p.push(q[v]); to_.n.push(unit([lerp(s[0], n[0], hard), lerp(s[1], n[1], hard), lerp(s[2], n[2], hard)])) }
  })
  // Its rim goes on into the ground, for on a slope the lower side would hang in the air. The foot runs evenly, however ragged the rim is.
  if (low <= 0) {
    const edge: [number, number, number][] = [], out = new Map<number, [number, number]>(), next = new Map<number, number>(), last = new Map<number, number>()
    edges.forEach(([k, more], key) => { if (more !== undefined) return; const t = tri[k], e = [0, 1, 2].find(e => Math.min(t[e], t[(e + 1) % 3]) * p.length + Math.max(t[e], t[(e + 1) % 3]) === key)!, a = t[e], b = t[(e + 1) % 3]; edge.push([a, b, rim ?? kind[k]]); next.set(a, b); last.set(b, a); for (const v of [a, b]) { const o = out.get(v) ?? [0, 0]; o[0] -= q[b][2] - q[a][2]; o[1] += q[b][0] - q[a][0]; out.set(v, o) } })
    const away = (v: number): Vec => { const [x, z] = out.get(v)!, l = Math.hypot(x, z) || 1; return [x / l, 0, z / l] }, foot = (v: number): Vec => { const a = q[last.get(v) ?? v], b = q[next.get(v) ?? v], d = away(v); return [(a[0] + b[0] + q[v][0]) / 3 + d[0] * 1.2, q[v][1] - 2.3, (a[2] + b[2] + q[v][2]) / 3 + d[2] * 1.2] }
    for (const [a, b, k] of edge) {
      const to = sort[k]; if (!to) continue; const c = foot(a), d = foot(b), flows = flowing.includes(k), slope = (v: number): Vec => { const o = away(v); return unit([o[0] * .75, .66, o[2] * .75]) }
      for (const [list, ends] of [[[q[b], q[a], c], [b, a, a]], [[q[b], c, d], [b, a, b]]] as [Vec[], number[]][]) { const n = unit(crossed(sub(list[1], list[0]), sub(list[2], list[0]))); list.forEach((v, i) => { to.t.push(to.p.length); to.p.push(v); to.n.push(flows ? slope(ends[i]) : n) }) }
    }
  }
  sort.forEach((s, k) => { if (s.p.length) f.mesh(paints[k], s.p, s.n, s.t) })
  return f
}
export interface Stack { at: readonly [x: number, z: number]; low: number; high: number; many: number; round: number; /** How far the rock reaches in a direction, at a height from 0 to 1. */ reach: (a: number, t: number) => number; seed?: number; lean?: readonly [number, number]; /** What lies on the ledges and on top. */ lid?: Paint }
/** A tower of beds that lie on each other, each a little wider or narrower than the last, with ledges between them. */
export function stack(f: Smith, looks: readonly Paint[], { at: [x, z], low, high, many, round, reach, seed = 1, lean = [0, 0], lid = looks[1] }: Stack) {
  const n = Math.max(6, Math.round(round * [1, .64, .44][f.far])), beds = Math.max(3, Math.round(many * [1, .7, .5][f.far])), roll = chance(seed * 37 + 1), parts = Array.from({ length: beds }, () => .7 + roll() * .7), whole = parts.reduce((s, v) => s + v, 0), bins = looks.map((): Vec[][] => []), tops: Vec[][] = []; let up = 0, last: Vec[] | undefined
  for (let b = 0; b < beds; b++) {
    const t0 = up / whole, t1 = (up + parts[b]) / whole, y0 = lerp(low, high, t0), y1 = lerp(low, high, t1), swell = 1 + (roll() - .5) * .13, k0 = b * 3, q = (seed + b * 3 + Math.floor(roll() * 2)) % looks.length; up += parts[b]
    const row = (t: number, y: number, by: number, e: number): Vec[] => Array.from({ length: n }, (_, k) => { const a = (k + (e % 2) * .5 * 0) / n * TAU, r = reach(a, t) * swell * by * (1 + .11 * bumps(Math.cos(a) * 2.1 + seed, y * .9, Math.sin(a) * 2.1) + .05 * bumps(Math.cos(a) * 5 + e, y * 2, Math.sin(a) * 5)); return [x + lean[0] * t + Math.cos(a) * r, y + .07 * (y1 - y0) * bumps(a * 2, e + seed, 1), z + lean[1] * t + Math.sin(a) * r] })
    const a = row(t0, y0, 1, k0), m = f.far > 1 ? undefined : row(lerp(t0, t1, .78), lerp(y0, y1, .8), 1.01, k0 + 1), c = row(t1, y1, f.far > 1 ? .96 : .94, k0 + 2), strip = (u: Vec[], v: Vec[], out: Vec[][]) => { for (let k = 0; k < n; k++) { const j = (k + 1) % n; if ((k + b) % 2) out.push([u[k], v[k], v[j]], [u[k], v[j], u[j]]); else out.push([u[k], v[k], u[j]], [u[j], v[k], v[j]]) } }
    if (last) strip(last, a, tops); if (m) { strip(a, m, bins[q]); strip(m, c, bins[(q + (roll() > .5 ? 1 : 0)) % looks.length]) } else strip(a, c, bins[q]); last = c
  }
  const mid: Vec = [last!.reduce((s, v) => s + v[0], 0) / n, high + .06 * (high - low) / beds, last!.reduce((s, v) => s + v[2], 0) / n]; for (let k = 0; k < n; k++) tops.push([last![k], mid, last![(k + 1) % n]])
  bins.forEach((list, k) => faces(f, looks[k], list)); return faces(f, lid, tops)
}
/** A little fir of three skirts, for the foot of a mountain. */
export const fir = (f: Smith, look: Paint, [x, y, z]: Vec, s: number, seed = 0) => { const n = f.far ? 4 : 5; if (f.far > 1) { shaft(f, look, [x, y, z], 3, [[.24 * s, 0], [0, s]], { turn: seed }); return } for (const [a, r, b] of f.far ? [[.08, .27, .7], [.42, .2, 1]] : [[.1, .28, .55], [.32, .22, .78], [.56, .15, 1]]) shaft(f, look, [x, y, z], n, [[r * s, a * s], [0, b * s]], { turn: seed + a * 7 }) }
/** Strews things over a landscape where `fits` says yes; the work gets the spot and a number from 0 to 1. */
export function strewn(high: (x: number, z: number) => number, from: readonly [number, number], to: readonly [number, number], many: number, seed: number, fits: (y: number, slope: number, x: number, z: number) => boolean, work: (at: Vec, t: number, k: number) => void) {
  const roll = chance(seed * 97 + 11); let done = 0
  for (let q = 0; q < many * 40 && done < many; q++) { const x = lerp(from[0], to[0], roll()), z = lerp(from[1], to[1], roll()), y = high(x, z), t = roll(), slope = Math.hypot(high(x + .15, z) - high(x - .15, z), high(x, z + .15) - high(x, z - .15)) / .3; if (fits(y, slope, x, z)) work([x, y, z], t, done++) }
}
/** A splinter of rock, ice or crystal from its foot to its tip, with flat sides and a slanting head. */
export function shard(f: Smith, look: Paint, a: Vec, b: Vec, r: number, sides = 6, { head = .2, seed = 1, slim = .8, top }: { head?: number; seed?: number; slim?: number; /** What lies on its head. */ top?: Paint } = {}) {
  const roll = chance(seed * 71 + 3), d = unit(sub(b, a)), s = unit(crossed(d, Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), o = crossed(s, d), n = f.far > 1 ? Math.min(4, sides) : sides, long = Math.hypot(...sub(b, a)), radii = Array.from({ length: n }, () => .78 + roll() * .44), turns = Array.from({ length: n }, (_, k) => (k + (roll() - .5) * .45) / n * TAU)
  const spot = (t: number, k: number, by: number): Vec => { const q = (k + n) % n, rr = r * radii[q] * by, c = Math.cos(turns[q]) * rr, e = Math.sin(turns[q]) * rr, l = t * long; return [a[0] + d[0] * l + s[0] * c + o[0] * e, a[1] + d[1] * l + s[1] * c + o[1] * e, a[2] + d[2] * l + s[2] * c + o[2] * e] }
  const cut = Array.from({ length: n }, (_, k) => 1 - head * (.55 + .45 * Math.sin(turns[k] + seed)) - head * .2 * roll()), sidesOf: Vec[][] = [], heads: Vec[][] = []
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; sidesOf.push([spot(0, k, 1), spot(0, j, 1), spot(cut[j], j, slim), spot(cut[k], k, slim)].reverse()); heads.push([spot(cut[k], k, slim), spot(cut[j], j, slim), b].reverse() as Vec[]) }
  faces(f, look, sidesOf); return faces(f, top ?? look, heads)
}
/** One ring of a body: where its middle is, half its width to the side and half its height. */
export type Girth = readonly [x: number, y: number, z: number, wide: number, high?: number]
/** A body, a neck, a tail: rings along a path, joined smoothly. `belly` paints the part that looks down or, on a coil, inwards. */
export function swept(f: Smith, look: Paint, line: readonly Girth[], round: number, { rows = 2, belly, side = [0, 0, 1], inner, curl = false }: { /** How many rings between two given ones. */ rows?: number; belly?: Paint; /** The way its width lies. */ side?: Vec; /** What it is coiled round: there the belly is. */ inner?: Vec; /** The belly lies inside every bend, as on an arm with suckers. */ curl?: boolean } = {}) {
  const parts = f.far > 1 ? 1 : f.far ? Math.max(1, rows - 1) : rows, n = Math.max(4, Math.round(round * [1, .72, .55][f.far])), list: Girth[] = [], full = line.map(([x, y, z, w, h = w]): [number, number, number, number, number] => [x, y, z, w, h])
  for (let i = 0; i < full.length - 1; i++) { const a = full[Math.max(0, i - 1)], b = full[i], c = full[i + 1], d = full[Math.min(full.length - 1, i + 2)]; for (let k = 0; k < parts; k++) { const t = k / parts, q = b.map((_, e) => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)); list.push([q[0], q[1], q[2], Math.max(.004, q[3]), Math.max(.004, q[4])]) } } list.push(full[full.length - 1])
  let s0 = side; const rings = list.map(([x, y, z, w, h = w], i): Vec[] => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), dot = d[0] * s0[0] + d[1] * s0[1] + d[2] * s0[2], s = unit([s0[0] - d[0] * dot, s0[1] - d[1] * dot, s0[2] - d[2] * dot]); s0 = s; const u = crossed(s, d); return Array.from({ length: n }, (_, k): Vec => { const t = k / n * TAU, c = Math.cos(t) * w, e = Math.sin(t) * h; return [x + s[0] * c + u[0] * e, y + s[1] * c + u[1] * e, z + s[2] * c + u[2] * e] }) })
  const p = rings.flat(), sums = p.map(() => [0, 0, 0]), top: number[] = [], low: number[] = []
  for (let r = 1; r < rings.length; r++) for (let k = 0; k < n; k++) { const a = (r - 1) * n + k, b = (r - 1) * n + (k + 1) % n, c = r * n + (k + 1) % n, d = r * n + k; for (const [i, j, l] of [[a, c, b], [a, d, c]]) { const m = crossed(sub(p[j], p[i]), sub(p[l], p[i])); if (Math.hypot(...m) < 1e-9) continue; for (const v of [i, j, l]) for (let q = 0; q < 3; q++) sums[v][q] += m[q]; const [cx, , cz] = list[r], o = unit(m), u = list[Math.max(0, r - 2)], v = list[r], w = list[Math.min(list.length - 1, r + 2)], bow = unit([u[0] + w[0] - 2 * v[0], u[1] + w[1] - 2 * v[1], u[2] + w[2] - 2 * v[2]]); (belly && (curl ? o[0] * bow[0] + o[1] * bow[1] + o[2] * bow[2] > .6 : inner ? o[0] * (inner[0] - cx) + o[2] * (inner[2] - cz) > .35 * Math.hypot(inner[0] - cx, inner[2] - cz) || o[1] < -.72 : o[1] < -.42) ? low : top).push(i, j, l) } }
  const normals = sums.map(m => unit(m as unknown as Vec)); f.mesh(look, p, normals, top); if (low.length && belly) f.mesh(belly, p, normals, low); return list
}
