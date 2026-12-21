// Where armies come from: cave mouths, burrows, hollow trees, crypts, lakes, landing ships, airships and portals. Each gate
// stands at the start of its roads and shows how a unit comes out of it; the engine only knows that units start there.
import * as THREE from 'three'
import type { Effects } from './fx'
import type { EntranceKind, MapDef } from './types'

/** How a unit is drawn while it comes out: moved by dx, dy, dz, darkened towards black by dark, and drawn at a scale. */
export interface Emergence { dx: number; dy: number; dz: number; dark: number; scale: number; wet: boolean }
export interface GateParts {
  has: (model: string, joint?: string) => boolean
  model: (model: string, color: string) => THREE.Group
  joint: (model: string, joint: string) => THREE.Group
}
interface Gate {
  kind: EntranceKind; x: number; z: number; dx: number; dz: number; fluid?: string
  root: THREE.Group; eyes: THREE.Object3D | null; sway: THREE.Object3D | null; spin: THREE.Object3D | null; craft: THREE.Object3D | null
  seed: number; blink: number; busy: number; puff: number
}

const MODEL: Partial<Record<EntranceKind, string>> = {
  portal: 'portal', cave: 'cave', burrow: 'burrow', tree: 'hollowtree', crypt: 'boneyard', ship: 'landingship', sky: 'dropship',
}
/** Metres of road over which a unit comes out, and how far behind the road's start it is first drawn. */
const REACH: Record<EntranceKind, [reach: number, back: number]> = {
  portal: [.8, .2], cave: [1.5, 1.3], burrow: [1.4, 1.1], tree: [1.3, .9], crypt: [1.5, 1.3], lake: [1.9, 2], ship: [2.2, 2.3], sky: [1.6, 1.9],
}
/** Metres of road over which a big boss comes out: no mouth is wide enough for it, so it climbs out or looms up out of the dark. */
export const COMES_OUT = 3.6
/** An airship waits a little behind the road's start, clear of the units it lets down: its hatch's height and how far back. */
const HATCH = 3.7, HATCH_BACK = 1.7, HATCH_BACK_NEAR = 3.4
const FLUID_SPLASH: Record<string, string> = { lava: '#ff9a3c', swamp: '#a8c46a', ice: '#dff4ff', void: '#b48cff', gold: '#ffd977', mirror: '#cfe8ff',
  toxic: '#a8e05a', sulfur: '#e8d04a', quicksand: '#d8b878' }
const out: Emergence = { dx: 0, dy: 0, dz: 0, dark: 0, scale: 1, wet: false }
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

export class Gates {
  private gates: Gate[] = []
  private byPath = new Map<number, Gate>()

  constructor(map: MapDef, parts: GateParts, world: THREE.Object3D) {
    map.entrances.forEach((e, index) => {
      const root = new THREE.Group()
      const gate: Gate = {
        kind: e.kind, x: e.x, z: e.z, dx: Math.sin(e.rot), dz: Math.cos(e.rot), fluid: e.fluid,
        root, eyes: null, sway: null, spin: null, craft: null, seed: index * 2.7 + e.x, blink: 1 + index, busy: 0, puff: 0,
      }
      root.position.set(e.x, 0, e.z)
      root.rotation.y = e.rot
      const name = MODEL[e.kind]
      if (name) {
        const body = parts.has(name) ? parts.model(name, '#7d6f60') : parts.model('portal', '#8a5cff')
        root.add(body)
        if (e.kind === 'burrow') {
          // The tunnel drops away under the mound: a black floor stands in for the pit.
          const pit = new THREE.Mesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0x120d0a, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -400 }))
          pit.scale.set(1.02, 1, .95)
          pit.position.set(0, .07, -.95)
          root.add(pit)
        }
        if (parts.has(name, 'eyes')) root.add(gate.eyes = parts.joint(name, 'eyes'))
        if (e.kind === 'ship' && parts.has(name, 'sail')) {
          gate.sway = parts.joint(name, 'sail')
          gate.sway.position.set(0, 3.72, -2.95)
          body.add(gate.sway)
          gate.craft = body
        }
        if (e.kind === 'sky') {
          gate.craft = body
          const hang = gate.dz < -.7 ? HATCH_BACK_NEAR : HATCH_BACK
          body.position.set(0, HATCH, -hang)
          // Over the map's near edge it lies broadside, or its hull would hide the road.
          if (gate.dz < -.7) body.rotation.y = Math.PI / 2
          if (parts.has(name, 'prop')) {
            gate.spin = parts.joint(name, 'prop')
            gate.spin.position.set(0, 2, -2.08)
            body.add(gate.spin)
          }
          // Four ropes hang from the hatch to the road.
          const rope = new THREE.MeshLambertMaterial({ color: 0xb59a6a })
          for (const x of [-.9, -.3, .3, .9]) {
            const foot = new THREE.Vector3(x, 0, .25 - Math.abs(x) * .2), top = new THREE.Vector3(x * .22, HATCH, -hang)
            const up = top.clone().sub(foot), length = up.length()
            const line = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, length, 4), rope)
            line.position.copy(foot).addScaledVector(up, .5)
            line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.divideScalar(length))
            root.add(line)
          }
        }
        // The airship hangs in the air and the ship rocks, so neither can leave its shadow in the static shadow map.
        if (e.kind !== 'sky') body.traverse(o => { o.castShadow = o.receiveShadow = true })
      }
      world.add(root)
      this.gates.push(gate)
      for (const path of e.paths) this.byPath.set(path, gate)
    })
    // Hidden routes start in a cave that a wave breaks open.
    for (const cave of map.caves) {
      this.byPath.set(cave.path, {
        kind: 'cave', x: cave.x, z: cave.z, dx: Math.sin(cave.rot), dz: Math.cos(cave.rot), root: new THREE.Group(),
        eyes: null, sway: null, spin: null, craft: null, seed: 0, blink: 9, busy: 0, puff: 0,
      })
    }
  }

  /** How a unit this far along a road is drawn as it comes out, or null once it is on its way. lateral is its place across the
   * road, tall its drawn height. */
  emerge(path: number, dist: number, lateral: number, tall: number, flyer: boolean): Emergence | null {
    const g = this.byPath.get(path)
    if (!g) return null
    const [reach, back] = REACH[g.kind]
    if (dist >= reach) return null
    const k = clamp(dist / reach), left = 1 - k
    out.dx = -g.dx * back * left
    out.dz = -g.dz * back * left
    out.dy = 0
    out.dark = 0
    out.scale = 1
    out.wet = false
    // Gathers a rank towards the middle of a narrow mouth: across the road is (-dz, dx).
    const gather = (f: number) => { out.dx += g.dz * lateral * f * left; out.dz -= g.dx * lateral * f * left }
    switch (g.kind) {
      case 'portal':
        out.scale = .25 + .75 * Math.sqrt(k)
        gather(.5)
        break
      case 'cave': case 'tree': case 'crypt':
        out.dark = left * .85
        gather(.45)
        if (!flyer && g.kind === 'crypt') out.dy = .14 * left
        break
      case 'burrow':
        out.dark = left * .8
        if (!flyer) out.dy = -left * Math.max(1, tall * .9)
        gather(.4)
        break
      case 'lake':
        if (!flyer) out.dy = -(left ** 1.3) * Math.max(.7, tall * .95)
        out.wet = true
        break
      case 'ship': {
        // Along the deck, then down the ramp: its foot lies just before the road's start.
        const behind = back * left - dist
        if (!flyer) out.dy = .72 * clamp((behind + .2) / 1.55)
        gather(.35)
        break
      }
      case 'sky':
        if (!flyer) out.dy = HATCH * .92 * left
        gather(.78)
        break
    }
    return out
  }

  /** The same for a boss: out of water or a burrow it rises to its full height, out of a dark mouth it grows as it comes. */
  emergeBoss(path: number, dist: number, tall: number, flyer: boolean): Emergence | null {
    const g = this.byPath.get(path)
    if (!g || dist >= COMES_OUT) return null
    const k = clamp(dist / COMES_OUT), left = 1 - k, back = REACH[g.kind][1], ease = k * k * (3 - 2 * k)
    out.dx = -g.dx * back * left
    out.dz = -g.dz * back * left
    out.dy = 0
    out.dark = 0
    out.scale = 1
    out.wet = g.kind === 'lake'
    if ((g.kind === 'lake' || g.kind === 'burrow') && !flyer) {
      out.dy = -(left ** 1.4) * tall * .96
      out.dark = left * .45
      return out
    }
    out.scale = .3 + .7 * ease
    if (g.kind === 'cave' || g.kind === 'tree' || g.kind === 'crypt') out.dark = left * .85
    else if (g.kind === 'ship' && !flyer) out.dy = .72 * clamp(left * 1.6)
    else if (g.kind === 'sky' && !flyer) out.dy = HATCH * .8 * left
    return out
  }

  /** Something just came out: the gate stirs. */
  arrive(path: number, fx: Effects, big: boolean) {
    const g = this.byPath.get(path)
    if (!g) return
    g.busy = Math.min(1.5, g.busy + (big ? 1 : .35))
    if (g.puff > 0 && !big) return
    g.puff = .3
    const x = g.x - g.dx * .5, z = g.z - g.dz * .5
    switch (g.kind) {
      case 'portal':
        fx.ring(g.x, g.z, .3, big ? 2.6 : 1.5, '#b48cff', .45, .7)
        fx.burst(g.x, .9, g.z, '#c9a6ff', big ? 18 : 6, 2.4, { size: .22, life: .5, gravity: 0 })
        break
      case 'lake': {
        const color = FLUID_SPLASH[g.fluid ?? ''] ?? '#dff4ff'
        const px = g.x - g.dx * 1.6, pz = g.z - g.dz * 1.6
        fx.burst(px, .15, pz, color, big ? 26 : 9, big ? 4 : 2.6, { size: .2, additive: g.fluid === 'lava', gravity: 9, life: .6 })
        fx.ring(px, pz, .3, big ? 2.6 : 1.5, color, .7, .7)
        break
      }
      case 'burrow': case 'cave':
        fx.burst(x, .25, z, '#8a7358', big ? 20 : 6, big ? 3.5 : 2, { size: .32, additive: false, gravity: 6, life: .7 })
        break
      case 'tree':
        fx.burst(x, 1.2, z, '#8fae5a', big ? 16 : 5, 1.8, { size: .2, additive: false, gravity: 2.5, life: 1 })
        break
      case 'crypt':
        fx.burst(x, .6, z, '#8fe6b0', big ? 18 : 5, 1.6, { size: .28, gravity: -.6, life: .9 })
        break
      case 'ship':
        fx.burst(g.x, .2, g.z, '#c9b28a', big ? 12 : 4, 1.8, { size: .22, additive: false, gravity: 6, life: .5 })
        break
      case 'sky':
        fx.burst(g.x, .15, g.z, '#a99a7c', big ? 20 : 6, 2.6, { size: .32, additive: false, gravity: 3, life: .6 })
        break
    }
  }

  update(dt: number, time: number, fx: Effects) {
    for (const g of this.gates) {
      const t = time + g.seed
      g.busy = Math.max(0, g.busy - dt * .8)
      g.puff -= dt
      if (g.eyes) {
        // Eyes watch from the dark: they blink, and vanish while a crowd pushes past.
        g.blink -= dt
        if (g.blink < -.14) g.blink = 1.2 + Math.random() * 3.5
        g.eyes.visible = g.blink > 0 && g.busy < .6
      }
      if (g.sway) g.sway.rotation.x = Math.sin(t * 1.1) * .09 - .04
      if (g.spin) g.spin.rotation.z = t * 9
      if (g.kind === 'ship' && g.craft) {
        g.craft.rotation.z = Math.sin(t * .9) * .018
        g.craft.position.y = Math.sin(t * 1.3) * .03
      } else if (g.kind === 'sky' && g.craft) {
        g.craft.position.y = HATCH + Math.sin(t * 1.2) * .12
        g.craft.rotation.z = Math.sin(t * .8) * .03
      } else if (g.kind === 'portal' && Math.random() < dt * (5 + g.busy * 14)) {
        const a = Math.random() * Math.PI * 2
        const px = Math.cos(a) * 1.1, py = 1.2 + Math.sin(a) * 1.1
        fx.particle({ x: g.x + g.dz * px, y: Math.max(.1, py), z: g.z - g.dx * px, vx: -g.dz * px * 1.2, vy: (1.2 - py) * 1.2, vz: g.dx * px * 1.2,
          life: .7, size: .2, endSize: .02, color: '#c9a6ff', gravity: 0, drag: 0 })
      } else if (g.kind === 'lake' && Math.random() < dt * (1.4 + g.busy * 6)) {
        // Something stirs under the surface.
        const s = (Math.random() - .5) * 2.4, b = 1.2 + Math.random() * 1.8
        fx.ring(g.x - g.dx * b - g.dz * s, g.z - g.dz * b + g.dx * s, .1, .5 + Math.random() * .5, FLUID_SPLASH[g.fluid ?? ''] ?? '#dff4ff', .9, .45, .06)
      } else if (g.kind === 'crypt' && Math.random() < dt * 2.5) {
        const s = (Math.random() - .5) * 1.4
        fx.particle({ x: g.x + g.dz * s, y: .15, z: g.z - g.dx * s, vx: g.dx * .4, vy: .12, vz: g.dz * .4, life: 1.6, size: .5, endSize: 1.1,
          color: '#9fd8b4', alpha: .28, gravity: 0, drag: .4 }, false)
      }
    }
  }
}
