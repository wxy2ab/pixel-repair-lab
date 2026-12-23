// Houses that have grown taller. A new floor goes in between the walls and the roof: whatever stood above the wall plate
// rides up on it, whatever stands on the ground stays, and chimneys and stair towers that reach from one to the other are
// drawn out. Floors are sculpted once, square and round, and fitted to every house.
import * as THREE from 'three'
import { LOFT_HIGH, type LoftId } from '../lofts'
import { dice } from '../maths'
import type { Kit, Shapes } from './kit'
import { spot } from './pieces'

type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number]
/** Where a model is opened: the height of its wall plate, the middle and the size of its walls (`d` is left out where they are round and `w` is across). */
export type Seat = { cut: number; w: number; d?: number; x?: number; z?: number; /** Pieces that go up as a whole although they hang lower, and pieces that stay although they reach higher. */ ride?: readonly Box[]; stay?: readonly Box[] }
const ANY = 99
export const SEATS: Readonly<Record<string, Seat>> = {
  'cottage-a': { cut: 2.26, w: 4, d: 3.6, ride: [[-2.6, -.7, 1, ANY, -1.9, 0]] }, 'cottage-b': { cut: 3.44, w: 3.95, d: 3.75, ride: [[-2.7, -.9, 1.6, ANY, -2.2, -.3]] }, 'cottage-c': { cut: 2.24, w: 4, stay: [[-1.2, 1.2, 1.6, 2.8, 1.1, 2.7], [-3.2, -.7, 0, 3.3, -1.8, .7]] },
  teahouse: { cut: 2.3, w: 4.2, d: 3.9 }, school: { cut: 2.26, w: 4.3, d: 3.7, ride: [[.9, 2.7, 1.6, ANY, -2.3, -.4]], stay: [[-2.6, -1.4, 0, 3.5, 2.2, 2.6]] },
  mill: { cut: 4.1, w: 3.35, stay: [[-2.1, 2.1, 3.4, 4.4, -2.1, 1.7]] }, library: { cut: 3.96, w: 4.1, ride: [[1.2, 2.7, 1.6, ANY, -2, -.4]], stay: [[-2.6, 2.6, 3.2, 4.4, -2.6, 2.6], [-3.2, -.7, 0, 4, -2.4, .2]] },
  lanterns: { cut: 2, z: -.4, w: 3.6, d: 2.8, stay: [[-2.3, 2.3, 0, 3, 1.4, 2.5]] }, inn: { cut: 3.46, z: -.5, w: 4.6, d: 3.3, ride: [[1.3, 2.9, 2, ANY, .2, 1.8]] }, herbalist: { cut: 2.02, x: .3, z: -.47, w: 3.25, stay: [[-2.9, .1, 0, 3.1, -2.6, .4]] },
  dairy: { cut: 1.98, x: .2, z: -.5, w: 3.4, d: 2.7, stay: [[-2.6, -1.3, 0, 3.2, -1.8, -.5]] }, music: { cut: 1.97, x: -.15, z: -.55, w: 3.25, d: 2.5, ride: [[-1.4, -.3, 1.8, ANY, -.4, .7]] }, museum: { cut: 2.64, z: -.45, w: 4, d: 3.2 },
  glass: { cut: 1.96, x: 1, z: -.6, w: 2.6, d: 2.5, stay: [[-2.4, .2, 0, ANY, -1.9, .7]] }, noodle: { cut: 1.98, z: -.35, w: 3.8, d: 3, stay: [[-2.3, 2.3, 1.6, 2.7, 1, 1.9]] }, clock: { cut: 3.5, x: -.45, z: -.65, w: 2.3, d: 2.3, stay: [[.4, 1.9, 2.4, 4, -1.3, -.4]] }, academy: { cut: 2.27, x: -.55, z: -.65, w: 3.3, d: 2.5, ride: [[-2, .8, 2.1, ANY, -.6, .5]] },
}
const JOINTS = ['root', 'glow', 'roof', 'l2', 'l3', 'grown'] as const
const boxOf = (xyz: readonly number[]) => { const b: [number, number, number, number, number, number] = [ANY, -ANY, ANY, -ANY, ANY, -ANY]; for (let i = 0; i < xyz.length; i++) { const k = i % 3 * 2; b[k] = Math.min(b[k], xyz[i]); b[k + 1] = Math.max(b[k + 1], xyz[i]) } return b }
const within = (b: Box, list?: readonly Box[]) => !!list?.some(q => b[0] >= q[0] && b[1] <= q[1] && b[2] >= q[2] && b[3] <= q[3] && b[4] >= q[4] && b[5] <= q[5])
/** Makes a model of its own out of the pieces of another one: `sort` names the joint each of them goes to, or nothing. */
function sorted(kit: Kit, model: string, name: string, joints: readonly string[], sort: (b: Box, joint: string) => string): string {
  if (kit.shapes[name]) return name; const out: Shapes[string] = {}
  for (const j of joints) for (const p of kit.shapes[model]?.[j] ?? []) { const to = sort(boxOf(p.xyz), j); if (to) (out[to] ??= []).push(p) } kit.shapes[name] = out; return name
}
/** Sorts the pieces of a house into what stays, what rides on top and what is drawn out. */
export function opened(kit: Kit, model: string): string {
  const seat = SEATS[model]
  return sorted(kit, model, model + '^', JOINTS, (b, j) => (j === 'grown' ? 'grown' : '') + (within(b, seat.stay) ? 'low' : j === 'roof' || within(b, seat.ride) || b[2] >= seat.cut - .1 ? 'high' : b[3] <= seat.cut + .5 ? 'low' : 'tall'))
}

/** The highest point of some joints of a model. */
export const peakOf = (kit: Kit, model: string, joints: readonly string[]) => joints.reduce((top, j) => (kit.shapes[model]?.[j] ?? []).reduce((t, p) => { for (let i = 1; i < p.xyz.length; i += 3) if (p.xyz[i] > t) t = p.xyz[i]; return t }, top), 0)

export type Placed = { id: LoftId; plan: 'square' | 'round'; m: THREE.Matrix4; y: number; high: number }
/** Every floor is a little narrower than the one below it and stands a little askew, never the same way in two houses. */
const TAPER = .975
/** Where the floors of a house go, and what happens to everything above them. `gap` leaves room under the roof for a floor that is just being built. */
export function heap(model: string, id: string, floors: readonly LoftId[], gap?: LoftId): { list: Placed[]; next: Placed | null; top: THREE.Matrix4; high: number } {
  const seat = SEATS[model], roll = dice([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0), round = !seat.d, wide = seat.w / 4, deep = (seat.d ?? seat.w) / (round ? 4 : 3.6), tall = Math.max(.7, Math.min(1, (wide + deep) / 2 * 1.12)), base = new THREE.Matrix4().makeTranslation(seat.x ?? 0, 0, seat.z ?? 0); let y = seat.cut, k = 1, turn = 0, x = 0, z = 0
  const all = [...floors, ...(gap ? [gap] : [])].map((f, i): Placed => {
    const flip = roll() < .5, spin = round ? Math.floor(roll() * 8) * 45 : 0, high = LOFT_HIGH[f] * tall * k, m = base.clone().multiply(spot(x, y, z, turn + spin, [wide * k * (flip ? -1 : 1), tall * k, deep * k])), placed: Placed = { id: f, plan: round ? 'round' : 'square', m, y, high }
    y += high; k *= TAPER; const lean = (roll() - .5) * 2; turn += (i % 2 ? 1 : -1) * (1.2 + Math.abs(lean) * 2.6) * (turn > 4 ? -1 : turn < -4 ? -1 : 1); x += (roll() - .5) * .16 - x * .5; z += (roll() - .5) * .1 - z * .5; return placed
  })
  const top = base.clone().multiply(spot(x, y, z, turn, k)).multiply(new THREE.Matrix4().makeTranslation(-(seat.x ?? 0), -seat.cut, -(seat.z ?? 0)))
  return { list: gap ? all.slice(0, -1) : all, next: gap ? all[all.length - 1] : null, top, high: y - seat.cut }
}
/** The parts of a house with floors, or of a main building with storeys, each with its place: for pictures, where nothing has to move. */
export function piled(kit: Kit, model: string, id: string, joints: readonly string[], floors: readonly LoftId[], storeys: number): { m: string; j: readonly string[]; at: THREE.Matrix4; over?: number; floor?: boolean }[] {
  const still = new THREE.Matrix4(), doors = joints.filter(j => /^(open|shut)/.test(j))
  if (floors.length) { const name = opened(kit, model), { list, top } = heap(model, id, floors); return [{ m: name, j: ['low'], at: still }, { m: name, j: ['tall'], at: top, over: SEATS[model].cut }, ...list.map(l => ({ m: 'loft-' + l.id, j: [l.plan], at: l.m, floor: true })), { m: name, j: ['high'], at: top }] }
  if (storeys > 0 && soars(model)) { const name = parted(kit, model), { m, list, top, cut } = soar(model, storeys); return [{ m: name, j: ['low'], at: still }, { m: name, j: ['tall'], at: new THREE.Matrix4().makeTranslation(0, cut, 0).multiply(new THREE.Matrix4().makeScale(1, 0, 1)), over: cut }, ...(doors.length ? [{ m: model, j: doors, at: still }] : []), ...list.map(l => ({ m: m as string, j: [l.j], at: l.m })), { m: name, j: ['high'], at: top }] }
  return [{ m: storeys > 0 && model === 'healtree' ? stretched(kit, storeys) : model, j: joints, at: still }]
}

// ---- Main buildings --------------------------------------------------------------------------------------------------
type Rise = { m: 'main-pagoda' | 'main-shaft' | 'main-drum'; /** Where the building is opened, where its first new storey stands, and what then stands on the last one. */ cut: number; from: number; foot: number; size: readonly [number, number, number]; high: number; taper: number; order: string; /** The lower roof stays where it is. */ roofed?: boolean; /** What would be in the way of the new storeys. */ gone?: readonly Box[] }
/** Main buildings reach for the sky with storeys of their own kind: a pagoda, a taller lighthouse, a tower under the star dome. */
const RISES: Readonly<Record<string, Rise>> = {
  shrine: { m: 'main-pagoda', cut: 4.5, from: 4.88, foot: 4.5, size: [1.12, 1, 1.1], high: 2.5, taper: .9, order: 'acb', roofed: true, gone: [[-2.5, 2.5, 4.6, 5.3, -.3, .3]] },
  temple: { m: 'main-pagoda', cut: 5.1, from: 5.5, foot: 5.1, size: [1.3, 1.12, 1.26], high: 2.5, taper: .9, order: 'cba', roofed: true, gone: [[-2.6, 2.6, 5.25, 6, -.3, .3]] },
  beacon: { m: 'main-shaft', cut: 5.42, from: 5.4, foot: 5.9, size: [1, 1, 1], high: 2.8, taper: .97, order: 'abc', gone: [[1.2, 2.5, .85, 6.1, .4, 1.8]] },
  dome: { m: 'main-drum', cut: 2.75, from: 2.74, foot: 2.72, size: [1, 1, 1], high: 2.3, taper: .94, order: 'abc' },
}
/** Levels a main building reaches with the parts it was sculpted with. Every level beyond adds a storey. */
export const ROOTED = 4
export const soars = (model: string) => model in RISES
/** Where the storeys of a main building go, and what happens to everything that stands on them. */
export function soar(model: string, storeys: number): { m: Rise['m']; list: { j: string; m: THREE.Matrix4 }[]; top: THREE.Matrix4; step: number; cut: number } {
  const r = RISES[model], list: { j: string; m: THREE.Matrix4 }[] = []; let y = r.from, k = 1, step = 0
  for (let i = 0; i < storeys; i++) { list.push({ j: r.order[i % r.order.length], m: spot(0, y, 0, 0, [r.size[0] * k, r.size[1] * k, r.size[2] * k]) }); step = r.high * r.size[1] * k; y += step; k *= r.taper }
  return { m: r.m, list, top: spot(0, y, 0, 0, k).multiply(new THREE.Matrix4().makeTranslation(0, -r.foot, 0)), step, cut: r.cut }
}
/** The same for its own pieces: what stays below, and what rides on the new storeys. */
export const parted = (kit: Kit, model: string) => { const r = RISES[model]; return sorted(kit, model, model + '^', ['root', 'glow', 'roof', 'l2', 'l3', 'l4'], (b, j) => within(b, r.gone) ? '' : b[2] >= r.cut - .12 && !(r.roofed && j === 'roof') ? 'high' : b[3] <= r.cut + .5 ? 'low' : 'tall') }

/** Colour of the bark of the healing tree. */
const BIRCH = 0xc4b89e
/** How the healing tree is drawn out: its door stays as it is, its trunk grows tall and its boughs reach further. */
export const drawn = (storeys: number) => (x: number, y: number, z: number): [number, number, number] => { const up = Math.max(0, y - 1.9), t = Math.max(0, Math.min(1, (y - 1.4) / 3.4)), wide = 1 + storeys * .17 * t * t * (3 - 2 * t); return [x * wide, y + up * storeys * .36 * Math.min(1, up / 1.2), z * wide] }
/** The healing tree with a taller trunk. Bark is stretched; whatever hangs or stands on it keeps its shape and moves along. */
export function stretched(kit: Kit, storeys: number): string {
  const name = 'healtree^' + storeys, to = drawn(storeys); if (kit.shapes[name]) return name
  kit.shapes[name] = Object.fromEntries(Object.entries(kit.shapes.healtree).map(([j, list]) => [j, list.map(p => {
    const xyz = p.xyz.slice(), n = xyz.length / 3; if (p.color === BIRCH) { for (let i = 0; i < n; i++) { const q = to(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]); xyz[i * 3] = q[0]; xyz[i * 3 + 1] = q[1]; xyz[i * 3 + 2] = q[2] } return { ...p, xyz } }
    // Things that hang together move together.
    const root = Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }; for (let f = 0; f < p.faces.length; f += 3) { const a = find(p.faces[f]); root[find(p.faces[f + 1])] = a; root[find(p.faces[f + 2])] = a }
    const groups = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = find(i), g = groups.get(r); if (g) g.push(i); else groups.set(r, [i]) }
    for (const g of groups.values()) { const c = [0, 0, 0]; for (const i of g) for (let k = 0; k < 3; k++) c[k] += p.xyz[i * 3 + k] / g.length; const q = to(c[0], c[1], c[2]); for (const i of g) for (let k = 0; k < 3; k++) xyz[i * 3 + k] += q[k] - c[k] } return { ...p, xyz }
  })])); return name
}
