// The great tree: trunk, crown, the boughs it has been given, and the rings it puts on. The Healing Tree borrows its leaves.
import * as THREE from 'three'
import { boughLevel, type Glen } from '../glen'
import { BOUGHS, type BoughId } from '../works'
import { TREE } from '../world'
import type { SeasonLook } from './daylight'
import { crownGeometry, leafDepth, leafMaterial } from './flora'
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
export function crownOf(o: Leaves, blobs: Blobs, options: { cell: number; size: number; cards: number; tints: readonly [THREE.Color, THREE.Color]; bare: { value: number }; seed: number }) {
  const g = crownGeometry({ cell: options.cell, size: options.size, cards: Math.round(options.cards * o.rich), blobs }, options.seed), m = new THREE.Mesh(g, leafMaterial(o.look, o.atlas, options.cell, options.tints, options.bare, o.direct, true)); (m.material as THREE.Material).shadowSide = THREE.DoubleSide
  m.customDepthMaterial = leafDepth(o.look, o.atlas, options.cell, options.bare); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; return m
}
/** The Healing Tree keeps its mint-green leaves all year round. */
export const healingCrown = (o: Leaves) => crownOf(o, HEALING, { cell: 0, size: 1.3, cards: 230, tints: [new THREE.Color(.09, .27, .15), new THREE.Color(.33, .58, .32)], bare: { value: 0 }, seed: 61 })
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
  constructor(private readonly o: Leaves & { kit: Kit; relief: Relief; tints: SeasonLook; wall: THREE.Material; thing: THREE.Material }) {
    this.crown = crownOf(o, GREAT, { cell: 0, size: 1.75, cards: 430, tints: o.tints.leaves.great, bare: this.bare, seed: 77 }); this.group.position.set(TREE.x, o.relief.at(TREE.x, TREE.z), TREE.z); this.group.add(this.crown, this.holder)
  }
  /** Shapes of a bough that hold still. */
  private still(id: BoughId, state: number): string[] { const m = 'bough-' + id, moving = MOVES[m as 'bough-swing']?.map(w => w.j) ?? []; return Object.keys(this.o.kit.shapes[m]).filter(j => !moving.includes(j) && (j !== 'more' || state > 1) && !(id === 'moon' && j === 'glow' && state > 1)) }
  /** Follows the levels of the tree and its boughs. */
  sync(g: Glen) {
    const { kit, wall, thing } = this.o
    if (this.level !== g.level) {
      this.level = g.level; const joints = ['root', 'glow', ...['l2', 'l3', 'l4', 'l5'].slice(0, g.level - 1)]; if (this.trunk) this.group.remove(this.trunk)
      this.trunk = meshOf(kit.build([{ m: 'greattree', j: joints }], { split: this.o.direct ? 1.7 : .85, key: 'greattree:' + g.level }), wall); lightWith(this.trunk, () => this.now); this.group.add(this.trunk)
    }
    const have = BOUGHS.filter(b => boughLevel(g, b.id) && kit.has('bough-' + b.id)), now = have.map(b => b.id + boughLevel(g, b.id)).join(); if (now === this.grown) return; this.grown = now
    if (this.boughs) { this.boughs.geometry.dispose(); this.group.remove(this.boughs); this.boughs = null } if (this.petals) { fell(this.petals); this.group.remove(this.petals); this.petals = null } this.holder.clear(); this.swings.length = 0; this.heads.length = 0
    const list: Piece[] = [], at = this.group.position
    for (const { id } of have) {
      const m = 'bough-' + id, state = boughLevel(g, id), joints = this.still(id, state); list.push({ g: kit.build([{ m, j: joints }], { split: 1.2, ground: false, key: `${m}:${joints.join('+')}` }), m: spot(0, 0, 0) })
      for (const [i, way] of (MOVES[m as 'bough-swing'] ?? []).entries()) if (!i || state > 1) { const o = swinging(kit, m, way, thing); if (o) { this.holder.add(o); this.swings.push({ ...way, o, own: i + 1 }) } }
      if (id === 'moon') this.heads.push({ x: at.x, y: at.y + 13.35, z: at.z, soft: 1.5 }); if (id === 'house') this.heads.push({ x: at.x - 2.4, y: at.y + 6, z: at.z + 1.6, soft: .7 })
      if (id === 'blossom') { this.petals = crownOf(this.o, GREAT, { cell: 1, size: 1.15, cards: state > 1 ? 260 : 130, tints: [new THREE.Color(.72, .3, .4), new THREE.Color(.95, .62, .68)], bare: { value: 0 }, seed: 177 }); this.group.add(this.petals) }
    }
    if (list.length) { this.boughs = meshOf(merged(list), wall); lightWith(this.boughs, () => this.now); this.group.add(this.boughs) }
  }
  /** The tree wakes with every level: fewer bare twigs, a wider crown. Its rings make all of it a little larger. */
  update(g: Glen, s: { now: number; dt: number; dark: number; wind: number }) {
    const slow = Math.min(1, s.dt * 1.6), late = this.fresh ? 1 : Math.min(1, s.dt * .7), size = .78 + .055 * g.level, want = [.52, .36, .2, .08, 0][g.level - 1], ring = 1 + Math.min(.2, g.rings * .012)
    this.now += ((s.dark > .1 ? .75 + .1 * g.level : 0) - this.now) * slow; this.bare.value += (want - this.bare.value) * Math.min(1, s.dt * .7)
    const c = this.crown.scale.x + (size - this.crown.scale.x) * late, r = this.group.scale.x + (ring - this.group.scale.x) * late; this.fresh = false; this.crown.scale.setScalar(c); this.crown.position.y = (1 - c) * 7.4; this.group.scale.setScalar(r)
    if (this.petals) { this.petals.scale.setScalar(c * 1.03); this.petals.position.y = (1 - c * 1.03) * 7.4 }
    sway(this.swings, s.now, s.dt, s.wind)
  }
  dispose() { fell(this.crown); if (this.petals) fell(this.petals); this.boughs?.geometry.dispose() }
}
