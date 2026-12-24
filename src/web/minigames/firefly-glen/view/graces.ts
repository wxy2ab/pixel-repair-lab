// What makes a low house beautiful: roses that climb out of the ground, up a corner and over the roof, a sea of flowers in
// front, strings of lamps, and corners for a pond, an arbour or a dovecote. The climbers are not drawn by hand. They
// find their own way over whatever house they are planted at and leave its door and windows free.
import * as THREE from 'three'
import { dice, noise } from '../maths'
import { extraRoom, growsUp, isLoft, type ExtraId, type GraceId } from '../lofts'
import { seasonOf, type Glen } from '../glen'
import { CHART, CORNERS } from '../cornerStories'
import { landOfPlot, plotById, PLOTS, SPOTS, type LandId, type Plot, type XZ } from '../world'
import { modelOf } from './folk'
import { crownCards, leafDepth, leafMaterial, trunkGeometry, type Card } from './flora'
import { facesOf } from './far'
import type { Kit, Paint } from './kit'
import type { Look } from './look'
import { freeGround, pondGap, roadGap, slotsOn, type Relief } from './maps'
import { paintOf } from './paints'
import { D, fromPlot, spot, type Head, type Piece } from './pieces'

type RGB = readonly [number, number, number]
type V = readonly [number, number, number]
const seedOf = (id: string) => [...id].reduce((s, c) => s * 33 + c.charCodeAt(0) | 0, 91) >>> 0

// ---- Colours ---------------------------------------------------------------------------------------------------------
const FLOWERS: Readonly<Record<string, readonly RGB[]>> = { rose: [[.74, .12, .24], [.84, .36, .44]], snow: [[.6, .57, .5], [.64, .48, .46]], wisteria: [[.36, .22, .68], [.56, .4, .78]], gold: [[.72, .38, .05], [.7, .5, .12]], coral: [[.8, .2, .08], [.84, .42, .2]], sky: [[.2, .32, .74], [.44, .54, .8]] }
const KINDS = Object.keys(FLOWERS)
/** Leaves by season; in autumn a wall of ivy is worth a walk. */
const GREENS: readonly (readonly RGB[])[] = [[[.13, .3, .07], [.24, .4, .1]], [[.08, .22, .06], [.16, .32, .09]], [[.6, .13, .05], [.72, .4, .08], [.3, .3, .08]], [[.09, .17, .09], [.2, .24, .12]]]
/** The flower that a house has chosen, never the colour of its roof. */
export function flowerOf(id: string, roof: RGB): readonly RGB[] {
  const roll = dice(seedOf(id)), far = (k: string) => { const c = FLOWERS[k][0]; return Math.abs(c[0] - roof[0]) + Math.abs(c[1] - roof[1]) + Math.abs(c[2] - roof[2]) }
  return FLOWERS[[...KINDS].sort((a, b) => far(b) - far(a))[Math.floor(roll() * 3.99)]]
}

// ---- Climbers --------------------------------------------------------------------------------------------------------
type Spot = { p: V; n: V }
const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], gap = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const toLine = (p: V, a: V, b: V) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return gap(p, mixV(a, b, t)) }
/** Points spread evenly over the outside of a shape, and the middles of its windows. */
function skin(shape: THREE.BufferGeometry, roll: () => number, many: number): { list: Spot[]; panes: V[] } {
  const P = shape.attributes.position, N = shape.attributes.normal, K = shape.attributes.kind, I = shape.index!, all = facesOf(shape)[1], sums: number[] = [], panes: V[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let sum = 0
  for (let i = 0; i < all; i += 3) {
    a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); const mid: V = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3], area = b.sub(a).cross(c.sub(a)).length() / 2
    if (K.getY(I.getX(i)) > .5 && area > .02) { if (!panes.some(q => gap(q, mid) < .28)) panes.push(mid) } sum += area; sums.push(sum)
  }
  const list: Spot[] = []
  for (let k = 0; k < many; k++) {
    const want = roll() * sum; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (sums[m] < want) lo = m + 1; else hi = m }
    let u = roll(), v = roll(); if (u + v > 1) { u = 1 - u; v = 1 - v } const [i, j, l] = [0, 1, 2].map(q => I.getX(lo * 3 + q)), w = 1 - u - v, at = (q: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k2: 'getX' | 'getY' | 'getZ') => q[k2](i) * w + q[k2](j) * u + q[k2](l) * v
    list.push({ p: [at(P, 'getX'), at(P, 'getY'), at(P, 'getZ')], n: [at(N, 'getX'), at(N, 'getY'), at(N, 'getZ')] })
  }
  return { list, panes }
}
const kept = new Map<string, { leaves: Card[]; petals: Card[]; stem: [number, number, number, number][][] }>()
/** Everything that grows on one house, in metres of the house. */
export function climb(shape: THREE.BufferGeometry, id: string, season: number, roof: RGB, rich: number) {
  const key = `${id}:${season}:${shape.uuid}`, hit = kept.get(key); if (hit) return hit
  const roll = dice(seedOf(id) + 5), { list, panes } = skin(shape, roll, 5200), side = roll() < .5 ? -1 : 1, walls = list.filter(q => q.p[1] > .4 && q.p[1] < 1.7 && Math.abs(q.n[1]) < .3), part = (v: number[], t: number) => v.sort((x, y) => x - y)[Math.floor(v.length * t)] ?? 0
  const x0 = part(walls.map(q => q.p[0]), .06), x1 = part(walls.map(q => q.p[0]), .94), z1 = part(walls.map(q => q.p[2]), .9), z0 = part(walls.map(q => q.p[2]), .08), mid = (x0 + x1) / 2, half = (x1 - x0) / 2
  const roofs = list.filter(q => q.n[1] > .25 && q.p[1] > 1.7), over = (x: number, z: number): V => { let best: V | null = null; for (const q of roofs) if (Math.abs(q.p[0] - x) < .34 && Math.abs(q.p[2] - z) < .34 && (!best || q.p[1] > best[1])) best = q.p; return best ?? [x, 2.4, z] }
  // Up a corner, over the front of the roof to the far side, and one arm along the eaves.
  const cx = mid + side * half, foot: V = [cx + side * .14, 0, z1 + .16], eave: V = [cx + side * .1, Math.max(1.7, over(cx, z1 * .9)[1] - .3), z1 + .1], a = over(cx - side * .3, z1 * .62), b = over(mid + side * half * .3, z1 * .3), c = over(mid - side * half * .42, z1 * .08), d = over(mid - side * half * .8, z1 * .45), e = over(cx - side * .2, z0 * .5), low = over(mid - side * half * .3, z1 * .98)
  const lines: [V, V][] = [[foot, eave], [eave, a], [a, b], [b, c], [c, d], [a, e], [eave, low]], wide = .62 + roll() * .22, out = { leaves: [] as Card[], petals: [] as Card[], stem: [] as [number, number, number, number][][] }
  const reach = (p: V) => Math.min(...lines.map(([s, t], i) => toLine(p, s, t) * (i === 0 ? 1.5 : i > 3 ? 1.15 : 1))), door = (p: V) => p[2] > 0 && Math.abs(p[0] - mid) < .85 && p[1] < 2.15
  const near: Spot[] = [], taken: V[] = []
  for (const q of list) {
    if (q.n[1] < -.35 || q.p[1] < .12 || door(q.p) || panes.some(w => gap(w, q.p) < .4)) continue
    const far = reach(q.p) + (noise(q.p[0] * 1.5 + 40, q.p[2] * 1.5 + q.p[1] * 1.1 + 9) - .5) * .8; if (far > wide * (.75 + .5 * roll()) || taken.some(t => gap(t, q.p) < .17)) continue
    taken.push(q.p); near.push(q); if (near.length >= 210 * rich) break
  }
  const green = GREENS[season], tones = flowerOf(id, roof), leaf = (p: V, n: V, size: number, shade: number, more = 0) => { out.leaves.push({ x: p[0] + n[0] * (.07 + more), y: p[1] + n[1] * (.07 + more), z: p[2] + n[2] * (.07 + more), n: [n[0] * .7, n[1] * .7 + .35, n[2] * .7], size, turn: roll() * 6.3, shade, tone: green[Math.floor(roll() * green.length)] }) }
  for (const q of near) leaf(q.p, q.n, .19 + roll() * .1, .62 + .38 * Math.max(0, q.n[1]))
  // Flowers come in bunches, most of them where the sun is.
  const share = season === 3 ? .34 : season === 2 ? .55 : 1
  for (const [i, q] of near.entries()) if (i % 3 === 0 && roll() < share * (.72 + .28 * q.n[1])) for (let k = 0, n = 2 + Math.floor(roll() * 2); k < n; k++) out.petals.push({ x: q.p[0] + q.n[0] * .17 + (roll() - .5) * .3, y: q.p[1] + q.n[1] * .17 + (roll() - .5) * .16, z: q.p[2] + q.n[2] * .17 + (roll() - .5) * .3, n: [q.n[0] * .6, q.n[1] * .6 + .5, q.n[2] * .6], size: .13 + roll() * .075, turn: roll() * 6.3, shade: .85 + roll() * .15, tone: tones[Math.floor(roll() * tones.length)] })
  // Long strands hang from the eaves.
  for (let i = 0; i < 9; i++) { const t = i / 8, p = mixV(eave, low, t), x = p[0] + (roll() - .5) * .3, top = over(x, z1 * .98), z = Math.max(top[2], z1) + .12; if (Math.abs(x - mid) < .7 && roll() < .5) continue; const n = 1 + Math.floor(roll() * 3.4); for (let k = 0; k < n; k++) { const y = top[1] - .12 - k * .21; if (panes.some(w => gap(w, [x, y, z]) < .34)) break; leaf([x, y, z], [0, .2, .8], .17 - k * .015, .7); if (k === n - 1 && roll() < share) out.petals.push({ x, y: y - .1, z: z + .06, n: [0, .4, .8], size: .16, turn: roll() * 6, shade: .9, tone: tones[k % 2] }) } }
  out.stem.push([[foot[0], -.1, foot[2], .06], [foot[0] + side * .05, .8, foot[2], .05], [eave[0], eave[1] - .3, eave[2], .04], [a[0], a[1] + .04, a[2], .03]], [[foot[0] - side * .16, -.1, foot[2] + .05, .045], [foot[0] - side * .02, 1, foot[2] + .03, .035], [eave[0] - side * .2, eave[1] - .1, eave[2] + .05, .025]])
  kept.set(key, out); return out
}

// ---- Yards -----------------------------------------------------------------------------------------------------------
const reachOf = (p: Plot) => Math.max(p.w, p.d)
/** Ground beside a house that belongs to nobody else, `room` metres in every direction. */
function open(p: Plot, x: number, z: number, room: number, road = room * .86) {
  const land = landOfPlot(p.id), own = Math.hypot(x - p.x, z - p.z); if (land === 'wish' && pondGap(x, z) < room + .2) return false
  for (const q of PLOTS) if (q !== p && Math.abs(q.x - x) < 9 && Math.hypot(q.x - x, q.z - z) < reachOf(q) * .58 + room) return false
  for (const s of slotsOn(land)) if (Math.hypot(x - s.x, z - s.z) < (s.big ? 1.6 : .75) + room) return false
  if (room > .3) for (const s of SPOTS) if (Math.hypot(x - s.x, z - s.z) < room + .5) return false
  if (roadGap(x, z) < road) return false
  // Everything else is asked as if the house were not there: a little further out along the same line.
  const k = Math.max(1, (reachOf(p) * .66 + room + .02) / own), fx = p.x + (x - p.x) * k, fz = p.z + (z - p.z) * k; return freeGround(fx, fz, Math.min(room, .5))
}
export type Nook = XZ & { face: number; room: number }
/** Metres that a pond or an arbour needs in every direction, and a dovecote. Where houses stand close together they are built a little smaller. */
const ROOMS = { big: [1.35, 1.12], small: [.72] } as const
type Corners = { big: Nook[]; small: Nook[] }
const nooks = new Map<LandId, Map<string, Corners>>()
/** Everywhere beside a house where something of that size could stand, the best places first: near the house and on the side of the viewer. */
function around(p: Plot, room: number) {
  const found: (Nook & { good: number })[] = []
  for (let a = 0; a < 360; a += 10) for (let far = 0; far < 6; far++) {
    const s = Math.sin(a * D), c = Math.cos(a * D), r = (Math.abs(s) * p.w + Math.abs(c) * p.d) * .5 + room * .92 + .2 + far * .4, q = fromPlot(p, s * r, c * r)
    if (open(p, q.x, q.z, room)) found.push({ ...q, face: Math.atan2(q.x - p.x, q.z - p.z) / D * .35, room, good: (q.z - p.z) / r * 1.1 - far * .3 + (Math.abs(c) < .8 ? .2 : 0) })
  }
  return found.sort((x, y) => y.good - x.good)
}
/** Gives every low house of a land two large corners and a small one. They all choose together, and those with the least choice go first, so that no corner belongs to two of them. */
function share(land: LandId) {
  const out = new Map<string, Corners>(), given: Nook[] = [], lists = new Map<string, Nook[]>(), low = PLOTS.filter(p => landOfPlot(p.id) === land && !growsUp(p.id) && extraRoom(p.id)); for (const p of low) out.set(p.id, { big: [], small: [] })
  const left = (p: Plot, room: number) => { const key = p.id + room; let list = lists.get(key); if (!list) lists.set(key, list = around(p, room)); return list.filter(q => given.every(o => Math.hypot(o.x - q.x, o.z - q.z) > o.room + room)) }
  for (const kind of ['big', 'small', 'big'] as const) for (const { p } of low.map(p => ({ p, n: left(p, ROOMS[kind][0]).length })).sort((a, b) => a.n - b.n)) for (const room of ROOMS[kind]) {
    const q = left(p, room)[0]; if (!q) continue; const nook = { x: q.x, z: q.z, face: q.face, room }; given.push(nook); out.get(p.id)![kind].push(nook); break
  }
  return out
}
/** The corners round a low house where something fits. */
export function nooksOf(id: string): Corners { const land = landOfPlot(id); let all = nooks.get(land); if (!all) nooks.set(land, all = share(land)); return all.get(id) ?? { big: [], small: [] } }
/** Which corner of the house a pond, an arbour or a dovecote gets. */
export function nookFor(id: string, what: GraceId, list: readonly string[]): Nook | undefined {
  const { big, small } = nooksOf(id); return what === 'doves' ? small[0] : big[list.filter(e => e === 'pond' || e === 'arbor').indexOf(what as 'pond')]
}
/** The size of what stands there, 1 where there is room enough. */
export const sizeOf = (n: Nook, what: GraceId) => what === 'doves' ? 1 : n.room / ROOMS.big[0]
/** Where flowers find room round a house: beside the paths, and beside whatever has been set up there. Looking for these places takes a while, so they are kept for the next season. */
const beds = new Map<string, { key: string; spots: (XZ & { far: number })[] }>()
function bedOf(id: string, busy: readonly XZ[], many: number) {
  const p = plotById.get(id)!, near = busy.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 9), key = near.map(b => `${b.x.toFixed(2)},${b.z.toFixed(2)}`).join('|') + many, hit = beds.get(id); if (hit?.key === key) return hit.spots
  const roll = dice(seedOf(id) + 23), spots: (XZ & { far: number })[] = []
  for (let i = 0; i < 2600 && spots.length < many; i++) {
    const a = roll() * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), wall = Math.min(p.w * .47 / Math.max(.01, Math.abs(s)), p.d * .47 / Math.max(.01, Math.abs(c))), far = .12 + roll() ** 1.35 * 2.5, q = fromPlot(p, s * (wall + far), c * (wall + far))
    if (!near.some(b => Math.hypot(b.x - q.x, b.z - q.z) < 1.15) && open(p, q.x, q.z, .12, .28)) spots.push({ x: q.x, z: q.z, far })
  }
  beds.set(id, { key, spots }); return spots
}
/** Flowers in front of the door and all round the house, wherever nobody walks. */
export function meadow(id: string, season: number, roof: RGB, busy: readonly XZ[], rich: number, y: (x: number, z: number) => number) {
  const roll = dice(seedOf(id) + 17), leaves: Card[] = [], petals: Card[] = [], first = flowerOf(id, roof), rest = KINDS.filter(k => FLOWERS[k] !== first), second = FLOWERS[rest[Math.floor(roll() * rest.length)]], third = FLOWERS[roll() < .5 ? 'snow' : 'gold'], green = GREENS[season === 2 ? 1 : season], sparse = season === 3 ? .4 : 1
  for (const [n, q] of bedOf(id, busy, 430 * rich).entries()) {
    // Every kind keeps to its own drift.
    const drift = noise(q.x * .8 + 11, q.z * .8), tones = drift > .58 ? first : drift > .36 ? second : third, h = y(q.x, q.z), high = .1 + roll() * .2 + Math.max(0, .5 - q.far) * .3
    if (n % 5 < 3) leaves.push({ x: q.x, y: h + high * .5, z: q.z, n: [0, 1, .2], size: .14 + roll() * .08, turn: roll() * 6, shade: .5 + roll() * .3, tone: green[Math.floor(roll() * green.length)] })
    if (roll() < sparse) petals.push({ x: q.x + (roll() - .5) * .1, y: h + high + .1, z: q.z + (roll() - .5) * .1, n: [0, 1, .3], size: .085 + roll() * .065, turn: roll() * 6, shade: .86 + roll() * .14, tone: tones[Math.floor(roll() * tones.length)] })
  }
  return { leaves, petals }
}
/** Posts round the yard, clear of whatever else stands there, and lines from post to post with paper lamps on them. */
export function lampLines(id: string, eave: number, busy: readonly Taken[], y: (x: number, z: number) => number) {
  const p = plotById.get(id)!, posts: (XZ & { y: number })[] = [], lines: [number, number, number, number][][] = [], lamps: V[] = [], near = busy.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 9)
  for (let k = 0; k < 6; k++) { const base = k * 60 + 30; search: for (const da of [0, 12, -12, 24, -24]) for (const more of [.75, 1.15, .4]) { const a = (base + da) * D, r = (Math.abs(Math.sin(a)) * p.w + Math.abs(Math.cos(a)) * p.d) * .5 + more, q = fromPlot(p, Math.sin(a) * r, Math.cos(a) * r); if (near.every(b => Math.hypot(b.x - q.x, b.z - q.z) > b.room + .1) && open(p, q.x, q.z, .16)) { posts.push({ ...q, y: y(q.x, q.z) }); break search } } }
  const hang = (a: V, b: V, sag: number) => { const line: [number, number, number, number][] = [], n = Math.max(4, Math.round(gap(a, b) / .5)); for (let i = 0; i <= n; i++) { const q = mixV(a, b, i / n), drop = Math.sin(i / n * Math.PI) * sag; line.push([q[0], q[1] - drop, q[2], .011]) } lines.push(line); const m = Math.max(2, Math.round(gap(a, b) / .72)); for (let i = 1; i < m; i++) { const q = mixV(a, b, i / m); lamps.push([q[0], q[1] - Math.sin(i / m * Math.PI) * sag, q[2]]) } }
  for (const q of posts) lines.push([[q.x, q.y - .1, q.z, .05], [q.x, q.y + 1.2, q.z, .042], [q.x, q.y + 2.3, q.z, .032]])
  for (const [i, q] of posts.entries()) {
    const next = posts[(i + 1) % posts.length], top: V = [q.x, q.y + 2.26, q.z]; if (posts.length > 1 && Math.hypot(next.x - q.x, next.z - q.z) < 5.4) hang(top, [next.x, next.y + 2.26, next.z], .3)
    else { const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1, r = Math.min(p.w, p.d) * .46; hang(top, [p.x + dx / len * r, y(p.x, p.z) + eave, p.z + dz / len * r], .22) }
  }
  return { posts, lines, lamps }
}

/** All the leaves or all the petals of one land's gardens as a single shape. */
export class Cards {
  readonly mesh: THREE.Mesh
  constructor(look: Look, atlas: THREE.Texture, cell: number, direct: boolean, /** Colours under a blessing. */ blessed?: readonly [THREE.Color, THREE.Color]) {
    const tints: [THREE.Color, THREE.Color] = [new THREE.Color(.86, .86, .86), new THREE.Color(1.12, 1.12, 1.12)], bare = { value: 0 }, m = this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), leafMaterial(look, atlas, cell, tints, bare, direct, false, { toned: true, swing: .05, blessed }))
    ;(m.material as THREE.Material).shadowSide = THREE.DoubleSide; m.customDepthMaterial = leafDepth(look, atlas, cell, bare, .05); m.castShadow = cell === 0; m.receiveShadow = true; m.renderOrder = 2; m.visible = false
  }
  show(list: readonly Card[]) { this.mesh.geometry.dispose(); this.mesh.visible = list.length > 0; this.mesh.geometry = crownCards(list, 911) }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose() }
}
/** Moves cards from metres of a house to metres of the valley. */
export function settle(cards: readonly Card[], p: Plot, y: number): Card[] {
  const a = p.face * D, c = Math.cos(a), s = Math.sin(a); return cards.map(q => ({ ...q, x: p.x + q.x * c + q.z * s, y: y + q.y, z: p.z - q.x * s + q.z * c, n: [q.n[0] * c + q.n[2] * s, q.n[1], -q.n[0] * s + q.n[2] * c] as const }))
}

/** What has to make room for the things in a yard. */
export type Taken = XZ & { room: number }
const BULBS: readonly Paint[] = [{ ffc266: [1, .62, .36] }, { ffc266: [1, .84, .5] }, { ffc266: [.66, .86, .62] }, { ffc266: [.98, .55, .6] }]
const STRAW: RGB = [.74, .6, .38]
export type GardenParts = { look: Look; kit: Kit; relief: Relief; atlas: THREE.Texture; direct: boolean; rich: number; /** What a blessing does to leaves and to flowers. */ blessed: { bush: readonly [THREE.Color, THREE.Color]; grace: readonly [THREE.Color, THREE.Color] } }
/** Looks after everything that grows and hangs around the low houses of one land. */
export class Gardens {
  readonly group = new THREE.Group(); taken: Taken[] = []
  /** What the gardens look like now, and everything in them that stands with the other things of the yard. */
  private key = ''; private readonly pieces: Piece[] = []; private readonly lights: Head[] = []
  private leaves: Cards | null = null; private petals: Cards | null = null; private readonly own: THREE.BufferGeometry[] = []
  constructor(readonly land: LandId, private readonly o: GardenParts) {}
  /** The corners that are in use, and those where somebody has begun to dig. */
  places(g: Glen): Taken[] {
    const out: Taken[] = []; for (const id of g.built) { if (landOfPlot(id) !== this.land) continue; const coming = g.sites.find(s => s.plot === id)?.loft, list: ExtraId[] = [...g.lofts[id] ?? [], ...(coming ? [coming] : [])]; for (const e of list) if (e === 'pond' || e === 'arbor' || e === 'doves') { const n = nookFor(id, e, list); if (n) out.push(n) } }
    if (g.corners?.chart && this.land === 'glen') out.push({ ...CHART, room: 1 })
    if (g.corners?.places) for (const c of CORNERS) {
      if (c.land === this.land && g.corners.places[c.id]?.ready) out.push({ x: c.x, z: c.z, room: c.id === 'shelter' ? 1.42 : 1 })
    }
    return out
  }
  /** Puts ponds, posts and lamps into `list` and grows the rest. A yard changes with everybody who moves in; the leaves only when it is about them. */
  dress(g: Glen, list: Piece[], heads: Head[]) {
    const key = [seasonOf(g), this.o.kit.size, ...g.built.filter(id => g.lofts[id]?.length && landOfPlot(id) === this.land).map(id => `${id}:${g.lofts[id]}:${g.coats[id] ?? ''}`), ...this.places(g).map(t => `${t.x.toFixed(2)},${t.z.toFixed(2)}`)].join('|')
    if (key !== this.key) { this.key = key; this.pieces.length = this.lights.length = 0; this.grow(g, this.pieces, this.lights) } list.push(...this.pieces); heads.push(...this.lights)
  }
  private grow(g: Glen, list: Piece[], heads: Head[]) {
    const { kit, relief } = this.o, season = seasonOf(g), y = (x: number, z: number) => relief.at(x, z), leaves: Card[] = [], petals: Card[] = []; for (const q of this.own) q.dispose(); this.own.length = 0; this.taken = this.places(g)
    const wood = (lines: Parameters<typeof trunkGeometry>[0], color: RGB, sides: number, m = new THREE.Matrix4()) => { const t = trunkGeometry(lines, color, sides); this.own.push(t); list.push({ g: t, m }) }
    for (const id of g.built) {
      const p = plotById.get(id), have = g.lofts[id]; if (!p || !have?.length || landOfPlot(id) !== this.land) continue
      const paint = paintOf(id, g.coats[id]), roof = (paint?.roof ?? STRAW) as RGB, model = modelOf(id), y0 = y(p.x, p.z) - .02
      if (have.includes('roses') && kit.has(model)) {
        const c = climb(bareHouse(kit, model), id, season, roof, this.o.rich)
        leaves.push(...settle(c.leaves, p, y0)); petals.push(...settle(c.petals, p, y0)); wood(c.stem, [.33, .22, .13], 5, spot(p.x, y0, p.z, p.face))
      }
      if (have.includes('meadow')) { const m = meadow(id, season, roof, this.taken, this.o.rich, y); leaves.push(...m.leaves); petals.push(...m.petals) }
      if (have.includes('lamps')) {
        const { lines, lamps } = lampLines(id, 2.2, this.taken, y); if (lines.length) wood(lines, [.34, .2, .11], 5)
        for (const [i, q] of lamps.entries()) { list.push({ g: kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), BULBS[i % 4], 'lampion' + i % 4), m: spot(q[0], q[1] - .36, q[2], i * 40) }); if (i % 3 === 1) heads.push({ x: q[0], y: q[1] - .2, z: q[2], soft: .62 }) }
      }
      for (const e of have) if (!isLoft(e) && (e === 'pond' || e === 'arbor' || e === 'doves') && kit.has('yard-' + e)) {
        const n = nookFor(id, e, have); if (!n) continue; const k = sizeOf(n, e); list.push({ g: kit.build([{ m: 'yard-' + e }], { split: 2, key: 'yard-' + e }), m: spot(n.x, y(n.x, n.z) - .02, n.z, n.face, k) })
        if (e === 'pond') { const q = fromPlot(n, k, -.92 * k); heads.push({ x: q.x, y: y(n.x, n.z) + .76 * k, z: q.z, soft: .6 }) }
        if (e === 'arbor') leaves.push(...settle(canopy(id, season, this.o.rich).map(q => ({ ...q, x: q.x * k, y: q.y * k, z: q.z * k })), { ...p, x: n.x, z: n.z, face: n.face }, y(n.x, n.z)))
      }
    }
    if (leaves.length) { if (!this.leaves) { this.leaves = new Cards(this.o.look, this.o.atlas, 0, this.o.direct, this.o.blessed.bush); this.petals = new Cards(this.o.look, this.o.atlas, 1, this.o.direct, this.o.blessed.grace); this.group.add(this.leaves.mesh, this.petals.mesh) } }
    this.leaves?.show(leaves); this.petals?.show(petals)
  }
  dispose() { for (const g of this.own) g.dispose(); this.leaves?.dispose(); this.petals?.dispose() }
}
/** The walls and the roof that something can climb over. */
const bareHouse = (kit: Kit, model: string) => kit.build([{ m: model, j: ['root', 'glow', 'roof', 'l2', 'l3'].filter(j => kit.has(model, j)) }], { split: 9, shelter: false, key: 'bare:' + model })
/** A low house with its yard the way a small picture shows it: everything moves close to the walls, in metres of the house. */
export function sketch(kit: Kit, id: string, roof: RGB, list: readonly GraceId[]) {
  const shape = bareHouse(kit, modelOf(id)), { min, max } = shape.boundingBox!, roll = dice(seedOf(id) + 3), leaves: Card[] = [], petals: Card[] = [], things: Piece[] = [], first = flowerOf(id, roof), others = KINDS.filter(k => FLOWERS[k] !== first), side = roll() < .5 ? -1 : 1
  const x0 = min.x * .86, x1 = max.x * .86, z1 = max.z * .82
  if (list.includes('roses')) { const c = climb(shape, id, 0, roof, 1); leaves.push(...c.leaves); petals.push(...c.petals); things.push({ g: trunkGeometry(c.stem, [.33, .22, .13], 5), m: new THREE.Matrix4() }) }
  if (list.includes('meadow')) for (let i = 0; i < 250; i++) {
    const front = roll() < .62, far = .15 + roll() ** 1.3 * 1.5, x = front ? x0 - .7 + roll() * (x1 - x0 + 1.4) : side * ((x1 - x0) / 2 + far) + (x0 + x1) / 2, z = front ? z1 + far : z1 * (roll() * 1.7 - .7); if (front && Math.abs(x - (x0 + x1) / 2) < .45) continue
    const drift = noise(x * .8 + 11, z * .8), tones = drift > .55 ? first : FLOWERS[others[drift > .4 ? 0 : 1]], high = .16 + roll() * .24; if (i % 5 < 3) leaves.push({ x, y: high * .5, z, n: [0, 1, .2], size: .17, turn: roll() * 6, shade: .5 + roll() * .3, tone: GREENS[0][i % 2] })
    petals.push({ x, y: high + .1, z, n: [0, 1, .3], size: .11 + roll() * .07, turn: roll() * 6, shade: .86 + roll() * .14, tone: tones[Math.floor(roll() * tones.length)] })
  }
  if (list.includes('lamps')) { const line = Array.from({ length: 9 }, (_, i): [number, number, number, number] => [x0 - .5 + (x1 - x0 + 1) * i / 8, 2.3 - Math.sin(i / 8 * Math.PI) * .45, z1 + .55, .025]), post = (x: number) => [[x, 0, z1 + .55, .06], [x, 2.35, z1 + .55, .045]] as [number, number, number, number][]; things.push({ g: trunkGeometry([line, post(x0 - .5), post(x1 + .5)], [.34, .2, .11], 5), m: new THREE.Matrix4() }); for (let i = 1; i < 8; i++) things.push({ g: kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), BULBS[i % 4], 'lampion' + i % 4), m: new THREE.Matrix4().makeTranslation(line[i][0], line[i][1] - .36, line[i][2]) }) }
  // The first of the larger things stands on the flowerless side, the second on the other one, and a third in front of the first.
  let at = -side, n = 0; for (const e of list) if ((e === 'pond' || e === 'arbor' || e === 'doves') && kit.has('yard-' + e)) {
    const x = (at > 0 ? x1 : x0) + at * (e === 'doves' ? .7 : 1.35), z = n++ > 1 ? z1 + 1.7 : z1 * (e === 'doves' ? .9 : .45) + .5; at = -at; things.push({ g: kit.build([{ m: 'yard-' + e }], { split: 2, key: 'yard-' + e }), m: new THREE.Matrix4().makeTranslation(x, 0, z) })
    if (e === 'arbor') leaves.push(...canopy(id, 0, 1).map(q => ({ ...q, x: q.x + x, z: q.z + z })))
  }
  return { leaves, petals, things }
}
/** Vine leaves over an arbour, some of them hanging into the view. */
function canopy(id: string, season: number, rich: number): Card[] {
  const roll = dice(seedOf(id) + 31), green = GREENS[season], out: Card[] = [], n = Math.round((season === 3 ? 34 : 96) * rich)
  for (let i = 0; i < n; i++) { const edge = roll() < .3, x = (roll() - .5) * 2.9, z = edge ? (roll() < .6 ? -1 : 1) * (.86 + roll() * .2) : (roll() - .5) * 2.1; out.push({ x, y: 2.3 + roll() * .14 - (edge ? roll() * .36 : 0), z: -z, n: [x * .2, 1, -z * .3], size: .2 + roll() * .1, turn: roll() * 6.3, shade: .62 + roll() * .38, tone: green[Math.floor(roll() * green.length)] }) }
  return out
}
