// The great tree once it has outgrown every roof: a trunk with roots that people walk under, limbs that carry whole clouds
// of leaves, stairs that wind up into them, huts between the clouds and a door at the foot. It is worked out from the ground
// it stands on, so that no root ever lies across a road; it arches over it instead.
import * as THREE from 'three'
import { dice, noise } from '../maths'
import { TREE } from '../world'
import { letGo } from './far'
import { trunkGeometry } from './flora'
import type { Kit } from './kit'
import { plotsOn, roadGap, slotsOn, type Relief } from './maps'
import { D, merged, spot, type Head, type Piece } from './pieces'

export type Cloud = readonly [x: number, y: number, z: number, rx: number, ry: number]
type Line = [number, number, number, number][]
type RGB = readonly [number, number, number]
/** Size of the whole tree, how much larger its old boughs hang, and how many clouds of leaves lie in each ring. */
const SIZES = [{ s: .4, k: 1, rings: [0, 0, 0] }, { s: .56, k: 1.24, rings: [6, 4, 3] }, { s: .78, k: 1.5, rings: [8, 6, 3] }, { s: 1, k: 1.78, rings: [10, 7, 5] }] as const
/** The three rings of clouds of the largest tree, from below: distance, height, half the width and half the height of a cloud. */
const RINGS = [[11, 16.6, 4.2, 2.1], [8.1, 21.4, 4.3, 2.5], [4.6, 25.9, 4, 2.5]] as const
const TOP: Cloud = [.1, 29.2, -.7, 3.9, 2.5]
/** Radius of the trunk by height, before the roots spread. */
const GIRTH: readonly (readonly [number, number])[] = [[-1.4, 3.25], [0, 2.85], [.9, 2.5], [2, 2.24], [3.6, 2.02], [5.6, 1.88], [8, 1.74], [10.8, 1.58], [13.6, 1.3], [17, 1.02], [21, .7], [25, .42], [28.4, .16]]
export const BARK: RGB = [.172, .096, .046], RED: RGB = [.6, .045, .03]
const lift = (form: number) => SIZES[form].s
/** How tall the tree is, from its foot to the last leaf. */
export const heightOf = (form: number) => form ? (TOP[1] + TOP[4]) * lift(form) : 11.6
export const boughScale = (form: number) => SIZES[form].k
/** Where the moon hangs once the tree has left its bough far below. */
export const moonAt = (form: number) => ({ y: heightOf(form) + .4 * lift(form), z: TOP[2] * lift(form), size: form ? .95 + .8 * lift(form) : 1 })
const girth = (s: number, y: number) => { const h = y / s; for (let i = 1; i < GIRTH.length; i++) if (h <= GIRTH[i][0]) { const [a, r] = GIRTH[i - 1], [b, q] = GIRTH[i], t = Math.max(0, (h - a) / (b - a)); return (r + (q - r) * t) * s } return .1 }
/** The trunk leans one way and back again on its way up. */
const axis = (s: number, y: number): [number, number] => { const h = y / s; return [Math.sin(h * .2) * .5 * s, (Math.sin(h * .16 + 2.2) * .4 - .32 - h * .012) * s] }

export function clouds(form: number): Cloud[] {
  const { s, rings } = SIZES[form], roll = dice(4041), out: Cloud[] = []
  for (const [i, n] of rings.entries()) for (let j = 0; j < n; j++) {
    const [far, y, rx, ry] = RINGS[i], a = (j + i * .5 + (roll() - .5) * .34) / n * Math.PI * 2, r = far * (.9 + .2 * roll()), front = Math.max(0, Math.cos(a))
    const w = rx * (.86 + .28 * roll()), x = Math.sin(a) * r, high = y + (roll() - .5) * 2.2 + front * .7, thick = ry * (.86 + .28 * roll()), z = Math.cos(a) * r * .84 - .9
    // The Tower of Years stands close by on the right.
    out.push([Math.min(x, 14.2 - w) * s, high * s, z * s, w * s, thick * s])
  }
  out.push([TOP[0] * s, TOP[1] * s, TOP[2] * s, TOP[3] * s, TOP[4] * s], [0, 19 * s, -.6 * s, 6.2 * s, 3.3 * s], [0, 23.9 * s, -.5 * s, 4.5 * s, 3.1 * s]); return out
}

/** A seat high up in front, for whoever comes flying: a bough of the young tree, later the top of one of its lower clouds. */
export function roostOf(form: number): readonly [x: number, y: number, z: number] {
  if (!form) return [3.9, 7.6, .5]
  const [x, y, z, rx, ry] = clouds(form).slice(0, SIZES[form].rings[0]).reduce((a, b) => b[2] + b[0] * .5 > a[2] + a[0] * .5 ? b : a); return [x, y + ry * .84, z + rx * .3]
}

/** A round trunk with ribs that run out into the roots. */
function bole(s: number, ways: readonly number[]): THREE.BufferGeometry {
  const sides = 34, xyz: number[] = [], color: number[] = [], kind: number[] = [], index: number[] = [], hs = GIRTH.map(g => g[0] * s)
  for (const [i, y] of hs.entries()) {
    const [ax, az] = axis(s, y), r = girth(s, y), h = Math.max(0, y / s)
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * Math.PI * 2; let rib = 0; for (const w of ways) { const d = Math.atan2(Math.sin(a - w), Math.cos(a - w)); rib += Math.exp(-(d * d) / .05) }
      const wave = Math.cos(a * 7 + h * .23) * .055 + (noise(a * 2.1 + 8, h * .4) - .5) * .12, out = r * (1 + wave * Math.min(1, h / 3 + .4)) + Math.min(1.25, rib) * 1.15 * s * Math.exp(-h / 1.7)
      xyz.push(ax + Math.sin(a) * out, y, az + Math.cos(a) * out); const moss = Math.max(0, Math.min(.55, Math.exp(-h / 2.4) * .7 * rib + (noise(a * 3, h * .9) - .62) * 1.4)), light = .86 + .3 * (wave / .12 + .5)
      color.push((BARK[0] + (.07 - BARK[0]) * moss) * light, (BARK[1] + (.13 - BARK[1]) * moss) * light, (BARK[2] + (.025 - BARK[2]) * moss) * light); kind.push(8, 0, Math.min(1, (.62 + .3 * rib + wave * 2) * (h > 12 ? .74 : 1)))
      if (i && k) { const q = i * (sides + 1) + k; index.push(q - sides - 2, q - sides - 1, q - 1, q - 1, q - sides - 1, q) }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', xyz], ['color', color], ['kind', kind]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3)); g.setIndex(index); g.computeVertexNormals()
  // The seam at the back is closed again.
  const n = g.attributes.normal; for (let i = 0; i < hs.length; i++) { const a = i * (sides + 1), b = a + sides, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) n.setXYZ(q, x / l, y / l, z / l) }
  return g
}
/** Where a root may lie: from the trunk outwards until something is in the way, and, for the largest tree, down again on the far side of a road. */
function rootWay(relief: Relief, a: number, s: number, want: number, arch: boolean): { reach: number; over?: [number, number] } | null {
  const free = (r: number) => { const x = TREE.x + Math.sin(a) * r, z = TREE.z + Math.cos(a) * r; return roadGap(x, z) > .4 && plotsOn('glen').every(p => Math.hypot(p.x - x, p.z - z) > Math.max(p.w, p.d) * .56 + .4) && slotsOn('glen').every(q => Math.hypot(q.x - x, q.z - z) > (q.big ? 1.9 : 1.1)) && Math.abs(relief.at(x, z) - relief.at(TREE.x, TREE.z)) < 3.4 }
  const from = 2.9 * s + .5; let r = from; while (r < want && free(r)) r += .2; if (r >= want) return { reach: want }
  if (arch) { let q = r; while (q < r + 3.6 && !free(q + .4)) q += .2; if (q < r + 3.6 && q > r + .4 && q < 9.8) { let e = q + .4; while (e < q + 1.7 && free(e)) e += .2; return { reach: e, over: [r, q] } } }
  return r > from + .5 ? { reach: r - .1 } : null
}
/** Everything about a grown tree that is made of wood, with its huts, its stairs and what hangs from it. */
export function giant(form: number, kit: Kit, relief: Relief, direct: boolean): { wood: THREE.BufferGeometry; clouds: Cloud[]; heads: Head[]; ivy: [number, number, number, number, number, number][] } {
  const { s } = SIZES[form], roll = dice(990), list: Piece[] = [], heads: Head[] = [], all = clouds(form), base = relief.at(TREE.x, TREE.z), floor = (x: number, z: number) => relief.at(TREE.x + x, TREE.z + z) - base, trash: THREE.BufferGeometry[] = [], own = (g: THREE.BufferGeometry) => { trash.push(g); list.push({ g, m: new THREE.Matrix4() }); return g }, ivy: [number, number, number, number, number, number][] = []
  // Roots.
  const lines: Line[] = [], ways: number[] = [], DOOR = 13 * D
  for (let i = 0; i < 12; i++) {
    const a = (i + (roll() - .5) * .5) / 12 * Math.PI * 2 + .3, long = (5.4 + 3.4 * roll()) * s, way = Math.abs(Math.atan2(Math.sin(a - DOOR), Math.cos(a - DOOR))) < .42 ? null : rootWay(relief, a, s, long, form > 2); if (!way) continue; ways.push(a)
    const at = (r: number, y: number, thick: number, side = 0): [number, number, number, number] => [Math.sin(a + side) * r, y, Math.cos(a + side) * r, thick], g = (r: number, side = 0) => floor(Math.sin(a + side) * r, Math.cos(a + side) * r), bend = (roll() - .5) * .3
    if (way.over) { const [p, q] = way.over, mid = (p + q) / 2; lines.push([at(1.3 * s, 4.9 * s, .62 * s), at(p * .72, Math.max(4.4 * s, g(p) + 3.4), .56 * s), at(mid, Math.max(g(p), g(q)) + 3.1, .47 * s), at(q + .3, g(q) + 1.5, .4 * s), at(q + .75, g(q + .7) - .1, .34 * s), at(way.reach + .7, g(way.reach) - .5, .16 * s)]) }
    else { const e = way.reach; lines.push([at(1.5 * s, 2.7 * s, .66 * s), at(2.7 * s, Math.max(g(2.7 * s) + .62 * s, 1.05 * s), .6 * s), at(e * .62, g(e * .62, bend * .5) + .3 * s, .46 * s, bend * .5), at(e * .84, g(e * .84, bend) + .1 * s, .3 * s, bend), at(e, g(e, bend * 1.4) - .22, .13 * s, bend * 1.4)]); if (roll() < .6) { const f = e * .62, t = bend + (roll() < .5 ? -.42 : .42); if (roadGap(TREE.x + Math.sin(a + t) * e * .9, TREE.z + Math.cos(a + t) * e * .9) > .4) lines.push([at(f, g(f, bend * .5) + .22 * s, .32 * s, bend * .5), at(e * .78, g(e * .78, t * .7) + .06, .22 * s, t * .7), at(e * .95, g(e * .95, t) - .2, .1 * s, t)]) } }
  }
  own(bole(s, ways))
  // Limbs reach out to every cloud and divide just below it.
  for (const c of all.slice(0, -2)) {
    const far = Math.hypot(c[0], c[2]); if (far < .8 * s) continue; const end = c[1] - c[4] * .25, y0 = Math.max(6.6 * s, Math.min(end - 1.6 * s, end - 2 * s - far * .5)), [ax, az] = axis(s, y0), thick = (.34 + .036 * c[1] / s * (1 - c[1] / s / 40)) * s * (c[1] / s > 24 ? .55 : c[1] / s > 19 ? .8 : 1), way = (t: number, up: number, side = 0): [number, number, number] => [ax + (c[0] - ax) * t - c[2] / far * side, y0 + (end - y0) * up, az + (c[2] - az) * t + c[0] / far * side]
    lines.push([[...way(0, 0), thick * 1.25], [...way(.3, .17, .35 * s), thick], [...way(.62, .52, -.2 * s), thick * .74], [...way(1, 1), thick * .4]])
    for (const side of [-1, 1]) lines.push([[...way(.6, .5, -.2 * s), thick * .5], [...way(.82, .74, side * c[3] * .36), thick * .34], [...way(1.02, 1.02, side * c[3] * .66), thick * .16]])
  }
  own(trunkGeometry(lines, BARK, direct ? 6 : 9))
  // A door between the roots, right where the path from the stairs ends.
  const big = Math.max(.72, Math.min(1.12, s * 1.12)), y1 = floor(Math.sin(DOOR) * 3 * s, Math.cos(DOOR) * 3 * s)
  if (kit.has('tree-door')) { const r = girth(s, .8 * s) + .32 * s, [ax, az] = axis(s, s), x = ax + Math.sin(DOOR) * r, z = az + Math.cos(DOOR) * r; list.push({ g: kit.build([{ m: 'tree-door' }], { split: direct ? 2 : 1.1, key: 'tree-door' }), m: spot(x, Math.min(y1, 0) - .12, z, DOOR / D, big) }); for (const side of [-1, 1]) heads.push({ x: x + Math.cos(DOOR) * side * 1.12 * big + Math.sin(DOOR) * 1.16 * big, y: Math.min(y1, 0) + 2.1 * big, z: z - Math.sin(DOOR) * side * 1.12 * big + Math.cos(DOOR) * 1.16 * big, soft: .9 }) }
  // Stairs wind up from the door to a first hut and on into the leaves.
  const huts: [number, number, number, number, number][] = [], roofs: RGB[] = [[.74, .36, .3], [.32, .5, .56], [.8, .56, .28], [.5, .42, .62], [.42, .56, .4], [.78, .46, .5]], first = 4.3 * s + 1.2, turnAt = (y: number) => DOOR + .62 + (y - 1) / (first - 1) * 1.05 * Math.PI * (form > 1 ? 1.6 : 1.1)
  const rope: Line = [], steps = kit.has('tree-step') ? kit.build([{ m: 'tree-step' }], { key: 'tree-step', ground: false }) : null, high = Math.min(first, 7), rise = .3
  for (let y = y1 + .3; steps && y < 12.6 * s; y += rise) { const a = turnAt(y), r = girth(s, y) + (y < 2.4 * s ? .75 * s * Math.exp(-y / 1.7 / s) + .1 : 0), [ax, az] = axis(s, y); list.push({ g: steps, m: spot(ax + Math.sin(a) * r, y, az + Math.cos(a) * r, a / D, [1, 1, .92]) }); rope.push([ax + Math.sin(a) * (r + 1.0), y + .72, az + Math.cos(a) * (r + 1.0), .025]) }
  if (rope.length > 2) own(trunkGeometry([rope], [.3, .2, .1], 4)); void high
  const hut = (a: number, r: number, y: number, size: number) => { const [ax, az] = axis(s, y); huts.push([ax + Math.sin(a) * r, y, az + Math.cos(a) * r * .92, a, size]) }
  hut(-44 * D, girth(s, first) + .85 * Math.min(1, s * 1.15), first, Math.min(1, s * 1.15))
  const nests: readonly (readonly [number, number, number])[] = form > 2 ? [[-56, 9.4, 18.7], [6, 9.3, 19.3], [54, 9.3, 18.5], [-24, 5.9, 23.9], [31, 5.8, 24.3]] : form > 1 ? [[-46, 9.2, 18.7], [38, 9.2, 18.9], [-6, 5.8, 24.1]] : [[-34, 8.6, 18.6], [36, 8.8, 19]]
  for (const [a, r, y] of nests) hut(a * D, r * s, y * s, Math.max(.72, s * 1.2))
  if (kit.has('tree-deck')) for (const [i, [x, y, z, a, size]] of huts.entries()) { const g = kit.painted(kit.build([{ m: 'tree-deck' }], { split: direct ? 2 : 1.1, ground: false, key: 'tree-deck' }), { roof: roofs[i % roofs.length] }, 'tree-deck' + i % roofs.length); list.push({ g, m: spot(x, y, z, a / D, size) }); heads.push({ x: x + (Math.cos(a) * 1.02 + Math.sin(a) * 1.24) * size, y: y + 1.24 * size, z: z + (-Math.sin(a) * 1.02 + Math.cos(a) * 1.24) * size, soft: 1.05, high: true }) }
  // Lanterns hang from the lowest clouds.
  const strings: Line[] = [], bulbs = [[1, .62, .36], [1, .84, .5], [.98, .5, .42], [1, .72, .4]] as const, low = all.slice(0, SIZES[form].rings[0])
  for (const c of low) for (let i = 0, n = c[2] > -2 * s ? 3 : 1; i < n; i++) { const x = c[0] + (roll() - .5) * c[3] * 1.3, z = c[2] + (roll() * .7 - .1) * c[3] * .8, y = c[1] - c[4] * .7, long = (.9 + roll() * 2.7) * s, size = 1.25 + s * .8; strings.push([[x, y, z, .018], [x, y - long, z, .018]]); list.push({ g: kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), { ffc266: bulbs[(i + low.indexOf(c)) % 4] }, 'lampion-t' + (i + low.indexOf(c)) % 4), m: spot(x, y - long - .34 * size, z, roll() * 360, size) }); heads.push({ x, y: y - long - .18 * size, z, soft: .95, high: true }) }
  own(trunkGeometry(strings, [.3, .2, .1], 4))
  // A red sash for good luck, with ribbons that people have tied to it.
  if (form > 1) {
    const y = 3.35 * s + .5, bands: Line[] = [], cloth: Line[] = []; for (let b = 0; b < 3; b++) { const line: Line = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, h = y + b * .2 + Math.sin(a * 3 + b) * .05, [ax, az] = axis(s, h), r = girth(s, h) * 1.09 + .12; line.push([ax + Math.sin(a) * r, h, az + Math.cos(a) * r, .13]) } bands.push(line) }
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2 + roll() * .1, [ax, az] = axis(s, y), r = girth(s, y) * 1.1 + .24, long = .7 + roll() * .8; cloth.push([[ax + Math.sin(a) * r, y + .1, az + Math.cos(a) * r, .05], [ax + Math.sin(a + .02) * (r + .1), y - long * .5, az + Math.cos(a + .02) * (r + .1), .06], [ax + Math.sin(a) * (r + .06), y - long, az + Math.cos(a) * (r + .06), .035]]) }
    const g = own(trunkGeometry([...bands, ...cloth], RED, 7)), kind = g.attributes.kind; for (let i = 0; i < kind.count; i++) kind.setX(i, 6)
  }
  // Ivy on the bark, thicker towards the ground.
  for (let i = 0; i < 90 * s + 40; i++) { const y = roll() ** 1.5 * 12 * s + .2, a = roll() * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - DOOR), Math.cos(a - DOOR))) < .5 && y < 4) continue; if (noise(a * 1.7 + 20, y * .35) < .42) continue; const [ax, az] = axis(s, y), r = girth(s, y) * 1.05 + 1.1 * s * Math.exp(-y / s / 1.7) * .4; ivy.push([ax + Math.sin(a) * r, y, az + Math.cos(a) * r, Math.sin(a), .25, Math.cos(a)]) }
  const wood = merged(list); wood.computeBoundingBox(); for (const g of trash) g.dispose(); return { wood: letGo(wood), clouds: all, heads, ivy }
}
