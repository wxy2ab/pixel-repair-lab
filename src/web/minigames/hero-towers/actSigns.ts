// What the field itself shows of the acts: an arrow over every tower the host on the road shrugs off, that host's colour under
// the feet of its troops, and the sparks that gather round a tower until its war order is ready.
import * as THREE from 'three'
import { Batch } from './batches'
import type { Enemy, Engine, GameEvent, Tower } from './engine'
import type { Effects } from './fx'
import { HOSTS, standing } from './hosts'
import { TOWERS } from './towers'
import { WAR_ORDERS } from './warOrders'

export type ActEvent = Extract<GameEvent, { t: 'order' | 'drill' }>
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _dark = new THREE.Color('#1a0d10')
const SPARKS = 8
const DOWN = '#ff7d6b', UP = '#93f0b4', FIT = '#ffd45e'

export class ActSigns {
  words: ((ev: ActEvent) => string) | null = null
  private arrows: Batch
  private feet: Batch
  private sparks: Batch
  private spoke = 0
  private time = 0
  constructor(private engine: Engine, parent: THREE.Object3D, private fx: Effects) {
    const arrow = new THREE.Shape([[0, -.56], [.5, 0], [.2, 0], [.2, .44], [-.2, .44], [-.2, 0], [-.5, 0]].map(([x, y]) => new THREE.Vector2(x, y)))
    this.arrows = new Batch(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, transparent: true, side: THREE.DoubleSide }), parent, 32)
    this.arrows.mesh.renderOrder = 22
    this.feet = new Batch(new THREE.RingGeometry(.36, .52, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .62, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -90 }), parent, 96)
    this.sparks = new Batch(new THREE.OctahedronGeometry(.1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), parent, 64)
  }

  begin(dt: number) {
    this.time += dt
    this.feet.begin()
  }
  /** The colours of its host under an enemy, as wide as its shadow. */
  troop(e: Enemy, x: number, z: number, wide: number) {
    if (!e.host) return
    const size = Math.max(.55, wide * .92)
    _m.compose(_v.set(x, .05, z), _q.identity(), _s.set(size, 1, size))
    this.feet.push(_m, _c.set(HOSTS[e.host].color))
  }

  /** `top` gives the height of a tower's roof in the world, and `wide` how broad its foot is. */
  update(camera: THREE.Camera, shape: (t: Tower) => { top: number; wide: number }) {
    this.feet.end()
    const e = this.engine, act = e.level.acts?.[e.act()], calm = !!e.truce || e.phase === 'prep', over = e.phase === 'won' || e.phase === 'lost'
    this.arrows.begin()
    this.sparks.begin()
    for (const t of e.towers) {
      if (!t || t.neutral || over) continue
      const how = act && standing(act.host, t.kind), fit = t.fitted >= 0 && t.fitted === e.act(), { top, wide } = shape(t)
      // During the change of guard every tower says whether it will serve. In battle only those that do not, and those made to measure.
      if (how === 'blunt' || (how === 'answer' && (calm || fit))) {
        const up = how === 'answer', y = top + .75 + (calm ? Math.sin(this.time * 3 + t.id) * .1 : 0), size = calm ? .92 : .66
        _q.copy(camera.quaternion)
        if (up) _q.multiply(TURN)
        for (const [grow, color] of [[1.42, _dark], [1, _c.set(fit ? FIT : up ? UP : DOWN)]] as const) {
          _m.compose(_v.set(t.x, y, t.z), _q, _s.setScalar(size * grow))
          this.arrows.push(_m, color)
        }
      }
      const left = e.drums?.get(t.kind)
      if (left === undefined || t.buildT > 0) continue
      const lit = Math.floor((1 - left / WAR_ORDERS[t.kind].cd) * SPARKS + 1e-6), ready = left <= 0, r = 1.32 * wide
      for (let i = 0; i < SPARKS; i++) {
        const on = i < lit, a = i / SPARKS * Math.PI * 2 + (ready ? this.time * 1.7 : 0)
        const size = on ? ready ? 1.45 + Math.sin(this.time * 7 + i) * .25 : 1.1 : .55
        _m.compose(_v.set(t.x + Math.cos(a) * r, ready ? .42 + Math.sin(this.time * 3 + i * 1.6) * .16 : .2, t.z + Math.sin(a) * r), _q.identity(), _s.setScalar(size))
        this.sparks.push(_m, on ? _c.set(TOWERS[t.kind].color).lerp(WHITE, ready ? .35 : .1) : _c.set('#4a4f63'))
      }
    }
    this.arrows.end()
    this.sparks.end()
  }

  event(ev: Extract<GameEvent, { t: 'truce' | 'order' | 'drill' }>, tower?: { top: number; wide: number }) {
    const fx = this.fx, { vfx } = fx
    if (ev.t === 'truce') {
      // The new host raises its colours where it will come from.
      const { color } = HOSTS[ev.host]
      for (const path of this.engine.paths) {
        const [p] = path.pts, x = p.x, z = p.z
        for (const wait of [0, .35, .7]) vfx.after(wait, () => fx.ring(x, z, .5, 4.6, color, 1.1, .9))
        vfx.rise(x, z, 2, color, 26)
        vfx.after(.3, () => vfx.spell(x, 1.6, z, color, 2.6))
      }
    } else if (ev.t === 'order') {
      const { color } = TOWERS[ev.kind], { top, wide } = tower ?? { top: 3, wide: 1.2 }
      fx.ring(ev.x, ev.z, .6, 4.4, color, .7, .95)
      fx.ring(ev.x, ev.z, .4, 2.6, '#fff4d0', .4, .9)
      vfx.coil(ev.x, ev.z, 1.45 * wide, top + 1.2, color, '#fff4d0', .8, 2, .24)
      vfx.rise(ev.x, ev.z, 1.5 * wide, color, 22)
      vfx.after(.16, () => vfx.spell(ev.x, top + .2, ev.z, color, 2.6))
      const word = this.words?.(ev)
      if (word) fx.text(word, ev.x, top + 1.7, ev.z, 'ht-order-word', 1.5)
    } else {
      const { color } = HOSTS[ev.host]
      if (ev.way === 'hide') {
        // The blow rings off a raised shield.
        fx.ring(ev.x, ev.z, .2, .85, color, .24, .85, ev.y)
        fx.burst(ev.x, ev.y, ev.z, '#fff2cf', 3, 3, { size: .1, life: .2, gravity: 8 })
      } else fx.burst(ev.x, ev.y, ev.z, color, 5, 2.4, { size: .2, life: .32, gravity: 0, additive: false })
      if (this.time < this.spoke) return
      this.spoke = this.time + 1.6
      const word = this.words?.(ev)
      if (word) fx.text(word, ev.x, ev.y + .9, ev.z, 'ht-trick', .8)
    }
  }
}
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)
const WHITE = new THREE.Color(1, 1, 1)
