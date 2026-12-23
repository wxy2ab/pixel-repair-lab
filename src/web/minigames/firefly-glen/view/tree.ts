// The great tree: trunk, crown, the boughs it has been given, and the rings it puts on. The Healing Tree borrows its leaves.
import * as THREE from 'three'
import { boughLevel, type Glen } from '../glen'
import { BOUGHS, type BoughId } from '../works'
import { TREE } from '../world'
import type { SeasonLook } from './daylight'
import { letGo } from './far'
import { crownGeometry, leafDepth, leafMaterial } from './flora'
import { drawn } from './lofts'
import { boughScale, clouds, giant, heightOf, moonAt, roostOf, type Cloud } from './worldtree'
import type { Kit } from './kit'
import type { Look } from './look'
import type { Relief } from './maps'
import { MOVES, type Moving } from './paints'
import { D, lightWith, merged, meshOf, spot, type Head, type Piece } from './pieces'

type Blobs = readonly (readonly [number, number, number, number, number])[]
const GREAT: Blobs = [[0, 8.7, 0, 4.1, 2.3], [-3.7, 7.9, .5, 2.5, 1.6], [3.8, 8.1, -.2, 2.5, 1.7], [.3, 10.4, -.3, 2.9, 1.8], [-1.7, 9.7, 1.4, 2.3, 1.5], [2, 9.5, 1.5, 2.3, 1.5], [.1, 8.1, -2.7, 2.7, 1.7], [-.2, 8.3, 2.7, 2.3, 1.2]]
const HEALING: Blobs = [[0, 7, 0, 2.5, 1.3], [-2, 6.2, .3, 1.65, 1], [2.1, 6.3, -.1, 1.65, 1], [.3, 6.3, 1.6, 1.45, .85], [-.1, 6.4, -1.8, 1.7, 1], [0, 8.1, -.1, 1.55, .95]]
export type Leaves = { look: Look; atlas: THREE.Texture; direct: boolean; rich: number }
/** One big crown as a mesh of its own. */
export function crownOf(o: Leaves, blobs: Blobs, options: { cell: number; size: number; cards: number; tints: readonly [THREE.Color, THREE.Color]; blessed?: readonly [THREE.Color, THREE.Color]; bare: { value: number }; seed: number; tall?: Tall }) {
  const { tall } = options, g = crownGeometry({ cell: options.cell, size: options.size, cards: Math.round(options.cards * (tall ? Math.max(.55, o.rich) : o.rich)), blobs, tiers: !!tall, more: tall?.more }, options.seed), m = new THREE.Mesh(g, leafMaterial(o.look, o.atlas, options.cell, options.tints, options.bare, o.direct, true, { blessed: options.blessed, ...(tall ? { swing: tall.swing, glow: tall.glow, veil: tall.veil } : {}) })); (m.material as THREE.Material).shadowSide = THREE.DoubleSide
  m.customDepthMaterial = leafDepth(o.look, o.atlas, options.cell, options.bare, tall?.swing, { value: tall?.thin ?? 0 }); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; return m
}
/** What the crown of a giant needs on top of that. */
type Tall = { swing: number; thin: number; glow: { value: THREE.Vector2 }; veil: { value: THREE.Vector3 }; more?: readonly (readonly [number, number, number, number, number, number])[] }
/** The Healing Tree keeps its mint-green leaves all year round. */
export const healingCrown = (o: Leaves, storeys = 0, blessed?: readonly [THREE.Color, THREE.Color]) => crownOf(o, storeys ? HEALING.map(([x, y, z, rx, ry]) => { const k = 1.14 * (1 + .2 * storeys), at = drawn(storeys)(0, 5.6, 0)[1]; return [x * k, at + (y - 5.6) * k, z * k, rx * k, ry * k] as const }) : HEALING, { cell: 0, size: 1.3 + .1 * storeys, cards: 230 + 190 * storeys, tints: [new THREE.Color(.09, .27, .15), new THREE.Color(.33, .58, .32)], bare: { value: 0 }, seed: 61, blessed })
export const fell = (m: THREE.Mesh) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.customDepthMaterial?.dispose() }

/** A part that swings or spins by itself. */
export type Swing = Moving & { o: THREE.Object3D; own: number }
export function swinging(kit: Kit, model: string, way: Moving, material: THREE.Material): THREE.Mesh | null {
  if (!kit.has(model, way.j)) return null
  const m = meshOf(kit.build([{ m: model, j: [way.j], at: [-way.at[0], -way.at[1], -way.at[2]] }], { key: `swing:${model}:${way.j}`, ground: false }), material); m.position.set(...way.at); return m
}
/** Every part that moves by itself, a moment later. Swings lean into the wind and spinners never turn back. */
export function sway(list: readonly Swing[], now: number, dt: number, wind: number) {
  for (const w of list) if (w.reach) w.o.rotation[w.axis] = Math.sin(now * w.speed + w.own * 3) * w.reach * D * (.25 + wind); else w.o.rotation[w.axis] -= dt * w.speed * Math.PI * 2 * (w.wind ? .1 + wind * 1.6 : 1)
}

export class GreatTree {
  readonly group = new THREE.Group(); readonly heads: Head[] = []; now = 0
  private readonly crown: THREE.Mesh; private readonly bare = { value: 0 }; private trunk: THREE.Mesh | null = null; private boughs: THREE.Mesh | null = null; private petals: THREE.Mesh | null = null; private readonly swings: Swing[] = []; private readonly holder = new THREE.Group()
  private level = 0; private grown = ''; private fresh = true
  /** The tree after it has outgrown the houses, and how far it has got with growing into its new shape. */
  private tall: { form: number; wood: THREE.Mesh; crown: THREE.Mesh; heads: Head[] } | null = null; private form = -1; private size = 1; private from = 1; private grows = 1; private ring = 1
  private readonly glow = { value: new THREE.Vector2(7.2, 12.5) }
  /** Leaves open up in front of what the player looks at: how much, how far away it is, and how wide. */
  readonly veil = { value: new THREE.Vector3(0, 1, 1) }
  constructor(private readonly o: Leaves & { kit: Kit; relief: Relief; tints: SeasonLook; wall: THREE.Material; thing: THREE.Material }) {
    this.crown = crownOf(o, GREAT, { cell: 0, size: 1.75, cards: 430, tints: o.tints.leaves.great, blessed: o.tints.blessed.great, bare: this.bare, seed: 77 }); this.group.position.set(TREE.x, o.relief.at(TREE.x, TREE.z), TREE.z); this.group.add(this.crown, this.holder)
  }
  /** How tall it will be once it has finished growing. */
  get full() { return heightOf(Math.max(0, this.form)) * (1 + this.stretch) }
  /** How tall it stands right now. */
  get height() { return heightOf(Math.max(0, this.form)) * this.group.scale.x }
  /** How far along a ray it meets the trunk or the leaves of a giant, or comes as near to them as `room`; the young tree is one ball of leaves. */
  meets(ray: THREE.Ray, room = 0): number | null {
    const at = this.group.position, k = this.group.scale.x, o = ray.origin, d = ray.direction; let best: number | null = null
    const ball = (x: number, y: number, z: number, wide: number, tall: number) => { const rx = wide + room, ry = tall + room, ox = (o.x - x) / rx, oy = (o.y - y) / ry, oz = (o.z - z) / rx, dx = d.x / rx, dy = d.y / ry, dz = d.z / rx, a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, e = b * b - a * (ox * ox + oy * oy + oz * oz - 1); if (e < 0) return; const t = (-b - Math.sqrt(e)) / a; if (t > 0 && (best === null || t < best)) best = t }
    if (this.form < 1) { ball(at.x, at.y + 9, at.z, 4.4, 4.4); return best }
    const high = heightOf(this.form) * k; for (const [x, y, z, rx, ry] of this.balls) ball(at.x + x * k, at.y + y * k, at.z + z * k, rx * k * .92, ry * k * .92); for (let y = .08; y < .5; y += .06) ball(at.x, at.y + y * high, at.z, high * .066, high * .066); if (this.moon) { const m = moonAt(this.form); ball(at.x, at.y + (m.y + .75 * m.size) * k, at.z + m.z * k, m.size * k, m.size * k) } return best
  }
  private balls: readonly Cloud[] = []; private moon = false
  /** How much larger than it really is a blessing makes the tree. */
  lush = 1
  /** By how much it has outgrown itself for good. */
  stretch = 0
  /** Where a visitor with wings sits down. */
  get roost() { const [x, y, z] = this.seat, at = this.group.position; return { x: at.x + x, y: at.y + y, z: at.z + z } }
  private seat = roostOf(0)
  /** From one shape into the next. The young tree makes way for a giant that starts at its size. */
  private outgrow(form: number) {
    const o = this.o, before = this.form; this.form = form; if (this.tall) { this.group.remove(this.tall.wood, this.tall.crown); this.tall.wood.geometry.dispose(); fell(this.tall.crown); this.tall = null }
    this.crown.visible = !form; this.seat = roostOf(form); if (!form) return
    const { wood, clouds: own, heads, ivy } = giant(form, o.kit, o.relief, o.direct), high = heightOf(form), base = this.group.position; this.balls = own; this.glow.value.set(base.y + high * .5, base.y + high * .98)
    const crown = crownOf(o, own, { cell: 0, size: 1.75 * (.35 + .65 * high / 32), cards: 3300, tints: o.tints.leaves.great, blessed: o.tints.blessed.great, bare: this.bare, seed: 770 + form, tall: { swing: .16, thin: .56, glow: this.glow, veil: this.veil, more: ivy } }), trunk = meshOf(wood, o.wall); lightWith(trunk, () => this.now); this.group.add(trunk, crown)
    this.tall = { form, wood: trunk, crown, heads }; this.from = before < 0 ? 1 : before ? heightOf(before) / high : 11.6 / high; this.grows = before < 0 ? 1 : 0; this.size = this.from
  }
  /** Shapes of a bough that hold still. */
  private still(id: BoughId, state: number): string[] { const m = 'bough-' + id, moving = MOVES[m as 'bough-swing']?.map(w => w.j) ?? []; return Object.keys(this.o.kit.shapes[m]).filter(j => !moving.includes(j) && (j !== 'more' || state > 1) && !(id === 'moon' && j === 'glow' && state > 1)) }
  /** Follows the levels of the tree and its boughs. */
  sync(g: Glen) {
    const { kit, wall, thing } = this.o
    if (this.form !== g.form) { this.outgrow(g.form); this.grown = '?'; this.level = 0; if (this.trunk) { this.group.remove(this.trunk); this.trunk = null } }
    if (this.level !== g.level && !g.form) {
      this.level = g.level; const joints = ['root', 'glow', ...['l2', 'l3', 'l4', 'l5'].slice(0, g.level - 1)]; if (this.trunk) this.group.remove(this.trunk)
      this.trunk = meshOf(kit.build([{ m: 'greattree', j: joints }], { split: this.o.direct ? 1.7 : .85, key: 'greattree:' + g.level }), wall); lightWith(this.trunk, () => this.now); this.group.add(this.trunk)
    }
    const have = BOUGHS.filter(b => boughLevel(g, b.id) && kit.has('bough-' + b.id)); this.moon = have.some(b => b.id === 'moon'); const now = have.map(b => b.id + boughLevel(g, b.id)).join(); if (now === this.grown) return; this.grown = now
    if (this.boughs) { this.boughs.geometry.dispose(); this.group.remove(this.boughs); this.boughs = null } if (this.petals) { fell(this.petals); this.group.remove(this.petals); this.petals = null } this.holder.clear(); this.swings.length = 0; this.heads.length = 0
    const list: Piece[] = [], at = this.group.position, k = boughScale(g.form), moon = moonAt(g.form), place = (id: BoughId) => id === 'moon' && g.form ? spot(0, moon.y - 12.6 * moon.size, moon.z, 0, moon.size) : spot(0, 0, 0, 0, k); if (this.tall) this.heads.push(...this.tall.heads.map(h => ({ ...h, x: h.x + at.x, y: h.y + at.y, z: h.z + at.z })))
    for (const { id } of have) {
      const m = 'bough-' + id, state = boughLevel(g, id), joints = this.still(id, state); list.push({ g: kit.build([{ m, j: joints }], { split: 1.2, ground: false, key: `${m}:${joints.join('+')}` }), m: place(id) })
      for (const [i, way] of (MOVES[m as 'bough-swing'] ?? []).entries()) if (!i || state > 1) { const o = swinging(kit, m, way, thing); if (o) { o.applyMatrix4(place(id)); this.holder.add(o); this.swings.push({ ...way, o, own: i + 1 }) } }
      if (id === 'moon') this.heads.push(g.form ? { x: at.x, y: at.y + moon.y + .75 * moon.size, z: at.z + moon.z, soft: 1.5 * moon.size, high: true } : { x: at.x, y: at.y + 13.35, z: at.z, soft: 1.5 }); if (id === 'house') this.heads.push({ x: at.x - 2.4 * k, y: at.y + 6 * k, z: at.z + 1.6 * k, soft: .7 * k, high: g.form > 0 })
      if (id === 'blossom') { const pink = [new THREE.Color(.72, .3, .4), g.form ? new THREE.Color(.8, .46, .54) : new THREE.Color(.95, .62, .68)] as const, wide = heightOf(g.form) / 33; this.petals = g.form ? crownOf(this.o, clouds(g.form).slice(0, -2), { cell: 1, size: 1.15 * (.35 + .65 * wide), cards: state > 1 ? 900 : 460, tints: pink, blessed: this.o.tints.blessed.bloom, bare: { value: 0 }, seed: 177, tall: { swing: .16, thin: 1, glow: this.glow, veil: this.veil } }) : crownOf(this.o, GREAT, { cell: 1, size: 1.15, cards: state > 1 ? 260 : 130, tints: pink, blessed: this.o.tints.blessed.bloom, bare: { value: 0 }, seed: 177 }); this.group.add(this.petals) }
    }
    if (list.length) { this.boughs = meshOf(letGo(merged(list)), wall); lightWith(this.boughs, () => this.now); this.group.add(this.boughs) }
  }
  /** The tree wakes with every level: fewer bare twigs, a wider crown. Its rings make all of it a little larger. */
  update(g: Glen, s: { now: number; dt: number; dark: number; wind: number }) {
    const slow = Math.min(1, s.dt * 1.6), late = this.fresh ? 1 : Math.min(1, s.dt * .7), size = .78 + .055 * g.level, want = [.52, .36, .2, .08, 0][g.level - 1], ring = 1 + (g.form ? Math.min(.07, g.rings * .005) : Math.min(.2, g.rings * .012))
    this.now += ((s.dark > .1 ? .75 + .1 * g.level : 0) - this.now) * slow; this.bare.value += (want - this.bare.value) * Math.min(1, s.dt * .7)
    const c = this.crown.scale.x + (size - this.crown.scale.x) * late, r = this.ring += (ring - this.ring) * late; this.fresh = false; this.crown.scale.setScalar(c); this.crown.position.y = (1 - c) * 7.4
    if (this.petals) { const w = g.form ? 1.02 : c * 1.03; this.petals.scale.setScalar(w); this.petals.position.y = g.form ? -.02 * heightOf(g.form) * .6 : (1 - w) * 7.4 }
    if (this.grows < 1) { this.grows = Math.min(1, this.grows + s.dt / 6); const t = this.grows, e = t * t * (3 - 2 * t); this.size = this.from + (1 - this.from) * (e + Math.sin(t * Math.PI * 3) * (1 - t) * .035) } else this.size = 1
    this.group.scale.setScalar(r * this.size * this.lush * (1 + this.stretch))
    sway(this.swings, s.now, s.dt, s.wind)
  }
  dispose() { fell(this.crown); if (this.tall) { this.tall.wood.geometry.dispose(); fell(this.tall.crown) } if (this.petals) fell(this.petals); this.boughs?.geometry.dispose() }
}
