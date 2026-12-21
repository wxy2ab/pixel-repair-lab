// Paratroops: a transport flies over, each soldier jumps with a parachute and lands on the spot the engine picked. The
// engine only says who comes down where and when; everything here is for show.
import * as THREE from 'three'
import type { JointBatch, Pose } from './batches'
import { ENEMIES } from './enemies'
import type { GameEvent } from './engine'
import type { Effects } from './fx'
import type { GateParts } from './gates'

/** Height, seconds and speed of the fly-past, and the size of the ship: it is close to the camera, so it must not fill the view. */
const SKY = 8.5, FLIGHT = 5.2, SPEED = 9, SHIP = .85
interface Jumper { kind: string; x: number; z: number; t: number; dur: number; spin: number; sway: number }
interface Chute { x: number; y: number; z: number; t: number; turn: number; scale: number }
interface Ship { root: THREE.Group; prop: THREE.Object3D | null; x: number; z: number; dx: number; dz: number; t: number }
/** Draws one unit model; returns the height it is drawn with. */
type DrawUnit = (kind: string, x: number, y: number, z: number, heading: number, tilt: number, pose: Pose) => number

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler()
const _white = new THREE.Color(1, 1, 1)

export class AirDrops {
  private jumpers: Jumper[] = []
  private chutes: Chute[] = []
  private ships: Ship[] = []

  constructor(private parts: GateParts, private world: THREE.Object3D) {}

  handle(ev: GameEvent, fx: Effects) {
    if (ev.t === 'dropship') {
      const root = new THREE.Group()
      root.add(this.parts.model(this.parts.has('dropship') ? 'dropship' : 'airship', '#8a5a5a'))
      let prop: THREE.Object3D | null = null
      if (this.parts.has('dropship', 'prop')) {
        prop = this.parts.joint('dropship', 'prop')
        prop.position.set(0, 2, -2.08)
        root.add(prop)
      }
      root.scale.setScalar(SHIP)
      root.rotation.y = Math.atan2(ev.dx, ev.dz)
      this.world.add(root)
      this.ships.push({ root, prop, x: ev.x, z: ev.z, dx: ev.dx, dz: ev.dz, t: 0 })
    } else if (ev.t === 'airdrop') {
      this.jumpers.push({ kind: ev.kind, x: ev.x, z: ev.z, t: 0, dur: ev.dur, spin: Math.random() * 6.28, sway: Math.random() * 6.28 })
    } else if (ev.t === 'landed') {
      // The soldier's own model takes over from here; its parachute settles beside it.
      let best = -1, bestD = 1
      this.jumpers.forEach((j, i) => {
        const d = Math.hypot(j.x - ev.x, j.z - ev.z)
        if (d < bestD) { best = i; bestD = d }
      })
      const j = best >= 0 ? this.jumpers.splice(best, 1)[0] : null
      this.chutes.push({ x: ev.x, y: 1, z: ev.z, t: 0, turn: j?.spin ?? 0, scale: this.chuteSize(ev.kind) })
      fx.burst(ev.x, .12, ev.z, '#a99a7c', 7, 2, { size: .26, additive: false, gravity: 3, life: .5 })
      fx.ring(ev.x, ev.z, .2, .9, '#ffe0a8', .35, .5)
    }
  }
  private chuteSize(kind: string) { return .9 + (ENEMIES[kind]?.scale ?? 1) * .55 }

  /** Draws whoever is in the air, between the crowd's begin and end. */
  draw(dt: number, time: number, fx: Effects, unit: DrawUnit, canopy: JointBatch, shadow: (x: number, z: number, size: number) => void) {
    for (let i = 0; i < this.ships.length; i++) {
      const s = this.ships[i]
      s.t += dt
      if (s.t > FLIGHT) { this.world.remove(s.root); this.ships.splice(i--, 1); continue }
      // Over the landing ground halfway through its flight, and gone past the edge at the end.
      const along = (s.t - FLIGHT * .42) * SPEED
      s.root.position.set(s.x + s.dx * along, SKY + Math.sin(time * 1.4) * .2 + Math.max(0, s.t - FLIGHT * .6) ** 2 * 1.2, s.z + s.dz * along)
      s.root.rotation.z = Math.sin(time * 1.1) * .05
      s.root.scale.setScalar(SHIP * Math.min(1, s.t * 2.5, (FLIGHT - s.t) * 2.5))
      if (s.prop) s.prop.rotation.z = time * 24
      shadow(s.root.position.x, s.root.position.z, 2.6)
      if (Math.random() < dt * 12) fx.particle({ x: s.root.position.x - s.dx * 2.4, y: s.root.position.y + 2.2, z: s.root.position.z - s.dz * 2.4, vy: .4,
        life: 1.2, size: .5, endSize: 1.3, color: '#8a8890', alpha: .35, gravity: 0 }, false)
    }
    for (const j of this.jumpers) {
      j.t = Math.min(j.dur, j.t + dt)
      const k = j.t / j.dur, falls = Math.min(1, k / .18), open = Math.max(0, Math.min(1, (k - .12) / .14))
      // A short free fall, a jerk as the canopy opens, then a steady swing down to the mark.
      const y = SKY - .4 - falls * 1.6 - Math.max(0, k - .18) / .82 * (SKY - 2)
      const swing = Math.sin(time * 2.4 + j.sway) * .16 * open * (1 - k * .5)
      const x = j.x + Math.sin(time * 1.7 + j.sway) * .35 * (1 - k), z = j.z + Math.cos(time * 1.5 + j.sway) * .35 * (1 - k)
      // Legs dangle and kick on the way down.
      const tall = unit(j.kind, x, Math.max(0, y), z, j.spin + time * .4 * (1 - k), swing, [time * 5 + j.sway, .55, 0, -.1])
      const size = this.chuteSize(j.kind)
      if (open > 0) {
        _q.setFromEuler(_e.set(swing * .7, j.spin, swing))
        _m.compose(_p.set(x - swing * tall, Math.max(0, y) + tall * .72, z), _q, _s.set(size * (.35 + .65 * open), size * (1.25 - .25 * open), size * (.35 + .65 * open)))
        canopy.push(_m, _white)
      }
      shadow(j.x, j.z, .5 + k * .7)
      if (Math.random() < dt * 1.2) fx.ring(j.x, j.z, .7, .25, '#ff8a6a', .5, .5, .07)
    }
    for (let i = 0; i < this.chutes.length; i++) {
      const c = this.chutes[i]
      c.t += dt
      if (c.t > 1.1) { this.chutes.splice(i--, 1); continue }
      // The cloth sinks, spreads and blows away.
      const k = c.t / 1.1
      _q.setFromEuler(_e.set(-.5 * k, c.turn, .7 * k))
      _m.compose(_p.set(c.x + k * .5, (1 - k) ** 2 * .7 - .15 * k, c.z - k * .4), _q,
        _s.set(c.scale * (1 + k * .25) * (1 - Math.max(0, k - .7) * 3), c.scale * (1 - k * .8), c.scale * (1 + k * .25) * (1 - Math.max(0, k - .7) * 3)))
      canopy.push(_m, _white)
    }
  }
}
