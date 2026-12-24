// The big fliers: winged dragons that leave their nest, breathe on the target and come home, and the long loongs that
// circle their palace. The simulation only knows launch and impact; the flight in between is staged here.
import * as THREE from 'three'
import type { Effects } from './fx'
import type { Dye, Kit } from './kit'
import { ELEMENT, type Spectacle, type Tail } from './vfx'
import { dragonFin, type Award } from './wardrobe'
import type { School } from './types'

type RGB = readonly [number, number, number]
export const BREATH: Record<string, RGB> = { wyvern: [.42, .72, 1], frost: [.72, .95, 1], black: [.72, .3, 1], drake: [1, .5, .14], bone: [.45, 1, .4], loong: [.5, .85, 1], emperor: [1, .45, .12],
  spark: [.5, .82, 1], ember: [1, .5, .15], bolt: [.55, .85, 1], flame: [1, .5, .15], meteor: [1, .5, .15] }
const V = () => new THREE.Vector3()
const _a = V(), _b = V(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _zero = V(), _q = new THREE.Quaternion(), _s = V()

function bezier(out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number) {
  const u = 1 - t
  return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t)
}
const shadeGeometry = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2)
const shadeMaterial = () => new THREE.MeshBasicMaterial({ color: '#0a0c16', transparent: true, opacity: .3, depthWrite: false })

export class Flyer {
  readonly group = new THREE.Group()
  private readonly body: THREE.Mesh; private readonly wings: [THREE.Mesh, THREE.Mesh]
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly seat = V(); private readonly at = V(); private readonly last = V()
  private readonly from = V(); private readonly b = V(); private readonly c = V(); private readonly aim = V(); private readonly home = V(); private readonly turn = V()
  private launched = -99; private flight = 1; private away = 2.4
  private bank = 0; private yaw: number; private readonly rest: number
  private readonly phase = Math.random() * 9
  private readonly look: string

  private wake: Tail | null = null
  constructor(kit: Kit, private readonly spec: { m: string; dye: Dye; s: number; seat: readonly [number, number, number]; wing: readonly [number, number, number] }, private readonly x: number, private readonly z: number, side: number, look: string, material: THREE.Material, private readonly livery?: Award) {
    this.look = look
    const key = spec.m + spec.dye
    this.body = new THREE.Mesh(kit.build([{ m: spec.m, j: ['body'], dye: spec.dye }, ...dragonFin(livery, spec.m)], key + 'body' + (livery?.id ?? '')), material)
    const wing = kit.build([{ m: spec.m, j: ['wing'], dye: spec.dye }], key + 'wing'), left = kit.build([{ m: spec.m, j: ['wing'], dye: spec.dye, s: [-1, 1, 1] }], key + 'left')
    this.wings = [new THREE.Mesh(wing, material), new THREE.Mesh(left, material)]
    this.wings[0].position.set(spec.wing[0], spec.wing[1], spec.wing[2]); this.wings[1].position.set(-spec.wing[0], spec.wing[1], spec.wing[2])
    this.body.add(...this.wings); this.body.scale.setScalar(spec.s)
    this.body.castShadow = true
    this.shade = new THREE.Mesh(shadeGeometry, shadeMaterial()); this.shade.renderOrder = 3
    this.group.add(this.body, this.shade)
    this.seat.set(x + spec.seat[0], spec.seat[1], z + spec.seat[2]); this.at.copy(this.seat); this.last.copy(this.seat)
    this.rest = side ? -.7 : .7; this.yaw = this.rest
  }
  /** A higher nest carries a bigger dragon. */
  grow(k: number, lift: number, kit: Kit, rank: number, school?: School) {
    const { s, seat, m, dye } = this.spec
    if (rank >= 2) this.body.geometry = kit.build([{ m, dye, j:['body'] }, ...dragonFin(this.livery, m, rank, school, this.rest < 0)],
      m + dye + 'body' + (this.livery?.id ?? '') + rank + (school ?? ''))
    this.body.scale.setScalar(s * (1 + (k - 1) * 1.6))
    this.seat.set(this.x + seat[0] * k, seat[1] * k + lift, this.z + seat[2] * k)
  }
  launch(now: number, x: number, z: number, flight: number, cooldown: number) {
    this.launched = now; this.flight = flight; this.away = Math.min(3.4, Math.max(1.8, cooldown * .5))
    this.from.copy(this.at)
    const dx = x - this.from.x, dz = z - this.from.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d
    this.aim.set(x - ux * 2.4, 4.4, z - uz * 2.4)
    this.b.set(this.from.x + dx * .22 - uz * 3, 9, this.from.z + dz * .22 + ux * 3)
    this.c.set(x - ux * 9, 7, z - uz * 9)
    this.home.set(x + ux * 11, 9.5, z + uz * 11)
    this.turn.set(this.seat.x + dx * .45 + uz * 11, 9, this.seat.z + dz * .45 - ux * 11)
  }
  update(now: number, dt: number, fx: Effects, vfx: Spectacle) {
    const t = now - this.launched
    let flying = true
    if (t < this.flight) {
      bezier(this.at, this.from, this.b, this.c, this.aim, (t / this.flight) ** .85)
      if (t > this.flight - .3) this.breathe(fx, vfx, dt)
    } else if (t < this.flight + this.away) bezier(this.at, this.aim, this.home, this.turn, this.seat, (t - this.flight) / this.away)
    else { this.at.copy(this.seat); flying = false }
    _a.subVectors(this.at, this.last)
    const speed = _a.length() / Math.max(dt, .001), want = flying && speed > .5 ? Math.atan2(_a.x, _a.z) : this.rest
    if (dt > 0 && flying && speed > 14 && !vfx.calm) {
      const { x, y, z } = this.at, element = this.livery?.element ?? ELEMENT[this.look]
      this.wake ??= vfx.tail(this.last.x, this.last.y, this.last.z, element, this.livery?.cut ? .87 : .46)
      this.wake?.to(x, y, z, dt)
      if (this.livery?.cut) vfx.shed(x, y, z, element, dt * 13, .63)
    } else if (dt > 0 || vfx.calm) {
      this.wake?.end()
      this.wake = null
    }
    let turn = want - this.yaw
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2
    const step = turn * Math.min(1, dt * (flying ? 11 : 4))
    this.yaw += step
    this.bank += ((flying ? Math.max(-.9, Math.min(.9, -step / Math.max(dt, .001) * .28)) : 0) - this.bank) * Math.min(1, dt * 6)
    const pitch = flying ? Math.max(-.6, Math.min(.6, -_a.y / Math.max(.001, _a.length()) * .7)) : 0
    this.body.position.copy(this.at)
    if (!flying) this.body.position.y += Math.sin(now * 1.8 + this.phase) * .05
    this.body.rotation.set(pitch, this.yaw, this.bank, 'YXZ')
    const flap = flying ? Math.sin(now * (t < this.flight * .5 || t > this.flight ? 11 : 6) + this.phase) * .62 + .12 : -.18 + Math.sin(now * 1.8 + this.phase) * .05
    this.wings[0].rotation.z = flap; this.wings[1].rotation.z = -flap
    const fold = flying ? 1 : .62
    this.wings[0].scale.x += (fold - this.wings[0].scale.x) * Math.min(1, dt * 8); this.wings[1].scale.x = this.wings[0].scale.x
    this.shade.visible = flying
    this.shade.position.set(this.at.x + this.at.y * .35, .08, this.at.z + this.at.y * .2)
    const wide = this.body.scale.x * (this.body.scale.x > 1.5 ? .55 : 1.3)
    this.shade.scale.set(wide * 1.3, 1, wide * .7); this.shade.rotation.y = this.yaw
    this.last.copy(this.at)
  }
  private breathe(fx: Effects, vfx: Spectacle, dt: number) {
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), x = this.at.x + sin * 1.3, y = this.at.y + .1, z = this.at.z + cos * 1.3, tx = this.aim.x + sin * 2.6, tz = this.aim.z + cos * 2.6
    if (vfx.calm) fx.stream(x, y, z, tx, .4, tz, dt * 170, BREATH[this.look], 1.5, .28, 1.2); else vfx.breath(x, y, z, tx, .4, tz, ELEMENT[this.look], dt * 190, 1, .16)
  }
  dispose() { this.wake?.end(); this.shade.material.dispose() }
}

const LINKS = 15
/** A long dragon whose body follows wherever its head has been. */
export class Loong {
  readonly group = new THREE.Group()
  private readonly head: THREE.Mesh; private readonly tail: THREE.Mesh; private readonly links: THREE.InstancedMesh; private readonly legs: THREE.InstancedMesh
  private readonly shade: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly trail: THREE.Vector3[] = []
  private readonly at = V(); private readonly from = V(); private readonly b = V(); private readonly c = V(); private readonly aim = V(); private readonly home = V(); private readonly turn = V()
  private launched = -99; private flight = 1; private readonly away = 4.2
  private sweep: { x: number; from: number; to: number; seconds: number } | null = null
  over = false

  constructor(kit: Kit, dye: Dye, private readonly size: number, private readonly nest: { x: number; z: number } | null, private readonly look: string, material: THREE.Material, private readonly livery?: Award) {
    const key = 'loong' + dye
    this.head = new THREE.Mesh(kit.build([{ m: 'loong', j: ['head'], dye }, ...dragonFin(livery, 'loong')], key + 'head' + (livery?.id ?? '')), material)
    this.tail = new THREE.Mesh(kit.build([{ m: 'loong', j: ['tail'], dye }], key + 'tail'), material)
    this.links = new THREE.InstancedMesh(kit.build([{ m: 'loong', j: ['seg'], dye }], key + 'seg'), material, LINKS)
    this.legs = new THREE.InstancedMesh(kit.build([{ m: 'loong', j: ['leg'], dye }], key + 'leg'), material, LINKS)
    this.shade = new THREE.InstancedMesh(shadeGeometry, shadeMaterial(), LINKS); this.shade.renderOrder = 3
    // Links lie over each other: the first one to darken a spot keeps the rest from darkening it again.
    Object.assign(this.shade.material, { depthWrite: true, depthFunc: THREE.LessDepth })
    for (const mesh of [this.head, this.tail, this.links, this.legs]) { mesh.castShadow = true; mesh.frustumCulled = false }
    this.shade.frustumCulled = false
    this.group.add(this.head, this.tail, this.links, this.legs, this.shade)
    if (nest) { this.orbit(0, this.at); for (let k = 80; k >= 0; k--) this.trail.push(this.orbit(-k * .06, V())) }
  }
  /** Crosses the whole field from top to bottom once, as a summon. */
  static crossing(kit: Kit, dye: Dye, look: string, material: THREE.Material, now: number, x: number, y: number, livery?: Award) {
    const loong = new Loong(kit, dye, 1.75, null, look, material, livery)
    // The six strikes land between 1.1 and 2 seconds after the call, 4.4 metres apart.
    loong.launched = now; loong.sweep = { x, from: y - 11 - 26 * 1.0, to: y + 11 + 40, seconds: 3.1 }
    loong.at.set(x, 5.4, loong.sweep.from)
    for (let k = 60; k >= 0; k--) loong.trail.push(new THREE.Vector3(x, 5.4, loong.sweep.from - k * .5))
    return loong
  }
  grow(kit: Kit, rank: number, school?: School) {
    if (rank < 2) return
    const red = this.look === 'emperor', dye = red ? 'crimson' : 'none'
    this.head.geometry = kit.build([{ m:'loong', dye, j:['head'] }, ...dragonFin(this.livery,'loong',rank,school,red)],
      'loonghead' + dye + (this.livery?.id ?? '') + rank + (school ?? ''))
  }
  private orbit(now: number, out: THREE.Vector3) {
    const a = now * .95
    return out.set(this.nest!.x + Math.cos(a) * 3.1, 5.2 + Math.sin(now * 1.3) * .7, this.nest!.z + Math.sin(a) * 2.9)
  }
  launch(now: number, x: number, z: number, flight: number) {
    this.launched = now; this.flight = flight
    this.from.copy(this.at)
    const dx = x - this.from.x, dz = z - this.from.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d
    this.aim.set(x - ux * 2.5, 4.6, z - uz * 2.5)
    this.b.set(this.from.x + dx * .3 - uz * 9, 9, this.from.z + dz * .3 + ux * 9); this.c.set(x - ux * 10 + uz * 6, 8, z - uz * 10 - ux * 6)
    this.home.set(x + ux * 12, 9, z + uz * 12)
    this.orbit(now + flight + this.away, _b)
    this.turn.set(_b.x + dx * .3 + uz * 12, 9, _b.z + dz * .3 - ux * 12)
  }
  update(now: number, dt: number, fx: Effects, vfx: Spectacle) {
    const t = now - this.launched, tone = BREATH[this.look]
    const breathe = (x: number, y: number, z: number, tx: number, tz: number, n: number, wide: number) => {
      if (vfx.calm) fx.stream(x, y, z, tx, .3, tz, dt * n, tone, 2, .3, wide); else vfx.breath(x, y, z, tx, .3, tz, ELEMENT[this.look], dt * n, 1.5, wide * .1)
    }
    if (this.sweep) {
      const k = t / this.sweep.seconds
      if (k >= 1) { this.over = true; this.group.visible = false; return }
      const z = this.sweep.from + 26 * Math.min(t, 9)
      this.at.set(this.sweep.x + Math.sin(z * .18) * 2.2, 5.6 + Math.sin(t * 5) * .5, z)
      if (z > -6 && z < 54) breathe(this.at.x, this.at.y - .4, this.at.z + 2.6, this.sweep.x, this.at.z + 5.5, vfx.calm ? 420 : 210, 3)
    } else if (t < this.flight) {
      bezier(this.at, this.from, this.b, this.c, this.aim, (t / this.flight) ** .9)
      if (t > this.flight - .4) breathe(this.at.x, this.at.y - .2, this.at.z, this.aim.x + (this.aim.x - this.c.x) * .22, this.aim.z + (this.aim.z - this.c.z) * .22, vfx.calm ? 300 : 200, 2.2)
    } else if (t < this.flight + this.away) { this.orbit(this.launched + this.flight + this.away, _b); bezier(this.at, this.aim, this.home, this.turn, _b, (t - this.flight) / this.away) }
    else this.orbit(now, this.at)
    if (this.livery && dt > 0 && !vfx.calm) vfx.shed(this.at.x, this.at.y, this.at.z, this.livery.element, dt * 22, 1)
    const front = this.trail[this.trail.length - 1]
    if (!front || front.distanceTo(this.at) > .12) { this.trail.push(this.at.clone()); if (this.trail.length > 400) this.trail.splice(0, 100) }
    this.string(now)
  }
  /** Threads the body along the path of the head. */
  private string(now: number) {
    const gap = .92 * this.size
    let k = this.trail.length - 1, walked = 0
    const here = _a.copy(this.at), before = V().copy(this.at), direction = V().set(0, 0, 1)
    const place = (mesh: THREE.Object3D | null, index: number, girth: number) => {
      direction.subVectors(before, here)
      if (direction.lengthSq() < 1e-6) direction.set(0, 0, 1)
      _m.lookAt(direction, _zero, _up); _q.setFromRotationMatrix(_m); _s.set(this.size * girth, this.size * girth, this.size)
      if (mesh) { mesh.position.copy(here); mesh.quaternion.copy(_q); mesh.scale.setScalar(this.size * girth); return }
      _m.compose(here, _q, _s)
      const leg = index === 3 || index === 10
      this.links.setMatrixAt(index, leg ? NOWHERE : _m); this.legs.setMatrixAt(index, leg ? _m : NOWHERE)
      _m.makeScale(this.size * .75, 1, this.size * .6).setPosition(here.x + here.y * .35, .08, here.z + here.y * .2)
      this.shade.setMatrixAt(index, _m)
    }
    const next = (distance: number) => {
      before.copy(here)
      while (k > 0) {
        const step = here.distanceTo(this.trail[k])
        if (walked + step >= distance) { here.lerp(this.trail[k], (distance - walked) / step); walked = 0; return }
        walked += step; here.copy(this.trail[k]); k--
      }
      walked = 0
    }
    next(gap * .5); place(this.head, 0, 1.12)
    this.head.position.copy(this.at)
    next(gap * .55)
    for (let i = 0; i < LINKS; i++) { next(gap); place(null, i, (i < 2 ? .84 + i * .08 : 1 - Math.max(0, i - 7) * .055) * (1 + Math.sin(now * 4 - i * .7) * .02)) }
    next(gap); place(this.tail, 0, .6)
    this.links.instanceMatrix.needsUpdate = this.legs.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true
  }
  dispose() { this.links.dispose(); this.legs.dispose(); this.shade.dispose(); this.shade.material.dispose() }
}
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0)
