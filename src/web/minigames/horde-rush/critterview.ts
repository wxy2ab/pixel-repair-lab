// Draws the animals: one draw call for each kind on the map, posed on the graphics card from what each of them is doing.
import * as THREE from 'three'
import { Batch } from './batch'
import { Critters, NATURE, type Beast, type Cover, type Home } from './critters'
import { shades, type Eye } from './crowdview'
import type { Battle, Fx as Event } from './engine'
import { DOT, PUFF, rgb, type Fx } from './fx'
import { WATER_Y, type Land } from './land'
import type { ModelLibrary } from './models'
import { Rng } from './rng'
import { CREATURE, creatureMaterial } from './style'

/** What makes a noise that animals run from, and how far it carries. */
const LOUD: Record<string, number> = { boom: 4, crack: 4, wreck: 5, ruin: 7, wallfall: 4, slam: 6, stomp: 8, blaze: 6, breath: 5, powder: 5, smite: 5, boulder: 6, stone: 6, sweep: 4 }

export class CritterView {
  readonly group = new THREE.Group()
  readonly life: Critters
  private herds = new Map<Beast, Batch>()
  private coats = new Map<string, THREE.Color>()
  private blobs: Batch
  private trash: { dispose(): void }[] = []

  constructor(private battle: Battle, lib: ModelLibrary, private land: Land, private fx: Fx, homes: readonly Home[], cover: readonly Cover[], rim: { value: THREE.Color }) {
    this.life = new Critters(battle.map, land, homes, cover, new Rng(battle.map.spec.seed * 53 + 11))
    for (const { kind } of this.life.all) if (!this.herds.has(kind)) {
      const mat = creatureMaterial(NATURE[kind], rim, land.time), batch = new Batch(lib.body(kind), mat, CREATURE, 8)
      this.trash.push(mat)
      batch.mesh.receiveShadow = true
      batch.mesh.name = kind
      this.herds.set(kind, batch)
      this.group.add(batch.mesh)
    }
    const { batch, trash } = shades(48)
    this.blobs = batch
    this.trash.push(...trash)
    this.group.add(batch.mesh)
  }
  private coat(hex: string) {
    let c = this.coats.get(hex)
    if (!c) this.coats.set(hex, c = new THREE.Color(hex))
    return c
  }

  /** The battle makes a noise. */
  hear(e: Event) { const r = LOUD[e.k]; if (r) this.life.scare(e.x, e.z, Math.max(r, e.r ?? 0)) }

  draw(dt: number, eye: Eye) {
    const { fx, land } = this
    this.life.live(dt, this.battle.crowd)
    for (const b of this.herds.values()) b.begin()
    this.blobs.begin()
    for (const c of this.life.companies) {
      if (!eye.sees(c.x, 1, c.z, c.r + 14)) continue
      for (const a of c.all) {
        const batch = this.herds.get(a.kind)!, n = NATURE[a.kind]
        if (a.fright) {
          a.fright = false
          if (a.kind === 'hen' || a.kind === 'duck' || a.kind === 'bird') for (let k = 0; k < 3; k++) fx.puff(PUFF, a.x, a.y + .4, a.z, DOWN, { life: 1.1, size: .07, vx: (Math.random() - .5) * 1.6, vy: 1.6, vz: (Math.random() - .5) * 1.6, g: 2, drag: 1.6, spin: 4, a: .95 })
        }
        if (!eye.sees(a.x, a.y + .5, a.z, 1.6)) continue
        const o = batch.next() * 4, [P, A, M, L] = batch.data, tone = this.coat(a.coat)
        P[o] = a.x; P[o + 1] = a.y; P[o + 2] = a.z; P[o + 3] = a.yaw
        A[o] = a.phase; A[o + 1] = a.on; A[o + 2] = a.nod; A[o + 3] = a.spread
        // A leap goes up nose first and comes down on the fore feet.
        M[o] = a.bow; M[o + 1] = a.tilt - (n.hop ? Math.sin(a.phase * 2) * .24 * Math.min(1, a.on) : 0); M[o + 2] = a.fan; M[o + 3] = a.low
        L[o] = tone.r; L[o + 1] = tone.g; L[o + 2] = tone.b; L[o + 3] = a.size
        const wet = a.kind === 'duck', floor = wet ? a.y : land.height(a.x, a.z), s = this.blobs.next(), [S, D] = this.blobs.data
        S[s * 4] = a.x + .08; S[s * 4 + 1] = (wet ? WATER_Y : floor) + .05; S[s * 4 + 2] = a.z - .06; S[s * 4 + 3] = n.r * (a.young ? .5 : 1) * 1.3
        D[s] = (wet ? .2 : .36) * Math.max(.35, 1 - (a.y - floor) * .16)
        // A duck that beats its wings or goes under splashes a little.
        if (wet && dt > 0 && (a.act === 'flap' || a.act === 'dive' || (a.act === 'run' && a.fear > 0)) && Math.random() < dt * 14) fx.puff(DOT, a.x + (Math.random() - .5) * .7, a.y + .1, a.z + (Math.random() - .5) * .7, FOAM, { life: .45, size: .09, vx: (Math.random() - .5) * 1.6, vy: 1.5 + Math.random(), vz: (Math.random() - .5) * 1.6, g: 8, a: .85 })
      }
    }
    for (const b of this.herds.values()) b.end()
    this.blobs.end()
  }

  dispose() { for (const b of this.herds.values()) b.dispose(); this.blobs.dispose(); for (const t of this.trash) t.dispose() }
}
const DOWN = rgb('#fffaf0'), FOAM = rgb('#f2fdff')
