// What the country is put together from: walls and gables, roofs that sag a little, windows that light up at night, doors with steps,
// timber frames, chimneys. Houses stand by the dozen, so every piece is made of as few faces as it can be.
import { type Model, thing } from '../../scene/cast'
import { blend, bone, chance, glass, iron, leaf, matt, type Paint, plain, pole, rock, shade, shingles, type Smith, stones, thatch, type Vec, wood } from '../smith'

export { blend, bone, chance, glass, iron, matt, plain, pole, rock, shade, shingles, type Smith, stones, thatch, thing, wood, type Model, type Paint, type Vec }
export type Flat = readonly [z: number, y: number]
export const PI = Math.PI, TAU = PI * 2
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (t: number, a = 0, b = 1) => Math.max(a, Math.min(b, t)), ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u) }
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
export const crossed = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

// ---- what things are made of -------------------------------------------------------------------------------------------------
export const TIMBER = 0x5c4531, PLANK = 0x86684a, FIELD = 0x979080, EARTH = 0x7d6a50
/** Plaster that is a little dirty towards the ground. */
export const plaster = (c: number) => matt(shade(c, .84), shade(c, 1.06))
export const beamwood = wood(TIMBER, shade(TIMBER, 1.12)), dark = matt(0x2a2524), soot = matt(0x35302d), brass = iron(0xb08a48), wrought = iron(0x4c4f56)
/** Panes: greenish grey and shiny by day, warm at night. */
export const panes = glass(0x78695a), cold = glass(0x656d76)
export const SLATE = 0x626366, BLUE = 0x5a626b, TILE = 0x7d594b, RUST = 0x876850, STRAW = 0x9c8d6d, MOSS = 0x6f7450

// ---- faces ---------------------------------------------------------------------------------------------------------------------
/** Flat faces of one colour. The corners of each run round it against the clock as one looks at it from outside. */
export function faces(f: Smith, look: Paint, list: readonly (readonly Vec[])[]) {
  const p: Vec[] = [], n: Vec[] = [], t: number[] = []
  for (const face of list) { const m = unit(face.slice(1, -1).reduce<Vec>((sum, v, k) => plus(sum, crossed(sub(v, face[0]), sub(face[k + 2], face[0]))), [0, 0, 0])), at = p.length; for (const v of face) { p.push(v); n.push(m) } for (let k = 2; k < face.length; k++) t.push(at, at + k - 1, at + k) }
  if (p.length) f.mesh(look, p, n, t)
  return f
}
/** A smooth net of rows of points. Its outside is where rows and points turn against the clock; `back` turns it over. */
export function net(f: Smith, look: Paint, rows: readonly (readonly Vec[])[], { back = false, ring = false }: { back?: boolean; ring?: boolean } = {}) {
  const many = rows[0].length, p = rows.flat(), sums = p.map(() => [0, 0, 0]), t: number[] = []
  for (let r = 1; r < rows.length; r++) for (let k = 0; k < (ring ? many : many - 1); k++) {
    const a = (r - 1) * many + k, b = (r - 1) * many + (k + 1) % many, c = r * many + (k + 1) % many, d = r * many + k
    for (const [i, j, l] of back ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]) { const m = crossed(sub(p[j], p[i]), sub(p[l], p[i])); if (Math.hypot(...m) < 1e-9) continue; t.push(i, j, l); for (const v of [i, j, l]) for (let q = 0; q < 3; q++) sums[v][q] += m[q] }
  }
  f.mesh(look, p, sums.map(m => unit(m as unknown as Vec)), t)
  return f
}
/** The sides of a box between two corners, by letters: front `x`, back `X`, top `y`, bottom `Y`, right `z`, left `Z`. */
export function box([x0, y0, z0]: Vec, [x1, y1, z1]: Vec, sides = 'xXyzZ'): Vec[][] {
  const out: Vec[][] = []
  if (sides.includes('x')) out.push([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]); if (sides.includes('X')) out.push([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]])
  if (sides.includes('y')) out.push([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]); if (sides.includes('Y')) out.push([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]])
  if (sides.includes('z')) out.push([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]); if (sides.includes('Z')) out.push([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]])
  return out
}
/** A box around a spot, standing on its height. */
export const bay = ([x, y, z]: Vec, [w, h, d]: Vec, sides?: string) => box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], sides)
/** A sheet with a thickness downwards and closed edges: roofs, awnings. */
export function slab(f: Smith, look: Paint, rows: readonly (readonly Vec[])[], thick: number, { rim = look, under = rim, back = false }: { rim?: Paint; under?: Paint | null; back?: boolean } = {}) {
  net(f, look, rows, { back }); if (f.far > 1) return f
  const low = rows.map(r => r.map(([x, y, z]): Vec => [x, y - thick, z])); if (under && f.far === 0) net(f, under, low, { back: !back })
  const last = rows.length - 1, end = rows[0].length - 1, line: Vec[] = [...rows[0], ...rows.slice(1).map(r => r[end]), ...[...rows[last]].reverse().slice(1), ...rows.slice(1, last).reverse().map(r => r[0])], edge: Vec[][] = []
  for (let k = 0; k < line.length; k++) { const a = line[k], b = line[(k + 1) % line.length], c: Vec = [b[0], b[1] - thick, b[2]], d: Vec = [a[0], a[1] - thick, a[2]]; if (Math.hypot(...sub(a, b)) > 1e-6) edge.push(back ? [a, b, c, d] : [b, a, d, c]) }
  return faces(f, rim, edge)
}

// ---- houses ---------------------------------------------------------------------------------------------------------------------
/** Lays the work out on one wall of a house: 0 front, 1 right, 2 back, 3 left. There x sticks out of the wall, z runs along it. */
export const wall = (f: Smith, which: number, long: number, wide: number, work: () => void, [cx, cz]: Flat = [0, 0]) => f.at(([[cx + long / 2, 0, cz], [cx, 0, cz + wide / 2], [cx - long / 2, 0, cz], [cx, 0, cz - wide / 2]] as Vec[])[which], [which * PI / 2, 0, 0], work)
/** Four walls, with gables under a ridge that runs ahead (`along` x) or across (z). `long` ahead, `wide` across. */
export function hull(long: number, wide: number, low: number, high: number, rise: number, along: 'x' | 'z' | '' = '', [cx, cz]: Flat = [0, 0]): Vec[][] {
  const a = cx - long / 2, b = cx + long / 2, c = cz - wide / 2, d = cz + wide / 2
  const front: Vec[] = [[b, low, d], [b, low, c], [b, high, c], [b, high, d]], back: Vec[] = [[a, low, c], [a, low, d], [a, high, d], [a, high, c]], right: Vec[] = [[a, low, d], [b, low, d], [b, high, d], [a, high, d]], left: Vec[] = [[b, low, c], [a, low, c], [a, high, c], [b, high, c]]
  if (along === 'x') { front.splice(3, 0, [b, high + rise, cz]); back.splice(3, 0, [a, high + rise, cz]) }
  if (along === 'z') { right.splice(3, 0, [cx, high + rise, d]); left.splice(3, 0, [cx, high + rise, c]) }
  return [front, back, right, left]
}
export interface Roof { long: number; wide: number; rise: number; eave?: number; verge?: number; sag?: number; flare?: number; thick?: number; /** How much of the ends leans back, 0 to 1. */ hip?: number; trim?: Paint; ridge?: Paint | null; seed?: number; /** False where nobody ever looks under it. */ below?: boolean }
/** A roof with its ridge along z, or along x when `turn` is given. The spot is the middle of the walls' upper edge. */
export function roof(f: Smith, look: Paint, spot: Vec, { long, wide, rise, eave = .16, verge = .1, sag = .05, flare = .06, thick = .055, hip = 0, trim, ridge, seed = 1, below = true }: Roof, turn = 0) {
  return f.at([spot[0], spot[1] + thick * .9, spot[2]], [turn, 0, 0], () => {
    const n = f.far === 0 ? long > 3 ? 5 : 4 : f.far === 1 ? 2 : 1, m = f.far === 0 && flare > 0 ? 2 : 1, half = wide / 2 + eave, whole = long / 2 + verge, slope = rise / (wide / 2), shift = Math.sin(seed * 7.1) * .012, own = hip > 0 ? whole - hip * half : whole, edge = trim ?? shadeOf(look, .62)
    // u runs along the ridge, t up the slope. The middle hangs through, and the lowest courses kick out.
    const at = (u: number, t: number, s: number): Vec => { const reach = lerp(whole, own, t), sink = sag * (4 * u * (1 - u)) * (.35 + .65 * t) + (f.far ? 0 : shift * Math.sin(u * 9 + t * 4 + s)); return [s * half * (1 - t), rise - slope * half * (1 - t) - flare * Math.sin(t * PI) * rise * .5 - sink, (u * 2 - 1) * reach] }, low = ([x, y, z]: Vec, by = thick): Vec => [x, y - by, z]
    for (const s of [1, -1]) {
      net(f, look, Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at(i / n, j / m, s))), { back: s < 0 }); if (f.far > 1) continue
      const rim = Array.from({ length: n + 1 }, (_, i) => at(i / n, 0, s)); net(f, edge, [rim.map(v => low(v)), rim], { back: s > 0 });
      if (!below) continue
      // The underside is there where one can look under it: along the eaves, and up the slope at the gables. It bends as the tiles do.
      const wall = (eave + .03) / half, end = (verge + .03) / whole / 2, under = (rows: Vec[][]) => net(f, beamwood, rows.map(r => r.map(v => low(v))), { back: s < 0 })
      f.fine(() => under([0, wall].map(t => rim.map((_, i) => at(i / n, t, s))))); if (!hip) for (const [a, b] of [[0, end], [1 - end, 1]]) under((m > 1 ? [0, .5, 1] : [0, 1]).map(t => [at(a, t, s), at(b, t, s)]))
    }
    if (hip > 0) for (const e of [0, 1]) { net(f, look, [0, 1].map(i => Array.from({ length: m + 1 }, (_, j) => at(e, j / m, i ? 1 : -1))), { back: e === 1 }); f.middle(() => { const [a, b] = [at(e, 0, -1), at(e, 0, 1)]; net(f, edge, [[low(a), low(b)], [a, b]], { back: e === 0 }); const t = (verge + .03) / hip / half + (hip < .9 ? .2 : 0); f.fine(() => net(f, beamwood, [[a, b], [at(e, t, -1), at(e, t, 1)]].map(r => r.map(v => low(v))), { back: e === 0 })) }) }
    else f.middle(() => { for (const e of [0, 1]) for (const s of [1, -1]) { const line = (m > 1 ? [0, .5, 1] : [0, 1]).map(t => at(e, t, s)), wide = Math.max(thick, trim ? .1 : 0); net(f, edge, [line.map(([x, y, z]): Vec => [x, y + .012, z]), line.map(([x, y, z]): Vec => [x, y - wide, z])], { back: (s > 0) !== (e === 1) }) } })
    if (ridge !== null) f.middle(() => { const up = ridge ?? shadeOf(look, .82), line = (f.far ? [0, 1] : [0, .5, 1]).map(u => at(u, 1, 1)), q = .06; net(f, up, line.map(([, y, z], k): Vec[] => { const o = (k === 0 ? -.02 : k === line.length - 1 ? .02 : 0); return [[q * 1.4, y - q * .8, z + o], [0, y + q * .7, z + o], [-q * 1.4, y - q * .8, z + o]] })) })
  })
}
export const shadeOf = (p: Paint, by: number): Paint => ({ ...p, c: shade(p.c, by), to: p.to === undefined ? undefined : shade(p.to, by) })

/** Beams on a wall: from spot to spot on it, each as wide as the last number. */
export function beams(f: Smith, look: Paint, list: readonly (readonly [z0: number, y0: number, z1: number, y1: number, wide?: number])[], thick = .035) {
  const out: Vec[][] = []
  for (const [z0, y0, z1, y1, wide = .07] of list) {
    const dz = z1 - z0, dy = y1 - y0, l = Math.hypot(dz, dy) || 1, w = wide / 2, nz = -dy / l * w, ny = dz / l * w, spot = (z: number, y: number, x: number): Vec => [x, y, z], [a, b, c, d]: Flat[] = [[z0 + nz, y0 + ny], [z1 + nz, y1 + ny], [z1 - nz, y1 - ny], [z0 - nz, y0 - ny]]
    out.push([a, b, c, d].map(([z, y]) => spot(z, y, thick))); if (f.far === 0) out.push([spot(...a, 0), spot(...b, 0), spot(...b, thick), spot(...a, thick)], [spot(...c, 0), spot(...d, 0), spot(...d, thick), spot(...c, thick)])
  }
  return faces(f, look, out)
}
/** Cut stones up the corners of a wall. */
export const quoins = (f: Smith, look: Paint, wide: number, low: number, high: number, many: number, size = .15) => f.fine(() => { const step = (high - low) / many; faces(f, look, [-1, 1].flatMap(s => Array.from({ length: many }, (_, k): Vec[] => { const w = size * (k % 2 ? .62 : 1), a = s * wide / 2, b = a - s * w, lo = Math.min(a, b), hi = Math.max(a, b), y = low + k * step; return [[.02, y + .02, hi], [.02, y + .02, lo], [.02, y + step - .02, lo], [.02, y + step - .02, hi]] }))) })
/** A frame of posts, rails and braces for a wall of this height; `at` says where the posts stand. */
export function frame(posts: readonly number[], low: number, high: number, { rails = [], braces = [], wide = .075 }: { rails?: readonly number[]; braces?: readonly (readonly [number, number])[]; wide?: number } = {}) {
  const list: [number, number, number, number, number][] = posts.map(z => [z, low, z, high, wide]); const a = posts[0], b = posts[posts.length - 1]
  for (const y of [low + wide * .4, high - wide * .4, ...rails]) list.push([a, y, b, y, wide]); for (const [z0, z1] of braces) list.push([z0, low + wide * .6, z1, high - wide * .6, wide * .85])
  return list
}

export interface Pane { z: number; y: number; w?: number; h?: number; /** Pointed or round on top. */ arch?: boolean; shutters?: Paint; flowers?: number; sill?: boolean; lit?: Paint; bars?: 0 | 1 | 2 }
const outline = (z: number, y: number, w: number, h: number, arch: boolean, fine: boolean): Flat[] => arch ? [[z + w / 2, y - h / 2], [z - w / 2, y - h / 2], [z - w / 2, y + h * .2], ...(fine ? [[z - w * .36, y + h * .39] as Flat] : []), [z, y + h / 2], ...(fine ? [[z + w * .36, y + h * .39] as Flat] : []), [z + w / 2, y + h * .2]] : [[z + w / 2, y - h / 2], [z - w / 2, y - h / 2], [z - w / 2, y + h / 2], [z + w / 2, y + h / 2]]
/** Windows on a wall: y is the height of their middle. Frames stick out, panes lie behind them. */
export function windows(f: Smith, look: Paint, list: readonly Pane[], { deep = .045, wide = .035, lit = panes }: { deep?: number; wide?: number; lit?: Paint } = {}) {
  const ring: Vec[][] = [], pane: Vec[][] = [], sill: Vec[][] = [], fine = f.far === 0, spot = (x: number) => ([z, y]: Flat): Vec => [x, y, z]
  for (const { z, y, w = .24, h = .32, arch = false, bars = 1, sill: ledge = true, lit: own } of list) {
    const inner = outline(z, y, w, h, arch, fine), outer = outline(z, y, w + wide * 2, h + wide * 2, arch, fine), light: Vec[] = inner.map(spot(fine ? .012 : f.far > 1 ? .03 : .036)); if (own) faces(f, own, [light]); else pane.push(light)
    if (f.far > 1) continue; if (!fine) { ring.push(outer.map(spot(.018))); continue }
    inner.forEach((a, k) => { const j = (k + 1) % inner.length, b = inner[j], c = outer[j], d = outer[k]; ring.push([d, c, b, a].map(spot(deep))); if (k || !ledge) ring.push([spot(0)(d), spot(0)(c), spot(deep)(c), spot(deep)(d)]) }); const q = .011
    if (bars > 0) ring.push([[.022, y - h / 2, z + q], [.022, y - h / 2, z - q], [.022, y + h * (arch ? .48 : .5), z - q], [.022, y + h * (arch ? .48 : .5), z + q]]); for (let i = 1; i <= bars; i++) { const at = y - h / 2 + h * i / (bars + 1) + (arch ? -h * .05 : 0); ring.push([[.02, at - q, z + w / 2], [.02, at - q, z - w / 2], [.02, at + q, z - w / 2], [.02, at + q, z + w / 2]]) }
    if (ledge) sill.push(...box([0, y - h / 2 - wide - .035, z - w / 2 - wide * 1.6], [deep + .035, y - h / 2 - wide, z + w / 2 + wide * 1.6], 'xy'))
  }
  faces(f, lit, pane); faces(f, look, [...ring, ...sill])
  f.middle(() => { for (const { z, y, w = .24, h = .32, shutters } of list) if (shutters) for (const s of [1, -1]) { const a = z + s * (w / 2 + wide + .012), b = z + s * (w / 2 + wide + .012 + w * .52), lo = Math.min(a, b), hi = Math.max(a, b); faces(f, shutters, box([0, y - h / 2 - .01, lo], [.028, y + h / 2 + .01, hi], fine ? 'xzZ' : 'x')); f.fine(() => faces(f, shadeOf(shutters, .72), [-.27, .27].map((t): Vec[] => [[.032, y + h * t - .014, hi - .012], [.032, y + h * t - .014, lo + .012], [.032, y + h * t + .014, lo + .012], [.032, y + h * t + .014, hi - .012]]))) } })
  f.fine(() => { for (const { z, y, w = .24, h = .32, flowers } of list) if (flowers !== undefined) posies(f, [.02, y - h / 2 - wide - .095, z], w * 1.16, flowers) })
  return f
}
/** Four flat sides that meet in a point: a knob, a flower, a fruit. It looks along x, or up. */
export const stud = ([x, y, z]: Vec, r: number, up = false, tall = r): Vec[][] => { const c = [0, 1, 2, 3].map((k): Vec => { const a = k * PI / 2 + PI / 4; return up ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x, y + Math.cos(a) * r, z + Math.sin(a) * r] }), top: Vec = up ? [x, y + tall, z] : [x + tall, y, z]; return c.map((a, k) => up ? [a, top, c[(k + 1) % 4]] : [a, c[(k + 1) % 4], top]) }
/** A box of flowers under a window. */
export function posies(f: Smith, [x, y, z]: Vec, wide: number, tone: number) {
  faces(f, wood(0x6e5338), box([x, y, z - wide / 2], [x + .095, y + .075, z + wide / 2], 'xzZ')); const roll = chance(Math.round((z + 3) * 91 + y * 57)), green: Vec[][] = [], bloom: Vec[][] = [], many = Math.max(4, Math.round(wide / .055))
  for (let k = 0; k < many; k++) { const at: Vec = [x + .03 + roll() * .05, y + .066 + roll() * .02, z + ((k + .5) / many - .5) * wide], r = .034 + roll() * .016; (k % 2 ? green : bloom).push(...stud(at, r, true, r * 1.3)) }
  faces(f, matt(0x66703f), green); return faces(f, matt(tone), bloom)
}
/** A straight round piece between two spots: posts, logs, pots, masts. Cheap: no worn edges, the ends closed only if asked for. */
export function stick(f: Smith, look: Paint, a: Vec, b: Vec, r0: number, r1 = r0, sides = 6, ends = 1) {
  const d = unit(sub(b, a)), side = unit(crossed(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), other = crossed(side, d), p: Vec[] = [], n: Vec[] = [], t: number[] = [], many = f.far > 1 ? Math.min(sides > 5 ? 4 : 3, sides) : f.far ? Math.max(Math.min(4, sides), sides - 2) : sides
  for (let k = 0; k <= many; k++) { const c = Math.cos(k / many * TAU), s = Math.sin(k / many * TAU), m = plus(times(side, c), times(other, s)); p.push(plus(a, times(m, r0)), plus(b, times(m, r1))); n.push(m, m); if (k) t.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2) }
  for (const e of f.far > 1 && r0 < .06 ? [] : ends > 1 ? [1, 0] : ends ? [1] : []) { const m = times(d, e ? 1 : -1), at = p.length, r = e ? r1 : r0; if (r < .004) continue; for (let k = 0; k < many; k++) { const c = Math.cos(k / many * TAU), s = Math.sin(k / many * TAU); p.push(plus(e ? b : a, plus(times(side, c * r), times(other, s * r)))); n.push(m) } for (let k = 2; k < many; k++) t.push(...(e ? [at, at + k, at + k - 1] : [at, at + k - 1, at + k])) }
  f.mesh(look, p, n, t); return f
}
/** A door in its frame, with a step in front of it. */
export function door(f: Smith, trim: Paint, leaf: Paint, z: number, w = .3, h = .6, { low = .04, step = 1, arch = false, stone = stones(FIELD, .3), light = false }: { low?: number; step?: number; arch?: boolean; stone?: Paint; light?: boolean } = {}) {
  const fine = f.far === 0, shape = (ww: number, hh: number) => outline(z, low + hh / 2, ww, hh, arch, fine), inner = shape(w, h), outer = shape(w + .1, h + .05).map(([a, b]): Flat => [a, Math.max(low, b)]), rim: Vec[][] = []
  faces(f, leaf, [inner.map(([q, r]): Vec => [.02, r, q])]); if (f.far > 1) return f
  inner.forEach((a, k) => { if (!k) return; const j = (k + 1) % inner.length, b = inner[j], c = outer[j], d = outer[k]; rim.push([[.055, d[1], d[0]], [.055, c[1], c[0]], [.055, b[1], b[0]], [.055, a[1], a[0]]]); if (fine) rim.push([[0, d[1], d[0]], [0, c[1], c[0]], [.055, c[1], c[0]], [.055, d[1], d[0]]]) }); faces(f, trim, rim)
  f.fine(() => { faces(f, shadeOf(leaf, .7), [-.17, .17].map(t => t * w * 1.9).map((q): Vec[] => [[.026, low, z + q + .006], [.026, low, z + q - .006], [.026, low + h * (arch ? .72 : 1), z + q - .006], [.026, low + h * (arch ? .72 : 1), z + q + .006]])); faces(f, wrought, [.22, .72].map((t): Vec[] => [[.03, low + h * t - .012, z + w * .46], [.03, low + h * t - .012, z - w * .3], [.03, low + h * t + .012, z - w * .3], [.03, low + h * t + .012, z + w * .46]])); faces(f, brass, stud([.02, low + h * .48, z - w * .34], .022)) })
  for (let k = 0; k < step; k++) faces(f, stone, box([0, 0, z - w * .5 - .1 - k * .03], [.13 + (step - 1 - k) * .13, low * (k + 1) / step, z + w * .5 + .1 + k * .03], 'xyzZ'))
  if (light) f.fine(() => { const q = z + w * .5 + .14, y = low + h * .94; faces(f, wrought, [...box([0, y + .075, q - .008], [.1, y + .09, q + .008], 'xyzZY'), ...stud([.09, y + .04, q], .04, true, .035)]); faces(f, glass(0xc99a5c), bay([.09, y - .04, q], [.05, .08, .05], 'xzZ')) })
  return f
}
/** A chimney with its cap and pots. */
export function chimney(f: Smith, look: Paint, [x, y, z]: Vec, high: number, [w, d]: Flat = [.2, .2], pots = 1) {
  faces(f, look, bay([x, y, z], [w, high, d], 'xXzZ')); if (f.far > 1) return faces(f, look, bay([x, y + high, z], [w, .001, d], 'y')); faces(f, shadeOf(look, .86), bay([x, y + high, z], [w * 1.35, .05, d * 1.35], f.far ? 'xXyzZ' : 'xXyzZY'))
  f.fine(() => { for (let k = 0; k < pots; k++) { const q = z + (pots > 1 ? (k - .5) * d * .62 : 0); stick(f, matt(0x7f6254), [x, y + high + .05, q], [x, y + high + .15, q], .046, .038, 6) } })
  return f
}
/** Firewood under a wall, barrels, crates: what stands about where people live. */
export const barrel = (f: Smith, [x, y, z]: Vec, s = 1, tone = 0x75593f) => { const line: [number, number][] = [[.085, 0], [.106, .1], [.088, .21]]; for (let k = 1; k < 3; k++) stick(f, wood(tone), [x, y + line[k - 1][1] * s, z], [x, y + line[k][1] * s, z], line[k - 1][0] * s, line[k][0] * s, 8, k - 1); f.fine(() => { for (const h of [.035, .15]) stick(f, wrought, [x, y + h * s, z], [x, y + (h + .025) * s, z], .1 * s, .103 * s, 8, 0) }); return f }
export const crate = (f: Smith, [x, y, z]: Vec, s: number, turn = 0) => f.at([x, y, z], [turn, 0, 0], () => { faces(f, wood(0x8d7150), bay([0, 0, 0], [s, s, s])); f.fine(() => faces(f, wood(0x67503a), [0, .86].flatMap(h => bay([0, s * h, 0], [s * 1.05, s * .14, s * 1.05], h ? 'xXyzZ' : 'xXzZ')))) })
export const logpile = (f: Smith, [x, y, z]: Vec, long: number, rows = 3, r = .055) => { for (let j = 0; j < rows; j++) for (let k = 0; k < 4 - j; k++) { const h = y + r + j * r * 1.7, q = z + (k - (3 - j) / 2) * r * 2.05; stick(f, pole(k % 2 ? 0x7d6650 : 0x6f5a46), [x - long / 2, h, q], [x + long / 2, h, q], r, r, 6, 2) } return f }
export const dry = leaf(0x645a42, 0x92855f)
/** One tuft of grass or a small plant at the foot of a wall. */
export const tuft = (f: Smith, [x, y, z]: Vec, s: number, look: Paint = leaf(0x666b43, 0x949260)) => { for (let k = 0; k < 4; k++) { const a = k * 1.7 + x * 9; f.blade(look, [x + Math.cos(a) * .02, y - .01, z + Math.sin(a) * .02], [x + Math.cos(a) * s * .5, y + s * (.8 + (k % 2) * .3), z + Math.sin(a) * s * .5], s * .13, .4) } return f }
/** Several shapes of the same thing. They lose their finer pieces sooner than people do. */
export const several = (name: string, list: readonly ((f: Smith) => void)[], more: Partial<Model> = {}): Model[] => list.map((build, k) => thing(`${name} ${k}`, build, { coarse: 1, fine: .7, ...more }))
/** Which way the shoulders of a shape lie does not matter for most, so rods in a ring need only this. */
export const ring = (many: number, r: number, work: (at: Vec, a: number, k: number) => void, shift = 0) => { for (let k = 0; k < many; k++) { const a = (k + shift) / many * TAU; work([Math.cos(a) * r, 0, Math.sin(a) * r], a, k) } }
/** The corner of an outline from which a fan of triangles folds least. */
const hub = (line: readonly (readonly [number, number])[]) => {
  let best = 0, least = Infinity
  line.forEach((a, s) => { let fold = 0; for (let k = 1; k < line.length - 1; k++) { const b = line[(s + k) % line.length], c = line[(s + k + 1) % line.length]; fold += Math.max(0, (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1])) } if (fold < least - 1e-9) { least = fold; best = s } })
  return best
}
/** Cuts an outline, given in x and y against the clock, out of a block that reaches from z0 to z1. */
export function cut(f: Smith, look: Paint, line: readonly (readonly [number, number])[], z0: number, z1: number, { caps = true, open = [] }: { caps?: boolean; /** Edges, by number, that nobody sees. */ open?: readonly number[] } = {}) {
  const out: Vec[][] = line.flatMap(([x, y], k) => { if (open.includes(k)) return []; const [u, v] = line[(k + 1) % line.length]; return [[[x, y, z1], [x, y, z0], [u, v, z0], [u, v, z1]] as Vec[]] })
  if (caps) { const s = hub(line), own = [...line.slice(s), ...line.slice(0, s)]; out.push(own.map(([x, y]): Vec => [x, y, z1]), [own[0], ...own.slice(1).reverse()].map(([x, y]): Vec => [x, y, z0])) }
  return faces(f, look, out)
}
/** A shaft with flat sides, one of them ahead: pairs of the distance to a side and height. */
export function shaft(f: Smith, look: Paint, [x, y, z]: Vec, sides: number, line: readonly (readonly [r: number, y: number])[], { cap = true, turn = 0 }: { cap?: boolean; turn?: number } = {}) {
  const wide = 1 / Math.cos(PI / sides), spot = (r: number, h: number, k: number): Vec => { const a = (k - .5) / sides * TAU + turn; return [x + Math.cos(a) * r * wide, y + h, z + Math.sin(a) * r * wide] }, out: Vec[][] = []
  for (let j = 1; j < line.length; j++) { const [r0, h0] = line[j - 1], [r1, h1] = line[j]; for (let k = 0; k < sides; k++) out.push(r1 < 1e-3 ? [spot(r0, h0, k), spot(0, h1, k), spot(r0, h0, k + 1)] : r0 < 1e-3 ? [spot(0, h0, k), spot(r1, h1, k), spot(r1, h1, k + 1)] : [spot(r0, h0, k), spot(r1, h1, k), spot(r1, h1, k + 1), spot(r0, h0, k + 1)]) }
  const [r, h] = line[line.length - 1]; if (cap && r > 1e-3) out.push(Array.from({ length: sides }, (_, k) => spot(r, h, sides - 1 - k)))
  return faces(f, look, out)
}
/** Teeth of a wall between two spots at its top. */
export function crenels(f: Smith, look: Paint, [x0, y, z0]: Vec, [x1, , z1]: Vec, many: number, [w, h, d]: Vec, inset = .5) {
  const out: Vec[][] = [], turn = Math.atan2(x1 - x0, z1 - z0); f.at([0, 0, 0], () => { for (let k = 0; k < many; k++) { const t = (k + inset) / (many - 1 + inset * 2), cx = lerp(x0, x1, t), cz = lerp(z0, z1, t), q = Math.abs(Math.sin(turn)) > .7; out.push(...bay([cx, y, cz], q ? [d, h, w] : [w, h, d], f.far > 1 ? 'xXzZy' : 'xXyzZ')) } faces(f, look, out) }); return f
}
/** Ivy on a wall: x sticks out of it. A ragged patch, thick at the root, with single leaves around its edge. */
export const ivy = (f: Smith, z: number, y: number, wide: number, high: number, seed = 1, look: Paint = matt(0x4f5836, 0x70784c)) => {
  const roll = chance(seed * 131), n = f.far > 1 ? 5 : f.far ? 8 : 13, reach = (a: number, r: number): [number, number] => { const up = Math.sin(a); return [z + Math.cos(a) * wide * .5 * r * (up > 0 ? 1 - up * .5 : 1), y + high * (.36 + up * r * (up > 0 ? .62 : .36))] }, rim = Array.from({ length: n }, (_, k) => reach(k / n * TAU, (k % 2 ? .74 : .9) + roll() * .2))
  faces(f, f.far ? look : shadeOf(look, .82), rim.map(([a, b], k): Vec[] => { const [c, d] = rim[(k + 1) % n]; return [[.045, y + high * .34, z], [.012, d, c], [.012, b, a]] }))
  f.fine(() => { for (const tone of [.98, 1.2]) faces(f, shadeOf(look, tone), Array.from({ length: 14 }, (): Vec[] => { const [q, h] = reach(roll() * TAU, Math.sqrt(roll()) * 1.12), s = .05 + roll() * .035, t = roll() * 6; return [0, 1, 2, 3].map((j): Vec => { const l = j === 0 ? 1.25 : j === 2 ? .8 : .72; return [j % 2 ? .05 : .085, h - Math.sin(t + j * PI / 2) * s * l, q + Math.cos(t + j * PI / 2) * s * l] }) })) })
  return f
}
/** A pointed stone roof with a knob: pinnacles, turrets. */
export const pinnacle = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, low: number, high: number, tip: Paint = look) => { shaft(f, look, [x, y, z], 4, [[r, 0], [r, low]], { cap: false }); shaft(f, tip, [x, y + low, z], 4, [[r * 1.25, 0], [0, high]]) }
/** A long cloth against a wall, with a pointed foot. x sticks out of the wall. */
export const banner = (f: Smith, look: Paint, z: number, y: number, wide: number, long: number, x = .05) => { const w = wide / 2; faces(f, look, [[[x + .03, y - long + w * .8, w + z], [x + .04, y - long, z], [x + .03, y - long + w * .8, -w + z], [x, y, -w + z], [x, y, w + z]]]); f.middle(() => stick(f, wood(TIMBER), [x + .01, y, z - w - .04], [x + .01, y, z + w + .04], .018, .018, 4, 2)) }
/** Straw, hay, sacks: a soft heap. */
export const heap = (f: Smith, look: Paint, [x, y, z]: Vec, [rx, ry, rz]: Vec, seed = 1) => { const n = f.far > 1 ? 5 : f.far ? 6 : 9, rows = f.far ? 2 : 3, roll = chance(seed * 57), bumps = Array.from({ length: n * (rows + 1) }, () => .86 + roll() * .24); net(f, look, Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: n }, (_, k): Vec => { const u = j / rows * PI / 2, a = k / n * TAU, b = bumps[j * n + k]; return [x + Math.cos(a) * Math.cos(u) * rx * b, y + Math.sin(u) * ry * (j === rows ? 1 : b), z + Math.sin(a) * Math.cos(u) * rz * b] })), { ring: true, back: true }); return f }
/** A wheel with spokes that stands along the way ahead; its axle lies along z. */
export const wheel = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, spokes = 8, wide = .035) => {
  const n = f.far > 1 ? 7 : f.far ? 10 : 14, thick = r * .14, spot = (rr: number, k: number, d: number): Vec => [x + Math.cos(k / n * TAU) * rr, y + Math.sin(k / n * TAU) * rr, z + d], out: Vec[][] = []
  for (let k = 0; k < n; k++) { out.push([spot(r, k, wide), spot(r, k, -wide), spot(r, k + 1, -wide), spot(r, k + 1, wide)], [spot(r - thick, k, wide), spot(r, k, wide), spot(r, k + 1, wide), spot(r - thick, k + 1, wide)], [spot(r - thick, k, -wide), spot(r - thick, k + 1, -wide), spot(r, k + 1, -wide), spot(r, k, -wide)]); if (!f.far) out.push([spot(r - thick, k, -wide), spot(r - thick, k, wide), spot(r - thick, k + 1, wide), spot(r - thick, k + 1, -wide)]) }
  faces(f, look, out); f.middle(() => { for (let k = 0; k < spokes; k++) { const a = k / spokes * TAU, c = Math.cos(a), s = Math.sin(a), q = r * .055, p = (t: number, o: number, d: number): Vec => [x + c * t - s * o, y + s * t + c * o, z + d]; faces(f, look, [[p(0, -q, wide * .5), p(r * .9, -q, wide * .5), p(r * .9, q, wide * .5), p(0, q, wide * .5)], [p(0, q, -wide * .5), p(r * .9, q, -wide * .5), p(r * .9, -q, -wide * .5), p(0, -q, -wide * .5)]]) } stick(f, look, [x, y, z - wide * 1.5], [x, y, z + wide * 1.5], r * .17, r * .17, 6, 2) }); return f
}
/** A flat ring on a wall, standing out from it a little. */
export const band = (f: Smith, look: Paint, z: number, y: number, r: number, wide: number, deep = .04, many = 12) => { const n = f.far > 1 ? 6 : f.far ? 8 : many, p = (rr: number, k: number, x: number): Vec => [x, y + Math.sin(k / n * TAU) * rr, z - Math.cos(k / n * TAU) * rr], out: Vec[][] = []; for (let k = 0; k < n; k++) { out.push([p(r - wide, k, deep), p(r + wide, k, deep), p(r + wide, k + 1, deep), p(r - wide, k + 1, deep)]); if (!f.far) out.push([p(r + wide, k, deep), p(r + wide, k, 0), p(r + wide, k + 1, 0), p(r + wide, k + 1, deep)]) } return faces(f, look, out) }
/** A ring that lies flat: a coil of rope, a rim, a tyre. */
export const loop = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, thick: number, many = 9) => { const n = f.far ? 6 : many, p = (rr: number, h: number, k: number): Vec => [x + Math.cos(k / n * TAU) * rr, y + h, z + Math.sin(k / n * TAU) * rr], rows = [[r + thick, 0], [r, thick], [r - thick, 0]].map(([a, h]) => Array.from({ length: n }, (_, k) => p(a, h, k))); return net(f, look, rows, { ring: true, back: true }) }
