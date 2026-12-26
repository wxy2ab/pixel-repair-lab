// Bones and beasts at the wonders of the maps: a dragon that can be put together again, a crocodile in its ford. And the few tools with
// which skins, bones and horns are drawn here as nets of rings.
import { type Model, thing } from '../../scene/cast'
import { figure, GOBLIN } from '../figure'
import { CHEST, free, HEAD, HIPS, type Own, PACK, PROP, put, wave } from '../moves'
import { bone, cloth, gem, gold, lamp, leather, matt, type Paint, plain, type Point2, pole, scale, skin, type Smith, type Vec } from '../stuff'
import * as parts from './peopleParts'
import { sized } from './tack'
import { WAYSIDE_FOLK } from './wayside'
import { WAYSIDE_BEASTS } from './waysideBeasts'

const { PI, sin, cos, hypot, max, min, floor } = Math
/** A rod from its spot to the right, one that goes ahead, and a ring that stands upright and looks to the side. */
export const SIDE: Vec = [0, 0, PI / 2], AHEAD: Vec = [0, -PI / 2, 0]
/** A net of rings drawn by hand and seen from outside: bark, bones, a scaly back. `only` leaves out some of its lines. */
export const wrap = (f: Smith, look: Paint, rows: readonly (readonly Vec[])[], only?: (k: number) => boolean) => {
  const n = rows[0].length, p = rows.flat(), m = p.map((): [number, number, number] => [0, 0, 0]), t: number[] = []
  for (let r = 1; r < rows.length; r++) for (let k = 0; k < n; k++) { const l = (k + 1) % n, a = (r - 1) * n + k, b = (r - 1) * n + l, c = r * n + k, d = r * n + l; for (const q of [[a, b, c], [b, d, c]]) { const [u, v, w] = q.map(i => p[i]), e = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], g = [w[0] - u[0], w[1] - u[1], w[2] - u[2]], o = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; if (hypot(o[0], o[1], o[2]) < 1e-9) continue; t.push(...q); for (const i of q) for (let j = 0; j < 3; j++) m[i][j] += o[j] } }
  // The fattest ring says which side is out.
  let sum = 0; rows.forEach((row, r) => { const c = [0, 1, 2].map(j => row.reduce((s, v) => s + v[j], 0) / n); row.forEach((v, k) => { const o = m[r * n + k]; sum += (v[0] - c[0]) * o[0] + (v[1] - c[1]) * o[1] + (v[2] - c[2]) * o[2] }) }); const s = sum < 0 ? -1 : 1
  // Seen from outside every triangle runs the other way round than its normal is worked out here.
  const own = only ? t.filter((_, i) => { const at = i - i % 3, columns = [t[at] % n, t[at + 1] % n, t[at + 2] % n], low = Math.min(...columns), high = Math.max(...columns); return only(high - low > 1 ? n - 1 : low) }) : t
  return f.mesh(look, p, m.map((o): Vec => { const l = hypot(o[0], o[1], o[2]) * s || 1; return [o[0] / l, o[1] / l, o[2] / l] }), s < 0 ? own.map((_, k) => own[k - k % 3 + 2 - k % 3]) : own)
}
/** A smooth line through a few spots, as `many` + 1 of them. */
export const curve = (knots: readonly Vec[], many: number): Vec[] => Array.from({ length: many + 1 }, (_, i): Vec => {
  const u = i / many * (knots.length - 1), k = Math.min(knots.length - 2, Math.floor(u)), t = u - k, b = knots[k], c = knots[k + 1], a = knots[k - 1] ?? [2 * b[0] - c[0], 2 * b[1] - c[1], 2 * b[2] - c[2]], d = knots[k + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1], 2 * c[2] - b[2]]
  const at = (n: 0 | 1 | 2) => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); return [at(0), at(1), at(2)]
})
/** A hose along a line: `thick` says how far its skin is from the line there (0 to 1), and all around (0 = up, a quarter = right). */
export const hose = (f: Smith, look: Paint, line: readonly Vec[], round: number, thick: (u: number, a: number) => number, from = 0, to = 1, only?: (k: number) => boolean) => {
  const rows = line.map((p, i): Vec[] => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d: Vec = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], h = hypot(d[0], d[2]) || 1, side: Vec = [-d[2] / h, 0, d[0] / h], up: Vec = [-d[1] * side[2], d[0] * side[2] - d[2] * side[0], d[1] * side[0]]; return Array.from({ length: round }, (_, k): Vec => { const w = k / round * PI * 2, q = thick(from + (to - from) * i / (line.length - 1), w), c = cos(w) * q, s = sin(w) * q; return [p[0] + up[0] * c + side[0] * s, p[1] + up[1] * c + side[1] * s, p[2] + up[2] * c + side[2] * s] }) }); return wrap(f, look, rows, only)
}
/** A rod without ends, for whatever is stuck into something at both of them. */
export const stick = (f: Smith, look: Paint, path: readonly Vec[], thick: readonly number[] | number, round = 5, flat = 1) => {
  const many = [round, max(3, round - 1), 3][f.far]; let side: Vec = [0, 0, 1]
  return wrap(f, look, path.map((p, i): Vec[] => {
    const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d: Vec = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], q = typeof thick === 'number' ? thick : thick[i]
    let t = side[0] * d[0] + side[1] * d[1] + side[2] * d[2]; if (Math.abs(t) > .98) { side = [0, 1, 0]; t = d[1]; if (Math.abs(t) > .98) { side = [1, 0, 0]; t = d[0] } } const s: Vec = [side[0] - d[0] * t, side[1] - d[1] * t, side[2] - d[2] * t], w = hypot(s[0], s[1], s[2]); side = [s[0] / w, s[1] / w, s[2] / w]
    const o: Vec = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]]; return Array.from({ length: many }, (_, k): Vec => { const v = k / many * PI * 2, c = cos(v) * q, e = sin(v) * q * flat; return [p[0] + side[0] * c + o[0] * e, p[1] + side[1] * c + o[1] * e, p[2] + side[2] * c + o[2] * e] })
  }))
}
/** Teeth, claws and thorns: a skin around a point and nothing else. `flat` makes it a blade that is thin to its sides. */
export const thorn = (f: Smith, look: Paint, [x, y, z]: Vec, [u, v, w]: Vec, r: number, round = 5, flat = 1) => {
  const l = hypot(u - x, v - y, w - z) || 1, d: Vec = [(u - x) / l, (v - y) / l, (w - z) / l], h = hypot(d[0], d[2]), side: Vec = h > .05 ? [-d[2] / h, 0, d[0] / h] : [0, 0, 1], up: Vec = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]], many = f.far ? 4 : round, p: Vec[] = [], n: Vec[] = [], t: number[] = []
  const way = (a: number): Vec => { const c = cos(a), e = sin(a); return [up[0] * c + side[0] * e, up[1] * c + side[1] * e, up[2] * c + side[2] * e] }, spot = (a: number): Vec => { const c = cos(a) * r, e = sin(a) * r * flat; return [x + up[0] * c + side[0] * e, y + up[1] * c + side[1] * e, z + up[2] * c + side[2] * e] }
  for (let k = 0; k < many; k++) { const a = k / many * PI * 2, b = (k + 1) / many * PI * 2, at = p.length; p.push(spot(b), spot(a), [u, v, w]); n.push(way(b), way(a), way((a + b) / 2)); t.push(at, at + 1, at + 2) } const [A, B, C] = p, e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], g = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], o = n[2], out = (e[1] * g[2] - e[2] * g[1]) * o[0] + (e[2] * g[0] - e[0] * g[2]) * o[1] + (e[0] * g[1] - e[1] * g[0]) * o[2]
  return f.keep(() => f.mesh(look, p, n, out < 0 ? t.map((_, k) => t[k - k % 3 + 2 - k % 3]) : t))
}
/** What lies between a few pairs of place and size. */
const along = (u: number, ...stops: Point2[]) => { let k = 0; while (k < stops.length - 2 && u > stops[k + 1][0]) k++; const [a, b] = stops[k], [c, d] = stops[k + 1], t = max(0, min(1, (u - a) / (c - a))); return b + (d - b) * t }

// ---- the dragon of bone --------------------------------------------------------------------------------------------------------------------
// Its three finds lie about on their own, but they are drawn in one space, so that they fit once they are put together: it stands on the
// ground with its breast above the spot, looking ahead.
const old = bone(0x857a60, 0xb9ad8e), worn = bone(0x7a715c, 0xa09680), hollow = matt(0x2a2521), cold = lamp(0x6b9c9a)
/** A long bone with a knuckle at either end. */
const limb = (f: Smith, [x, y, z]: Vec, [u, v, w]: Vec, r: number, look = old) => { const at = (t: number): Vec => [x + (u - x) * t, y + (v - y) * t, z + (w - z) * t]; return f.keep(() => stick(f, look, f.far > 1 ? [at(0), at(1)] : f.far ? [at(0), at(.16), at(.84), at(1)] : [at(-.03), at(.09), at(.24), at(.76), at(.91), at(1.03)], f.far > 1 ? r : f.far ? [r * 1.3, r * .85, r * .8, r * 1.2] : [r * .5, r * 1.5, r * .8, r * .72, r * 1.38, r * .5], 6)) }
/** The same path with fewer bends for eyes further away. */
const plainer = <T,>(f: Smith, path: readonly T[]): readonly T[] => f.far && path.length > 3 ? [path[0], path[path.length >> 1], path[path.length - 1]] : path
/** Vertebrae along a line, with a spine on each; `size` by how far along it is. */
const beads = (f: Smith, knots: readonly Vec[], step: number, size: (u: number) => number, spike: (u: number) => number) => {
  const line = curve(knots, 72), far: number[] = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2])); const long = far[72], n = Math.round(long / step), spot = (d: number): Vec => { let i = 1; while (i < 72 && far[i] < d) i++; const t = (d - far[i - 1]) / (far[i] - far[i - 1] || 1), a = line[i - 1], b = line[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
  if (f.far > 1) hose(f, old, Array.from({ length: 9 }, (_, k) => spot(long * k / 8)), 5, u => size(u) * .85); else hose(f, old, Array.from({ length: (f.far ? n : n * 2) + 1 }, (_, k) => spot(long * k / n / (f.far ? 1 : 2))), f.far ? 5 : 7, (u, a) => size(u) * (Math.round(u * n * (f.far ? 1 : 2)) % 2 ? 1.06 + .14 * cos(a * 2) : f.far ? .74 : .6))
  if (f.far < 2) for (let k = 0; k < n; k++) { const u = (k + .5) / n, [x, y, z] = spot(long * u), [a, b] = spot(min(long, long * u + .05)), h = spike(u); if (h < .03) continue; const l = hypot(a - x, b - y) || 1, dx = (a - x) / l, dy = (b - y) / l, s = size(u); thorn(f, k % 2 ? worn : old, [x - dy * s * .6, y + dx * s * .6, z], [x - dy * (s + h) - dx * h * .5, y + dx * (s + h) - dy * h * .5, z], s * .56, 5, .5) }
}
const spine = thing('bonedragon:spine', f => {
  const back: Vec[] = [[-2.15, .12, .34], [-1.86, .2, .2], [-1.52, .55, .04], [-1.14, 1.0, 0], [-.72, 1.3, 0], [-.2, 1.42, 0], [.3, 1.46, 0], [.62, 1.62, 0], [.84, 1.88, 0]]
  beads(f, back, .15, u => along(u, [0, .022], [.3, .058], [.5, .088], [.75, .092], [1, .072]), u => along(u, [0, .02], [.25, .1], [.5, .2], [.72, .24], [.9, .16], [1, .12]))
  // The ribs, and a breastbone in which they meet.
  const level = (x: number) => along(x, [-.72, 1.3], [-.2, 1.42], [.3, 1.46], [.62, 1.62]); f.both(() => { for (let k = 0; k < 7; k++) {
    const x = -.55 + k * .16, y = level(x) - .04, w = [.24, .33, .39, .42, .41, .37, .3][k], low = [.42, .56, .68, .76, .8, .78, .7][k], short = k < 2; f.keep(() => stick(f, k % 3 === 1 ? worn : old, plainer<Vec>(f, [[x, y, .05], [x - .02, y - .05, w * .66], [x + .02, y - low * .42, w], ...short ? [[x + .1, y - low * .86, w * .8] as Vec] : [[x + .08, y - low * .8, w * .8] as Vec, [x + .17, y - low * 1.04, w * .24] as Vec]]), plainer(f, short ? [.03, .034, .026, .004] : [.032, .036, .03, .024, .018]), 5))
  } }); f.keep(() => stick(f, old, [[-.2, .71, 0], [.12, .63, 0], [.42, .65, 0], [.66, .86, 0]], [.004, .052, .056, .006], 6))
  f.both(() => {
    // Hips, haunches, and what it stands on.
    f.keep(() => { f.at([-.86, 1.14, .13], [.25, .5, .35], () => f.plate(old, [0, 0, 0], [[-.24, -.04], [-.18, .12], [.02, .17], [.2, .08], [.16, -.06], [0, -.14]], .05, { edge: .25 })); f.at([.4, 1.24, .27], [-.1, .3, .28], () => f.plate(old, [0, 0, 0], [[-.12, -.22], [-.16, .06], [-.06, .24], [.1, .2], [.12, 0], [.03, -.24]], .045, { edge: .25 })) })
    limb(f, [-.84, 1.05, .22], [-.5, .7, .5], .062); limb(f, [-.5, .7, .5], [-.93, .37, .56], .05); limb(f, [-.93, .37, .56], [-.76, .09, .6], .042, worn); limb(f, [.42, 1.06, .3], [.12, .74, .5], .056); limb(f, [.12, .74, .5], [.44, .38, .55], .046); limb(f, [.44, .38, .55], [.48, .09, .59], .038, worn)
    for (const [x, z] of [[-.76, .6], [.48, .59]]) for (const d of [-.13, 0, .13]) f.keep(() => f.far ? thorn(f, old, [x - .03, .08, z + d * .3], [x + .24, .0, z + d * 1.35], .042) : stick(f, old, [[x - .02, .09, z + d * .3], [x + .13, .1, z + d], [x + .25, .003, z + d * 1.35]], [.034, .03, .003]))
  })
})
const wings = thing('bonedragon:wings', f => {
  const skin = leather(0x4d4744, 0x6b625b); limb(f, [.2, 1.63, -.2], [.2, 1.63, .2], .06)
  f.both(side => {
    const root: Vec = [.2, 1.62, .17], elbow: Vec = [-.2, 1.96, .66], wrist: Vec = [.4, 2.15, 1.2], tips: Vec[] = [[.98, 1.9, 1.86], [.42, 1.76, 2.03], [-.24, 1.64, 1.84], [-.74, 1.52, 1.38]]
    limb(f, root, elbow, .058); limb(f, elbow, wrist, .05); f.keep(() => stick(f, old, [[.38, 2.13, 1.2], [.52, 2.21, 1.2], [.62, 2.14, 1.22]], [.034, .026, .003]))
    // Four fingers, bowed, each of two bones.
    const mid = (t: Vec, u: number): Vec => [wrist[0] + (t[0] - wrist[0]) * u, wrist[1] + (t[1] - wrist[1]) * u + .13 * sin(u * PI), wrist[2] + (t[2] - wrist[2]) * u]
    tips.forEach((t, k) => f.keep(() => stick(f, k % 2 ? worn : old, f.far ? [wrist, mid(t, .5), t] : [wrist, mid(t, .22), mid(t, .46), mid(t, .52), mid(t, .58), mid(t, .8), t], f.far ? [.032, .024, .006] : [.034, .025, .024, .034, .022, .016, .003])))
    // What is left of the skin between them: it hangs in rags, and every rag ends somewhere else.
    const last: Vec = [-.9, 1.47, .5], rows = 3 - f.far, columns = f.far > 1 ? 2 : 4, edges = [...tips, last]; f.keep(() => { for (let k = 0; k < 4; k++) {
      const a = edges[k], b = edges[k + 1], whole = [.62, .86, .74, .9][(k + side * 2) % 4]; f.sheet(skin, Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: columns + 1 }, (_, c): Vec => { const v = c / columns, torn = c === 0 || c === columns ? whole + .06 : whole * (f.far > 1 ? .8 : [.62, .9, .55][(c + k + side) % 3]), u = .06 + (torn - .06) * r / rows, p = mid(a, u), q = k === 3 ? [wrist[0] + (elbow[0] - wrist[0]) * min(1, u * 1.6) + (b[0] - elbow[0]) * max(0, u * 1.6 - 1) * 1.2, wrist[1] + (elbow[1] - wrist[1]) * min(1, u * 1.6) + (b[1] - elbow[1]) * max(0, u * 1.6 - 1) * 1.2, wrist[2] + (elbow[2] - wrist[2]) * min(1, u * 1.6) + (b[2] - elbow[2]) * max(0, u * 1.6 - 1) * 1.2] as Vec : mid(b, u); return [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v - .07 * sin(v * PI) * u, p[2] + (q[2] - p[2]) * v] })), .01)
    } })
  })
})
const skull = thing('bonedragon:skull', f => {
  beads(f, [[.7, 1.71, 0], [.84, 1.88, 0], [.96, 2.02, 0], [1.08, 2.08, 0]], .14, () => .078, u => .12 - u * .05)
  f.at([1.14, 2.08, 0], [0, -.16, 0], () => {
    f.loft(old, [0, 0, 0], [[-.14, .01, .11, .14], [-.02, .06, .155, .19], [.14, .06, .14, .185], [.28, .01, .1, .135], [.5, -.02, .08, .11], [.74, -.035, .07, .1], [.88, -.05, .045, .075]], { round: 12 }); f.fine(() => { f.bent(worn, [[.24, .12, 0], [.5, .068, 0], [.8, .03, 0]], [.02, .024, .01], { round: 5 }) })
    f.both(() => {
      f.ball(hollow, [.17, .085, .15], [.075, .058, .05], { round: 9 }); f.keep(() => f.ball(cold, [.18, .085, .19], [.026, .024, .014], { round: 7 })); f.fine(() => f.ball(hollow, [.8, .0, .062], [.045, .022, .02], { round: 6 }))
      f.middle(() => { stick(f, old, [[-.1, .15, .1], [.1, .19, .2], [.27, .13, .19], [.4, .04, .1]], [.004, .042, .036, .004], 6); stick(f, old, [[.36, -.03, .1], [.14, -.05, .205], [-.05, -.11, .19]], [.012, .034, .038], 6) })
      // Horns swept back, with rings on them, and smaller ones at the cheeks.
      const line = curve([[-.05, .15, .12], [-.26, .31, .22], [-.47, .3, .38], [-.58, .14, .5], [-.56, .0, .545]], [16, 6, 4][f.far]); hose(f, worn, line, f.far ? 5 : 8, (u, a) => .068 * (1 - u) ** .8 * (f.far ? 1 : 1 + .16 * (Math.round(u * 16) % 2) * (.6 + .4 * cos(a))) + .003); f.keep(() => stick(f, old, plainer<Vec>(f, [[-.06, -.05, .16], [-.24, -.09, .28], [-.36, -.03, .34]]), [.036, .026, .003]))
      // Teeth above, teeth below, no two of a length.
      f.middle(() => { for (let k = 0; k < 8; k += f.far + 1) { const x = .32 + k * .073, z = along(x, [.3, .125], [.55, .1], [.88, .06]), h = k === 6 ? .13 : .06 + (k * 7 % 4) * .016; thorn(f, bone(0xb9ae94), [x, -.075, z], [x + .012, -.085 - h, z * 1.02], .021 + f.far * .006) } })
      f.keep(() => stick(f, old, [[-.07, -.1, .185], [.02, -.27, .175], [.3, -.36, .135], [.62, -.385, .085], [.82, -.36, -.01]], [.03, .055, .046, .04, .034], 6)); f.middle(() => { for (let k = 0; k < 7; k += f.far + 1) { const x = .26 + k * .078, z = along(x, [.2, .15], [.62, .085], [.8, .03]), h = k === 5 ? .11 : .05 + (k * 5 % 4) * .014, y = along(x, [.3, -.33], [.62, -.355], [.8, -.33]); thorn(f, bone(0xb9ae94), [x, y, z], [x + .01, y + h, z], .02 + f.far * .006) } })
    }); f.middle(() => { for (const [x, h] of [[-.12, .13], [-.0, .11], [.12, .08]]) thorn(f, worn, [x, .15 + x * .2, 0], [x - .07, .19 + h + x * .2, 0], .042) })
  })
})

// ---- the crocodile -------------------------------------------------------------------------------------------------------------------------
const hide = scale(0x64563f, 0x8b7a59), under = plain(0xa39573), ridge = bone(0x5a4c39), claw = bone(0x9a8f78), gums = plain(0x775447)
const crocodile = thing('crocodile', f => {
  f.mark('jaw', [.62, .37, 0]); const many = [24, 13, 8][f.far], round = [12, 8, 6][f.far], knots: Vec[] = [[-1.6, .08, .52], [-1.34, .12, .42], [-1.0, .19, .15], [-.55, .265, 0], [-.05, .29, 0], [.36, .3, 0], [.66, .3, 0]], line = curve(knots, many)
  const wide = (u: number) => along(u, [0, .02], [.2, .07], [.4, .155], [.52, .28], [.68, .345], [.86, .27], [1, .21]), tall = (u: number) => along(u, [0, .04], [.2, .11], [.4, .17], [.55, .205], [.7, .23], [.88, .185], [1, .15]), thick = (u: number, a: number) => { const c = cos(a), s = sin(a); return 1 / hypot(c / (tall(u) * (c < 0 ? .92 : 1)), s / wide(u)) }, down = (k: number) => cos((k + .5) / round * PI * 2) < -.5
  hose(f, hide, line, round, thick, 0, 1, k => !down(k)); hose(f, under, line, round, thick, 0, 1, down)
  // Two rows of horn down its back, one along its tail.
  f.middle(() => { const n = f.far ? 8 : 16; for (let k = 0; k < n; k++) { const u = .1 + .84 * k / (n - 1), i = min(many - 1, floor(u * many)), [x, y, z] = line[i], [v, w, q] = line[i + 1], t = u * many - i, at: Vec = [x + (v - x) * t, y + (w - y) * t + tall(u) * .93, z + (q - z) * t], h = u < .45 ? .13 : .1, apart = u < .42 ? 0 : min(.115, (u - .42) * .9); for (const s of apart ? [-1, 1] : [0]) thorn(f, ridge, [at[0] + .035, at[1] - .02, at[2] + s * apart], [at[0] - .05, at[1] + h, at[2] + s * apart], .078, 5, .55) } })
  f.fine(() => { for (let k = 0; k < 6; k++) f.both(() => thorn(f, ridge, [-.42 + k * .15, .385, .24], [-.48 + k * .15, .465, .265], .05, 5, .6)) })
  f.both(() => {
    f.keep(() => { f.bent(hide, [[.3, .27, .18], [.27, .34, .43], [.43, .19, .58], [.47, .04, .63]], [.12, .1, .068, .056], { round: 7 }); f.bent(hide, [[-.42, .26, .16], [-.28, .36, .47], [-.57, .22, .66], [-.51, .04, .73]], [.15, .125, .076, .056], { round: 7 }) })
    for (const [x, z] of [[.52, .645], [-.44, .74]]) { f.ball(hide, [x, .025, z], [.115, .042, .088], { round: 7 }); f.middle(() => { for (const d of [-.055, 0, .055]) thorn(f, claw, [x + .06, .03, z + d], [x + .15, .005, z + d * 1.5], .021) }) }
  })
  // The lower jaw lies still; the upper one is a piece of its own.
  f.at([0, .06, 0], () => { f.loft(hide, [0, 0, 0], [[.55, .15, .085, .2], [.72, .135, .065, .182], [1.0, .125, .05, .132], [1.28, .125, .046, .11], [1.42, .125, .036, .095]], { round: 10 }); f.middle(() => f.loft(gums, [0, 0, 0], [[.6, .195, .014, .15], [1.0, .168, .01, .098], [1.4, .16, .008, .068]], { round: 8 }))
  f.both(() => f.middle(() => { for (let k = 0; k < 8; k++) { const x = .76 + k * .092, z = along(x, [.72, .15], [1.0, .108], [1.42, .078]); thorn(f, claw, [x, .15, z], [x, .225 + (k % 3) * .012, z * 1.05], .021) } })) })
})
const jaw = thing('crocodile:jaw', f => {
  f.loft(hide, [0, 0, 0], [[-.14, -.03, .115, .2], [0, .01, .12, .21], [.13, -.015, .095, .18], [.36, -.055, .062, .134], [.62, -.068, .054, .116], [.76, -.063, .062, .126], [.84, -.074, .042, .095]], { round: 10 }); f.middle(() => f.loft(gums, [0, 0, 0], [[.0, -.095, .012, .15], [.4, -.11, .008, .1], [.8, -.115, .006, .07]], { round: 8 }))
  f.both(() => {
    // Two eyes on top, all that is ever seen of it.
    f.keep(() => { f.ball(hide, [.04, .115, .118], [.088, .068, .06], { round: 9 }); f.ball(gem(0xc0953c), [.066, .136, .156], [.043, .042, .03], { round: 8 }) }); f.fine(() => { f.block(hollow, [.072, .138, .184], [.012, .06, .008], { edge: 0 }); f.bent(ridge, [[-.03, .165, .105], [.05, .195, .132], [.12, .145, .142]], [.014, .024, .008], { round: 5 }) })
    f.middle(() => { f.ball(hide, [.765, -.002, .05], [.052, .036, .036], { round: 7 }); f.ball(hollow, [.795, .022, .055], [.016, .012, .014], { round: 5 }) })
    f.middle(() => { for (let k = 0; k < 8; k++) { const x = .18 + k * .086, z = along(x, [.13, .172], [.36, .13], [.62, .112], [.76, .118], [.84, .09]); thorn(f, claw, [x, -.095, z], [x + .004, -.18 - (k % 3 === 1 ? .035 : 0), z * 1.03], .023) } })
    f.fine(() => { for (let k = 0; k < 3; k++) thorn(f, ridge, [-.05 - k * .045, .06 - k * .012, .05 + k * .035], [-.1 - k * .045, .11 - k * .012, .055 + k * .035], .036, 5, .6) })
  }); f.fine(() => f.bent(ridge, [[.12, .075, 0], [.4, .008, 0], [.66, -.012, 0]], [.024, .02, .008], { round: 5 }))
}, { coarse: 1 })

// ---- those who can be bought ---------------------------------------------------------------------------------------------------------------
/** A coin goes up and comes down again, and he does not take his eyes off it. It leaves the hand at .16 and is back at .6. */
const toss: Own = { frames: 44, seconds: 2.4, way: (s, t) => {
  const u = max(0, min(1, (t - .16) / .44)), high = u * (1 - u) * 4, dip = t < .16 ? -.16 * sin(t / .16 * PI) : t < .6 ? .12 * sin(min(1, (t - .16) / .12) * PI) : -.14 * sin(min(1, (t - .6) / .16) * PI), weigh = t > .76 ? wave((t - .76) / .24) * .05 : 0
  put(s.prop, [.56, -.16 + dip + weigh + high * 1.05, .62, 0, u * PI * 6, 0]); s.rh = free([.54, -.24 + dip + weigh, .62]); s.rp = [-.4, -1, .5]; s.lh = free([.12, -.6, -1.25]); s.lp = [-1, 0, -.6]; s.head[1] = -.08 + high * .5; s.head[0] = .16; s.chest[1] = -.02 + high * .1; s.hips[1] += dip * .16; s.jaw = .12 + high * .3
} }
/** Over here! And bring your purse. */
const beckon: Own = { frames: 36, seconds: 1.9, way: (s, t) => { const swing = wave(t * 2); s.rh = free([.24, .92, .95 + swing * .42]); s.rp = [-.3, 0, 1]; s.lh = free([.62, -.34 + wave(t * 4) * .03, -.4]); s.lp = [-.3, -1, -.4]; s.prop[1] = -60; s.hips[1] += Math.abs(swing) * .03; s.hips[2] += swing * .04; s.chest[2] = swing * .1; s.chest[1] = .06; s.head[2] = -swing * .12; s.head[1] = .06; s.jaw = .35 + .3 * wave(t * 4) } }
/** Two of the band: cooks by trade, with a purse that is never full. */
const goblin = figure('goblin:cook', { ...GOBLIN, carry: 'fists', gait: 'scuttle', shoulder: [0, .21, .15], hunch: .22 }, t => {
  const { f } = t, sallow = skin(0x868a56), shirt = cloth(0x6d5a4a), linen = cloth(0xa99c80), belt = leather(0x4c3626), r = parts.hipsOf(t), AT: Vec = [r * .42, .03, 0]
  parts.limbs(t, { arm: shirt, fore: sallow, hand: sallow, leg: cloth(0x574c44), shin: sallow, bare: true, toes: true }); parts.neck(t, sallow); parts.gob(t, sallow); t.tunic(shirt, { long: .12, flare: 1.3 })
  // A belly, an apron over it that has seen every meal of the camp, and a cook's cap of sorts.
  t.on(CHEST, () => { f.ball(shirt, AT, [r * .98, .12, r * 1.15], { round: 9 }); f.middle(() => f.cap(linen, AT, [.135, r * 1.03, r * 1.08], .6, { round: 10, turn: AHEAD })) })
  t.on(HIPS, () => { f.keep(() => f.drape(linen, [r * 1.36, .05, 0], r * 1.9, .27, { folds: 2, deep: .012, taper: 1.1 })); parts.band(f, belt, [0, .035, 0], r * 1.06, .045, { wide: 1.28 }); f.fine(() => { for (const [y, z] of [[-.08, .03], [-.15, -.05], [-.04, -.06]]) f.ball(plain(0x7a5a3c), [r * 1.36 + .012, y, z], [.004, .024, .02], { round: 6 }) }) })
  t.on(HEAD, () => { f.turned(linen, [-.02, .235, 0], [[.128, -.02], [.134, .03], [.175, .07], [.165, .125], [.09, .155], [0, .15]], { round: 11, turn: [.4, .1, .1] }); f.keep(() => f.hoop(cloth(0x7c4436), [-.018, .24, 0], .134, .018, { round: 11, turn: [.4, .1, .1], tall: 1.3 })) })
  // What he is paid with, on his hip; what he works with, on his back.
  t.on(HIPS, () => f.keep(() => { parts.sack(f, leather(0x86623c), [.06, -.1, r * 1.42], .075); f.fine(() => f.around(4, .026, ([x, , z], yaw) => f.rod(gold, [.06 + x, -.016, r * 1.42 + z], .02, .02, .008, { round: 7, turn: [yaw, .5, 0] }))) }))
  t.on(PACK, () => f.middle(() => f.at([-.06, -.08, 0], [0, 0, .62], () => { f.rod(pole(0x8a6a44), [0, -.2, 0], .013, .013, .5, { round: 5 }); f.turned(leather(0x5a4a3c), [0, .3, 0], [[0, -.03], [.045, -.02], [.06, .025], [.05, .025], [0, -.005]], { round: 8, turn: [0, -1.2, 0] }) })))
  t.on(PROP, () => f.keep(() => f.turned(gold, [0, 0, 0], [[0, -.009], [.05, -.009], [.056, 0], [.05, .009], [0, .009]], { round: 10 })))
  f.sorts([0, 2, 4], () => t.scarf(cloth(0x8c4a38))); f.sorts([1, 3], () => t.scarf(cloth(0x5d6c74)))
}, 1.02, { channel: toss, work: beckon })
/** They hold on to a slope better than they stand: smaller than those by the wayside, as they come in a crowd here. */
const penguin: Model = { ...sized(WAYSIDE_BEASTS.penguin, .8), name: 'penguin of the slide' }
/** Seen from above they would drown between the legs of an army, so these are the big ones of the tribe. */
const monkey: Model = { ...sized(WAYSIDE_FOLK.monkey, 1.2), name: 'monkey of the troop' }
const cook: Model = { ...sized(goblin, .88), name: 'goblin for hire' }
/** All of it at once; the wonder itself only ever asks for the three finds. */
const bonedragon = thing('bonedragon', f => { for (const find of [spine, wings, skull]) find.build(f) })
export const WONDER_BEASTS: Record<string, Model> = { monkey, goblin: cook, penguin, bonedragon, 'bonedragon:spine': spine, 'bonedragon:wings': wings, 'bonedragon:skull': skull, crocodile, 'crocodile:jaw': jaw }
