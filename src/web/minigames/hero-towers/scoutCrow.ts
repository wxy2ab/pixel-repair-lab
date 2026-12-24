// The enemy strategist's crow (Engine.scout): it comes in from the enemy's end of the road, circles the tower the player leans
// on, takes a good look and carries the news home. That is why the next wave brings the right troops.
import * as THREE from 'three'
import type { Effects } from './fx'
import type { GateParts } from './gates'

/** Seconds it needs to get there, to look and to get away; how high and how wide it circles. */
const COME = 1.5, LOOK = 2.9, GO = 1.7, HIGH = 4.7, WIDE = 1.75, SIZE = 3.4
interface Flight { root: THREE.Group; wings: [THREE.Object3D, THREE.Object3D]; fromX: number; fromZ: number; x: number; z: number; t: number; start: number; gold: number; looked: number }

export class ScoutCrow {
  private flights: Flight[] = []
  constructor(private readonly parts: GateParts, private readonly world: THREE.Object3D) {}

  send(to: { x: number; z: number; gold: number }, from: { x: number; z: number }) {
    if (!this.parts.has('crow', 'body')) return
    const root = new THREE.Group(), wing = (side: number) => {
      const hinge = this.parts.joint('crow', 'wing')
      hinge.position.set(.06 * side, .03, 0)
      hinge.scale.x = side
      root.add(hinge)
      return hinge
    }
    root.add(this.parts.joint('crow', 'body'))
    root.scale.setScalar(SIZE)
    this.world.add(root)
    this.flights.push({ root, wings: [wing(1), wing(-1)], fromX: from.x, fromZ: from.z, x: to.x, z: to.z, t: 0, start: Math.atan2(from.x - to.x, from.z - to.z), gold: to.gold, looked: 0 })
  }

  private at(f: Flight, t: number, out: THREE.Vector3) {
    const enterX = f.x + Math.sin(f.start) * WIDE, enterZ = f.z + Math.cos(f.start) * WIDE
    if (t < COME) {
      const k = 1 - (1 - t / COME) ** 2
      return out.set(f.fromX + (enterX - f.fromX) * k, HIGH + 2.4 * (1 - k), f.fromZ + (enterZ - f.fromZ) * k)
    }
    const turn = f.start + Math.min(1, (t - COME) / LOOK) * Math.PI * 4
    const x = f.x + Math.sin(turn) * WIDE, z = f.z + Math.cos(turn) * WIDE
    if (t < COME + LOOK) return out.set(x, HIGH + Math.sin((t - COME) * 2.2) * .25, z)
    const k = ((t - COME - LOOK) / GO) ** 1.6
    return out.set(x + (f.fromX - x) * k, HIGH + 4.5 * k, z + (f.fromZ - z) * k)
  }

  update(dt: number, time: number, fx: Effects) {
    for (let i = 0; i < this.flights.length; i++) {
      const f = this.flights[i]
      f.t += dt
      if (f.t >= COME + LOOK + GO) { this.world.remove(f.root); this.flights.splice(i--, 1); continue }
      const at = this.at(f, f.t, f.root.position), ahead = this.at(f, f.t + .06, _ahead)
      const dx = ahead.x - at.x, dz = ahead.z - at.z
      const circling = f.t > COME && f.t < COME + LOOK
      f.root.rotation.set(-Math.atan2(ahead.y - at.y, Math.hypot(dx, dz) || 1) * .8, Math.atan2(dx, dz), circling ? -.42 : 0, 'YXZ')
      // It glides while it looks and rows hard on the way.
      const flap = Math.sin(time * (circling ? 7 : 15)) * (circling ? .28 : .75)
      f.wings[0].rotation.z = flap
      f.wings[1].rotation.z = -flap
      const looks = Math.floor(Math.max(0, f.t - COME) / .95) + 1
      if (circling && looks > f.looked) {
        f.looked = looks
        fx.ring(f.x, f.z, 1.9, .5, f.gold ? '#ffd166' : '#ff5a72', .6, .8)
        if (f.gold && looks === 2) {
          // Nothing worth reporting: the strategist gives up a purse, and the crow lets it fall.
          fx.sprite('coins', f.x, .6, f.z, 2.8)
          fx.text('+' + f.gold, f.x, 3, f.z, 'ht-gold ht-big', 1.8)
        }
      }
      if (!fx.reduced && Math.random() < dt * 3) fx.particle({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - .5) * .6, vy: -.5, vz: (Math.random() - .5) * .6, life: 1.3, size: .2, endSize: .12, color: '#2c2b3a', gravity: .5 }, false)
    }
  }
}
const _ahead = new THREE.Vector3()
