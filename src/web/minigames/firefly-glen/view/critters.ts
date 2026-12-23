// Animals and visitors. They have no part in the simulation: they wander, sleep and get in the way.
import * as THREE from 'three'
import { SEA } from '../coast'
import { LANDING, type Guest } from '../glen'
import type { GuestId } from '../words'
import { POND } from '../isles'
import { dice, river, SQUARE, TREE, type LandId, type XZ } from '../world'
import type { Kit, Paint } from './kit'
import type { Relief } from './maps'
import type { Limb, Puppet, Puppets } from './puppets'
import { Route, type Rock } from './routes'

const D = Math.PI / 180, a = new THREE.Matrix4(), b = new THREE.Matrix4(), limb = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
const at = (into: THREE.Matrix4, x: number, y: number, z: number, yaw: number, size: number, pitch = 0, roll = 0) => into.compose(v.set(x, y, z), q.setFromEuler(e.set(pitch * D, yaw * D, roll * D, 'YXZ')), s3.setScalar(size))
const hinge = (into: THREE.Matrix4, base: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry = 0, rz = 0) => { a.compose(v.set(x, y, z), q.setFromEuler(e.set(rx * D, ry * D, rz * D, 'YXZ')), one); into.multiplyMatrices(base, a); a.makeTranslation(-x, -y, -z); return into.multiply(a) }
const nowhere = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -40, 0)
const turnTo = (yaw: number, to: number, by: number) => { const d = ((to - yaw) % 360 + 540) % 360 - 180; return yaw + Math.max(-by, Math.min(by, d)) }

type Kind = 'hen' | 'duck' | 'sheep' | 'cat' | 'dog' | 'bird' | 'gull' | 'butterfly' | 'fish'
const JOINTS: Record<Kind, readonly string[]> = { hen: ['body', 'head'], duck: ['body', 'head'], sheep: ['body', 'head'], cat: ['body', 'head', 'tail'], dog: ['body', 'head', 'tail'], bird: ['body', 'wingL', 'wingR'], gull: ['body', 'wingL', 'wingR'], butterfly: ['body', 'wingL', 'wingR'], fish: ['body', 'tail'] }
const COUNT: Record<Kind, number> = { hen: 6, duck: 7, sheep: 7, cat: 4, dog: 1, bird: 9, gull: 11, butterfly: 20, fish: 5 }
type Animal = { x: number; z: number; y: number; yaw: number; tx: number; tz: number; wait: number; own: number; step: number; up: number; mood: number }
export type Scene = { now: number; dt: number; hour: number; season: number; wet: boolean; ice: number; sheep: boolean; /** Lands somebody has settled on; the others have no animals yet. */ lands: readonly LandId[]; kids: readonly XZ[]; perches: readonly (XZ & { y: number })[]; splash(x: number, z: number, big: number): void }

export class Critters {
  private readonly packs = new Map<Kind, { puppet: Puppet; list: Animal[] }>(); private readonly roll = dice(8128)
  constructor(kit: Kit, puppets: Puppets, private readonly relief: Relief) {
    const wings: Paint[] = [{ edba52: [.95, .62, .3] }, { edba52: [.95, .9, .6] }, { edba52: [.6, .7, .95] }, { edba52: [.96, .95, .92] }, { edba52: [.92, .5, .6] }]
    for (const kind of Object.keys(JOINTS) as Kind[]) {
      const joints = JOINTS[kind], limbs: Limb[] = []
      for (let i = 0; i < COUNT[kind]; i++) for (const [k, j] of joints.entries()) { const paint = kind === 'butterfly' ? wings[i % 5] : undefined; limbs.push({ bone: i * joints.length + k, g: kit.build([{ m: kind, j: [j], paint }], { split: 9, shelter: kind !== 'butterfly' && kind !== 'fish', ground: false, cells: [.045, .09], key: `${kind}:${j}:${kind === 'butterfly' ? i % 5 : ''}` }) }) }
      const puppet = puppets.add(limbs, joints.length * COUNT[kind]); if (kind === 'butterfly' || kind === 'fish') puppet.mesh.castShadow = false
      this.packs.set(kind, { puppet, list: Array.from({ length: COUNT[kind] }, (_, i) => this.born(kind, i)) })
    }
  }
  private born(kind: Kind, i: number): Animal { const c = this.den(kind, i); return { x: c.x, z: c.z, y: 0, yaw: this.roll() * 360, tx: c.x, tz: c.z, wait: this.roll() * 4, own: this.roll() * 10, step: 0, up: 0, mood: 0 } }
  /** The middle of where an animal likes to be. */
  private den(kind: Kind, i: number): XZ & { r: number; land?: LandId } {
    switch (kind) {
      case 'hen': return i < 2 ? { x: 1, z: 9.7, r: 1.3 } : i < 4 ? { x: -23.2, z: -4.6, r: 1.3 } : { x: 66.4, z: 11.4, r: 1.4, land: 'herb' }
      case 'sheep': return i < 4 ? { x: -30.7, z: -11.7, r: 2.3 } : { x: 14.6, z: -61.4, r: 2.2, land: 'mount' }
      case 'cat': return [{ x: 1.2, z: 6.4, r: 1.8 }, { x: 8.6, z: -4.2, r: 1.6 }, { x: 58.4, z: -37.4, r: 1.8, land: 'haven' as const }, { x: -57, z: -37, r: 1.6, land: 'star' as const }][i % 4]
      case 'dog': return { x: 17.2, z: .4, r: 1.6 }
      case 'butterfly': return [{ x: -20, z: -1.6, r: 3 }, { x: 22.6, z: 11.4, r: 3 }, { x: -6.6, z: -3, r: 2 }, { x: 7.8, z: 8.6, r: 2 }, { x: 15.8, z: 4.6, r: 2 }, { x: -69, z: 7.4, r: 3, land: 'wish' as const }, { x: 58, z: 9.6, r: 3.4, land: 'herb' as const }, { x: 69.4, z: -3, r: 3, land: 'herb' as const }, { x: -3, z: -46, r: 3, land: 'mount' as const }, { x: -68, z: -38, r: 2.6, land: 'star' as const }][i % 10]
      default: return { x: 0, z: 0, r: 1 }
    }
  }
  update(s: Scene) {
    const night = s.hour > 20.3 || s.hour < 5.4
    for (const [kind, { puppet, list }] of this.packs) {
      const shown = kind === 'sheep' ? s.sheep : kind === 'butterfly' ? s.season < 2 && !s.wet && s.hour > 7 && s.hour < 18.5 : kind === 'bird' || kind === 'gull' ? !night : kind === 'fish' ? s.ice < .3 : true
      puppet.visible = shown; if (!shown) continue
      const n = JOINTS[kind].length
      for (const [i, p] of list.entries()) {
        const land = kind === 'duck' ? i > 3 ? 'wish' : undefined : this.den(kind, i).land; if (land && !s.lands.includes(land)) { for (let k = 0; k < n; k++) puppet.set(i * n + k, nowhere); continue }
        if (kind === 'bird') this.bird(p, i, s, puppet); else if (kind === 'gull') this.gull(p, i, s, puppet); else if (kind === 'fish') this.fish(p, i, s, puppet); else if (kind === 'duck') this.duck(p, i, s, puppet, night)
        else if (kind === 'butterfly') {
          const c = this.den(kind, i), t = s.now * .35 + p.own * 9, x = c.x + Math.sin(t) * c.r + Math.sin(t * 2.7) * .5, z = c.z + Math.cos(t * .83) * c.r + Math.cos(t * 3.1) * .4, flap = Math.sin(s.now * 17 + p.own * 5) * 62; p.yaw = turnTo(p.yaw, Math.atan2(x - p.x, z - p.z) / D, s.dt * 300); p.x = x; p.z = z
          at(b, x, this.relief.at(x, z) + .75 + .4 * Math.sin(t * 3.3) + .12 * Math.sin(s.now * 6 + p.own), z, p.yaw, 1.5, -12); puppet.set(i * n, b); puppet.set(i * n + 1, hinge(limb, b, 0, 0, 0, 0, 0, -flap)); puppet.set(i * n + 2, hinge(limb, b, 0, 0, 0, 0, 0, flap))
        } else this.walker(kind, p, i, s, puppet, night)
      }
    }
  }
  private walker(kind: Kind, p: Animal, i: number, s: Scene, puppet: Puppet, night: boolean) {
    const c = this.den(kind, i), n = JOINTS[kind].length, fast = kind === 'dog' ? 2.6 : kind === 'cat' ? .9 : kind === 'sheep' ? .5 : .75, asleep = night && kind !== 'cat'
    let gx = p.tx, gz = p.tz
    // The dog trots after the nearest child.
    if (kind === 'dog' && !night && s.kids.length) { const k = s.kids.reduce((m, o) => Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z) ? o : m); if (Math.hypot(k.x - p.x, k.z - p.z) < 26) { gx = k.x + Math.cos(s.now * .4) * 1.1; gz = k.z + Math.sin(s.now * .4) * 1.1 } }
    else if ((p.wait -= s.dt) < 0 && !asleep) { const r = this.roll() * 6.28, d = Math.sqrt(this.roll()) * c.r; p.tx = c.x + Math.cos(r) * d; p.tz = c.z + Math.sin(r) * d; p.wait = 2.5 + this.roll() * (kind === 'cat' ? 14 : 7) }
    const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz), going = d > (kind === 'dog' ? .5 : .08) && !asleep, by = going ? Math.min(d, fast * s.dt * (kind === 'dog' ? Math.min(1.6, .4 + d * .3) : 1)) : 0
    if (going) { p.yaw = turnTo(p.yaw, Math.atan2(dx, dz) / D, s.dt * 320); p.x += dx / d * by; p.z += dz / d * by; p.step += by * (kind === 'sheep' ? 7 : 13) }
    const y = this.relief.at(p.x, p.z), hop = going ? Math.abs(Math.sin(p.step)) * (kind === 'hen' ? .03 : .045) : 0, idle = Math.sin(s.now * 1.3 + p.own)
    at(b, p.x, y + hop - (asleep ? .07 : 0), p.z, p.yaw, kind === 'sheep' ? 1.05 : 1, going ? Math.sin(p.step) * 4 : 0, going ? Math.sin(p.step * .5) * 4 : 0); puppet.set(i * n, b)
    const peck = !going && !asleep && Math.sin(s.now * .9 + p.own * 3) > .1
    if (kind === 'hen') puppet.set(i * n + 1, hinge(limb, b, 0, .2, .05, asleep ? 40 : peck ? 40 + 34 * Math.abs(Math.sin(s.now * 5 + p.own)) : 6 * idle, going ? 0 : 20 * idle))
    if (kind === 'sheep') puppet.set(i * n + 1, hinge(limb, b, 0, .4, .2, asleep ? 30 : peck ? 44 + 8 * Math.sin(s.now * 7 + p.own) : 4 * idle, 14 * idle))
    if (kind === 'cat') { puppet.set(i * n + 1, hinge(limb, b, 0, .22, .14, 5 * idle, 24 * Math.sin(s.now * .5 + p.own))); puppet.set(i * n + 2, hinge(limb, b, 0, .2, -.17, 0, 0, 22 * Math.sin(s.now * 1.7 + p.own))) }
    if (kind === 'dog') { puppet.set(i * n + 1, hinge(limb, b, 0, .3, .18, asleep ? 26 : 5 * idle, going ? 0 : 22 * Math.sin(s.now * .8))); puppet.set(i * n + 2, hinge(limb, b, 0, .28, -.2, 0, asleep ? 0 : 34 * Math.sin(s.now * 13))) }
  }
  private duck(p: Animal, i: number, s: Scene, puppet: Puppet, night: boolean) {
    // Three of them live on the lily pond and paddle in wide loops.
    if (i > 3) {
      p.step += s.dt * (night ? .03 : .16) * (1 + .3 * Math.sin(p.own)); const t = p.step + i * 2.1, x = POND.x + Math.sin(t) * POND.rx * .56 + Math.sin(t * 2.3) * .4, z = POND.z + Math.cos(t * .87) * POND.rz * .5, dip = !night && Math.sin(s.now * .33 + p.own * 7) > .95
      p.yaw = turnTo(p.yaw, Math.atan2(x - p.x, z - p.z) / D, s.dt * 120); p.x = x; p.z = z; at(b, x, POND.y + .015 + .012 * Math.sin(s.now * 1.9 + p.own), z, p.yaw, 1.1, dip ? 56 : 0, 2 * Math.sin(s.now * 1.4 + p.own)); puppet.set(i * 2, b); puppet.set(i * 2 + 1, hinge(limb, b, 0, .1, .08, night ? 30 : 6 * Math.sin(s.now * 2 + p.own), night ? 120 : 16 * Math.sin(s.now * .7 + p.own))); return
    }
    // The others drift along the slow water below the stone bridge.
    p.step += s.dt * (night ? .02 : .1) * (1 + .3 * Math.sin(p.own)); const k = (.5 + .5 * Math.sin(p.step + i * .55 + .4)) * 30 + 66, j = Math.min(river.length - 2, Math.floor(k)), c = river[j], d = river[j + 1], f = k - j, side = Math.sin(p.step * 1.7 + p.own * 3) * .55, x = c.x + (d.x - c.x) * f + side * c.half, z = c.z + (d.z - c.z) * f
    if (Math.hypot(x - p.x, z - p.z) > .002) p.yaw = turnTo(p.yaw, Math.atan2(x - p.x, z - p.z) / D, s.dt * 120); p.x = x; p.z = z
    const dip = !night && Math.sin(s.now * .37 + p.own * 7) > .94; at(b, x, .015 + .012 * Math.sin(s.now * 1.9 + p.own), z, p.yaw, 1.1, dip ? 56 : 0, 2 * Math.sin(s.now * 1.4 + p.own)); puppet.set(i * 2, b); puppet.set(i * 2 + 1, hinge(limb, b, 0, .1, .08, night ? 30 : 6 * Math.sin(s.now * 2 + p.own), night ? 120 : 16 * Math.sin(s.now * .7 + p.own)))
  }
  private fish(p: Animal, i: number, s: Scene, puppet: Puppet) {
    p.step += s.dt * .16 * (1 + .2 * Math.sin(p.own)); const k = ((p.step * 6 + p.own * 13 + i * 24) % (river.length - 24)) + 14, j = Math.floor(k), c = river[j], d = river[j + 1], f = k - j, side = Math.sin(p.step * 2 + p.own) * .5, x = c.x + (d.x - c.x) * f + side * c.half, z = c.z + (d.z - c.z) * f, yaw = Math.atan2(d.x - c.x, d.z - c.z) / D
    // Now and then one leaps clear of the water.
    if ((p.wait -= s.dt) < 0) { p.wait = 9 + this.roll() * 22; p.up = .75; s.splash(x, z, .6) } const was = p.up; p.up = Math.max(0, p.up - s.dt); if (was > 0 && !p.up) s.splash(x, z, 1)
    const t = 1 - p.up / .75, high = p.up ? Math.sin(t * Math.PI) * .75 : -.2; at(b, x, high, z, yaw, 1.25, p.up ? -60 + 120 * t : 0); puppet.set(i * 2, b); puppet.set(i * 2 + 1, hinge(limb, b, 0, 0, -.1, 0, 28 * Math.sin(s.now * (p.up ? 24 : 7) + p.own)))
  }
  private bird(p: Animal, i: number, s: Scene, puppet: Puppet) {
    const flock = Math.floor(i / 3), flying = Math.sin(s.now * .06 + flock * 2.1) > -.25 && !(s.wet && flock), perch = s.perches[(i * 5 + flock * 3) % Math.max(1, s.perches.length)]
    const t = s.now * (.17 + flock * .03) + flock * 2.2, r = 13 + flock * 6, fx = Math.sin(t) * r * 1.35 + (i % 3 - 1) * .9 + 2, fz = Math.cos(t) * r * .8 - 5 - (i % 3 === 1 ? 0 : .8), fy = 10 + flock * 2 + Math.sin(t * 3 + i) * .8, k = p.mood = Math.max(0, Math.min(1, p.mood + (flying || !perch ? s.dt : -s.dt) * .35)), m = k * k * (3 - 2 * k), x = perch ? perch.x + (fx - perch.x) * m : fx, y = perch ? perch.y + (fy - perch.y) * m : fy, z = perch ? perch.z + (fz - perch.z) * m : fz
    if (m > .02) p.yaw = turnTo(p.yaw, Math.atan2(x - p.x, z - p.z) / D, s.dt * 200); p.x = x; p.z = z
    const glide = Math.sin(s.now * .8 + p.own * 3) > .35 && m > .9, flap = m < .02 ? 84 : glide ? 8 : 48 * Math.sin(s.now * 15 + p.own * 4); at(b, x, y, z, p.yaw + (m < .02 ? 20 * Math.sin(s.now * .9 + p.own * 5) : 0), 1.25, m < .02 ? 12 * Math.max(0, Math.sin(s.now * 3 + p.own)) : 0, m > .9 ? -14 : 0); puppet.set(i * 3, b); puppet.set(i * 3 + 1, hinge(limb, b, -.04, .08, 0, 0, 0, -flap)); puppet.set(i * 3 + 2, hinge(limb, b, .04, .08, 0, 0, 0, flap))
  }
  /** Gulls sail on the wind from the sea: long glides, a few beats of the wings, and now and then a dive to the water. */
  private gull(p: Animal, i: number, s: Scene, puppet: Puppet) {
    const [cx, cz, wide, deep, high] = ROUNDS[i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3], way = i % 2 ? 1 : -1, t = s.now * (.2 + .05 * p.own / 10) * way + p.own * 2, k = .72 + .28 * Math.sin(t * .37 + p.own), dive = i < 7 ? Math.max(0, Math.sin(s.now * .11 + p.own * 5) - .9) * 10 : 0
    const x = cx + Math.sin(t) * wide * k, z = cz + Math.cos(t) * deep * k, y = (high + 1.7 * Math.sin(t * 1.3 + p.own * 3) + (i % 3) * .7) * (1 - dive) + (SEA + .35) * dive, climb = (y - p.y) / Math.max(.001, s.dt), beat = Math.sin(s.now * .55 + p.own * 4) > .2 || climb > .9
    p.mood += ((beat ? 1 : 0) - p.mood) * Math.min(1, s.dt * 3); p.yaw = turnTo(p.yaw, Math.atan2(x - p.x, z - p.z) / D, s.dt * 200); p.x = x; p.y = y; p.z = z
    const flap = 6 + 34 * p.mood * Math.sin(s.now * 8.5 + p.own * 4) - 5 * (1 - p.mood) * Math.sin(s.now * 1.3 + p.own); at(b, x, y, z, p.yaw, 1.15, Math.max(-24, Math.min(30, -climb * 9)), -20 * way); puppet.set(i * 3, b); puppet.set(i * 3 + 1, hinge(limb, b, -.07, .1, 0, 0, 0, -flap)); puppet.set(i * 3 + 2, hinge(limb, b, .07, .1, 0, 0, 0, flap))
  }
}

/** Where gulls fly their rounds: over the quay, the beach, the headland with the mountain, and the haven. */
const ROUNDS: readonly (readonly [x: number, z: number, wide: number, deep: number, high: number])[] = [[42, 17, 9, 5, 5.4], [-43, 17, 8.4, 5.4, 4.8], [-42, -30, 8, 7, 12.5], [52, -26, 11, 7, 8]]
// ---- Visitors --------------------------------------------------------------------------------------------------------
const PARTS: Record<GuestId, readonly (readonly [string, readonly string[]])[]> = { stag: [['stag', ['body', 'head', 'front', 'back']]], koi: [['koi', ['front', 'middle', 'tail']]], giant: [['giant', ['body', 'head', 'armL', 'armR', 'legL', 'legR']]], band: [['raccoon', ['body', 'head', 'tail']], ['raccoon', ['body', 'head', 'tail']], ['raccoon', ['body', 'head', 'tail']], ['drum', ['root']]], owl: [['owl', ['body', 'head', 'wingL', 'wingR']]], pedlar: [['balloon', ['root', 'glow']], ['hedgehog', ['body', 'head']]],
  turtle: [['turtle', ['body', 'head', 'legFL', 'legFR', 'legBL', 'legBR', 'glow']]], rabbit: [['rabbit', ['body', 'head', 'arms', 'mortar']]], nova: [['nova', ['body', 'armL', 'armR', 'legL', 'legR', 'tail']]], bear: [['bear', ['body', 'head', 'armL', 'armR', 'legL', 'legR']]], whale: [['whale', ['front', 'tail', 'fluke', 'finL', 'finR', 'clouds']]] }
/** Where a visitor waits for an answer. */
export const STATION: Record<GuestId, XZ & { face: number }> = { stag: { x: -9.6, z: -12.6, face: 60 }, koi: { x: 0, z: 0, face: 0 }, giant: { x: 17, z: -13.6, face: -10 }, band: { x: SQUARE.x + .6, z: SQUARE.z + 2.9, face: 8 }, owl: { x: TREE.x + 3.9, z: TREE.z + .5, face: 10 }, pedlar: { x: LANDING.x, z: LANDING.z, face: -30 },
  turtle: { x: -21.4, z: 4.7, face: 20 }, rabbit: { x: 4.6, z: 4.3, face: 6 }, nova: { x: 12.4, z: 2.5, face: 0 }, bear: { x: -16, z: 2.9, face: 14 }, whale: { x: 0, z: 0, face: 0 } }
/** The turtle's walk past all three fields, and the places the visitors come from on foot. */
const STROLL: readonly XZ[] = [{ x: -25.6, z: 5.9 }, { x: -25.1, z: 13.2 }, { x: -18, z: 13.6 }, { x: -15.4, z: 9.4 }, { x: -16.6, z: 4.4 }]
const COMES_FROM: Partial<Record<GuestId, readonly [number, number, number?]>> = { stag: [-14, -16.5], koi: [-34, 26, -9], whale: [-40, 30, -12], turtle: [-30.6, 3.4], bear: [-20.8, -4.8] }
export class Visitors {
  private puppet: Puppet | null = null; private id: GuestId | '' = ''; private clock = 0; private readonly here = { x: 0, y: 0, z: 0, yaw: 0 }; private step = 0; private leaving = 0; private leg = 0; private puffed = 0
  /** Where to point at and tap; null when nobody is visiting. */
  readonly spot = { x: 0, y: 0, z: 0, r: 0 }
  /** The round somebody makes who swims through the air. It bends round towers and the great tree. */
  private lap: { key: string; route: Route; s: number } | null = null; private readonly goal = new THREE.Vector3()
  private swim(key: string, round: readonly [x: number, z: number, rx: number, rz: number], town: { reef: Rock[]; tree: { full: number } }, how: { low: number; room: number; over: number; trunk: number; pace: number; lag: number }, dt: number) {
    if (this.lap?.key !== key) { const [x, z, rx, rz] = round, { relief } = this; this.lap = { key, s: 0, route: new Route(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return { x: x + Math.sin(a) * rx, z: z + Math.cos(a) * rz } }), [...town.reef, { x: TREE.x, z: TREE.z, r: how.trunk, top: 99 }], (x, z) => relief.at(x, z), { ...how, soft: 2 }) } }
    const l = this.lap, h = this.here; l.s += dt * how.pace; l.route.spot(l.s + how.pace / how.lag, this.goal); /* Somebody who is still far away hurries, but not too much, and comes up out of the clouds in front of the land before swimming in over it. */ const top = dt * how.pace * 3, dx = this.goal.x - h.x, dy = this.goal.y - h.y, dz = this.goal.z - h.z, up = Math.max(0, Math.min(1, (h.y - 1) / (this.goal.y * .75 - 1))), over = up * Math.min(1, dt * how.lag, top / Math.max(.01, Math.hypot(dx, dz))); h.x += dx * over; h.z += dz * over; h.y += dy * Math.min(1, dt * how.lag, top / Math.max(.01, Math.abs(dy))); return this.goal
  }
  constructor(private readonly kit: Kit, private readonly puppets: Puppets, private readonly relief: Relief) {}
  update(guest: Guest | null, s: { now: number; dt: number; dark: number; site: XZ | null; kids: readonly XZ[]; /** Water or a tune in the air. */ puff(kind: 'splash' | 'song', x: number, y: number, z: number): void; /** Where somebody with wings sits down on the great tree. */ roost: { x: number; y: number; z: number }; town: { reef: Rock[]; tree: { full: number } } }) {
    if (guest && guest.id !== this.id) this.welcome(guest.id)
    if (!guest && this.id) { this.leaving += s.dt; if (this.leaving > 3.4) { this.puppet?.remove(); this.puppet = null; this.id = ''; this.spot.r = 0; return } }
    const p = this.puppet, id = this.id; if (!p || !id) return
    this.clock += s.dt; const t = this.clock, faded = Math.max(0, 1 - t / 2.2, this.leaving / 3.2); p.own(0, faded); const said = guest?.answer ?? '', h = this.here, st = STATION[id]
    const go = (x: number, z: number, speed: number, yaw?: number) => { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), by = Math.min(d, speed * s.dt); if (d > .06) { h.x += dx / d * by; h.z += dz / d * by; h.yaw = turnTo(h.yaw, Math.atan2(dx, dz) / D, s.dt * 160); this.step += by; return true } if (yaw !== undefined) h.yaw = turnTo(h.yaw, yaw, s.dt * 90); return false }
    if (id === 'stag') {
      const kid = s.kids[0], run = said === 'b', walking = run ? go(6 + Math.cos(t * .45) * 17, -2 + Math.sin(t * .45) * 9, 4.4) : said === 'a' ? go(TREE.x + 2.6, TREE.z + 5.4, 1.4, 200) : go(st.x, st.z, 1.3, st.face), k = Math.sin(this.step * 3.4), rest = said === 'a' && !walking ? 1 : 0; void kid
      h.y = this.relief.at(h.x, h.z); at(b, h.x, h.y - rest * .62 + (walking ? Math.abs(k) * .05 : 0), h.z, h.yaw, 1); p.set(0, b); p.set(1, hinge(limb, b, 0, 1.2, .45, rest * 16 + 5 * Math.sin(s.now * .7) + (walking ? 6 * k : 0), 12 * Math.sin(s.now * .4))); p.set(2, hinge(limb, b, 0, .82, .36, rest ? -84 : walking ? 32 * k : 0)); p.set(3, hinge(limb, b, 0, .82, -.42, rest ? 84 : walking ? -32 * k : 0)); this.point(h.x, h.y + 1.6, h.z, 1.3)
    } else if (id === 'koi') {
      const to = this.swim('koi' + said, said === 'a' ? [-23, 10, 6, 5] : said === 'b' ? [-10, 6, 6, 5] : [-2, 1, 22, 13], s.town, { low: said === 'a' ? 3.4 : said === 'b' ? 1.6 : 7.4, room: said ? 1.4 : 2.2, over: 10, trunk: 2.6 + s.town.tree.full * .09, pace: said ? 1.1 : 3.2, lag: 2 }, s.dt); h.yaw = turnTo(h.yaw, Math.atan2(to.x - h.x, to.z - h.z) / D, s.dt * 90)
      const wave = Math.sin(t * 2.4), big = 1.35; const high = h.y + 1 + Math.sin(t * .6) * .6; at(b, h.x, high, h.z, h.yaw, big, 6 * Math.cos(t * .6), 10); p.set(1, b); p.set(0, hinge(limb, b, 0, 0, .3, 0, -9 * wave)); p.set(2, hinge(limb, b, 0, 0, -.3, 0, 20 * Math.sin(t * 2.4 - .9))); this.point(h.x, high, h.z, 1.8)
    } else if (id === 'giant') {
      const to = said === 'a' && s.site ? { x: s.site.x - 3.4, z: s.site.z + 2.6 } : said === 'b' ? { x: -6.2, z: 3.8 } : st, walking = go(to.x, to.z, 1.5, said === 'a' ? 60 : said === 'b' ? -90 : st.face), k = Math.sin(this.step * 1.7), sits = said === 'b' && !walking ? 1 : 0, lift = said === 'a' && !walking ? 70 + 40 * Math.sin(s.now * 1.2) : 0
      h.y += (this.relief.at(h.x, h.z) - h.y) * Math.min(1, s.dt * 6); at(b, h.x, h.y + (walking ? Math.abs(k) * .1 : 0) - sits * .62, h.z, h.yaw, 1, 0, walking ? 3 * k : 0); p.set(0, b); p.set(1, hinge(limb, b, 0, 2.1, .3, 4 * Math.sin(s.now * .6), 16 * Math.sin(s.now * .35))); p.set(2, hinge(limb, b, -.85, 1.8, .1, walking ? 22 * k : -lift, 0, 2 * Math.sin(s.now))); p.set(3, hinge(limb, b, .85, 1.8, .1, walking ? -22 * k : -lift, 0, -2 * Math.sin(s.now))); p.set(4, hinge(limb, b, -.42, .8, 0, sits ? -80 : walking ? -24 * k : 0)); p.set(5, hinge(limb, b, .42, .8, 0, sits ? -80 : walking ? 24 * k : 0)); this.point(h.x, h.y + 2, h.z, 1.8)
    } else if (id === 'band') {
      const y = this.relief.at(st.x, st.z), beat = s.now * (said ? 7 : 3)
      for (let i = 0; i < 3; i++) { const x = st.x + (i - 1) * 1.05, z = st.z + (i === 1 ? .3 : 0), hop = Math.abs(Math.sin(beat + i * .5)) * (said ? .12 : .03); at(b, x, y + hop, z, st.face + 180 + (i - 1) * -16 + (said ? 12 * Math.sin(beat * .5 + i) : 0), 1.25, 0, 4 * Math.sin(beat + i)); p.set(i * 3, b); p.set(i * 3 + 1, hinge(limb, b, 0, .48, 0, 8 * Math.sin(beat + i), 10 * Math.sin(beat * .5 + i))); p.set(i * 3 + 2, hinge(limb, b, 0, .2, -.14, 0, 26 * Math.sin(beat * .7 + i))); if (i === 1) p.set(9, b) } this.point(st.x, y + .8, st.z, 1.6)
    } else if (id === 'owl') {
      const come = Math.min(1, t / 5), m = come * come * (3 - 2 * come), away = this.leaving / 3, x = s.roost.x + (1 - m) * 16 + away * away * 26, y = s.roost.y + (1 - m) * 9 + away * away * 9, z = s.roost.z + (1 - m) * 14 - away * away * 12, flies = come < 1 || away > 0, flap = flies ? 50 * Math.sin(s.now * 8) + 30 : 0
      at(b, x, y, z, flies ? away ? 120 : 220 : st.face, 1.1, flies ? 24 : 0); p.set(0, b); p.set(1, hinge(limb, b, 0, .95, 0, 4 * Math.sin(s.now), flies ? 0 : 60 * Math.sin(s.now * .3))); p.set(2, hinge(limb, b, -.32, .95, 0, 0, 0, -flap)); p.set(3, hinge(limb, b, .32, .95, 0, 0, 0, flap)); this.point(x, y + .7, z, 1.3)
    } else if (id === 'turtle') {
      // Slow enough for the garden on its back not to notice.
      let walking = false; if (said === 'a') { const to = STROLL[this.leg % STROLL.length]; walking = go(to.x, to.z, .62); if (!walking) this.leg++ } else if (said !== 'b') walking = go(st.x, st.z, .8, st.face)
      const k = Math.sin(this.step * 4.2), rest = walking ? 0 : 1, sway = 1.6 * k; h.y += (this.relief.at(h.x, h.z) - h.y) * Math.min(1, s.dt * 5); at(b, h.x, h.y + (walking ? Math.abs(k) * .04 : -.05), h.z, h.yaw, 1, .8 * Math.sin(s.now * .8), sway); p.set(0, b); p.set(6, b)
      p.set(1, hinge(limb, b, 0, .8, 1, (said === 'b' ? 14 : 2) + 7 * Math.sin(s.now * .55), 20 * Math.sin(s.now * .31) * rest)); p.set(2, hinge(limb, b, -.78, .6, .79, 24 * k)); p.set(3, hinge(limb, b, .78, .6, .79, -24 * k)); p.set(4, hinge(limb, b, -.73, .6, -.87, -24 * k)); p.set(5, hinge(limb, b, .73, .6, -.87, 24 * k)); this.point(h.x, h.y + 1.6, h.z, 1.6)
    } else if (id === 'rabbit') {
      const come = Math.min(1, t / 1.5), away = this.leaving / 3, up = (1 - come * come) * 17 + away * away * 26, land = come < 1 ? 0 : Math.max(0, 1 - (t - 1.5) / .5), y = this.relief.at(st.x, st.z) + up, beat = said === 'a' && !away ? (s.now * 1.15) % 1 : 0, lift = beat < .62 ? beat / .62 : 1 - (beat - .62) / .1, high = said === 'a' ? Math.max(0, lift) : 0, hop = said === 'a' ? high * .16 : said ? Math.abs(Math.sin(s.now * 2.2)) * .03 : Math.max(0, Math.sin(s.now * 1.4)) ** 8 * .3
      at(b, st.x, y - land * .1, st.z, st.face, 1.3); p.set(3, b); at(b, st.x, y + hop - land * .12, st.z, st.face, 1.3, 4 * land - 5 * high); p.set(0, b); p.set(1, hinge(limb, b, 0, .82, 0, 5 * Math.sin(s.now * 1.7) + 8 * high, said === 'b' ? 26 * Math.sin(s.now * .7) : 10 * Math.sin(s.now * .5), 7 * Math.sin(s.now * .9))); p.set(2, hinge(limb, b, 0, .66, .06, said === 'a' ? 12 - 62 * high : -6 + 4 * Math.sin(s.now * 1.2))); this.point(st.x, y + 1.2, st.z, 1.1)
    } else if (id === 'nova') {
      // It falls with a bounce; when it leaves, it goes back up.
      const fall = Math.min(1, t / 1.3), away = this.leaving / 3, bounce = t > 1.3 ? Math.abs(Math.sin((t - 1.3) * 5.2)) * Math.max(0, 1 - (t - 1.3) / 1.7) * .9 : 0, sad = !said, joy = said === 'b' ? 1 : 0, y = this.relief.at(st.x, st.z) + (1 - fall * fall) * 24 + bounce + away * away * 34 + (said === 'a' ? .12 + .1 * Math.sin(s.now * 1.4) : joy * Math.abs(Math.sin(s.now * 3.4)) * .24), x = st.x + (1 - fall) * 9 + away * away * 6, k = Math.sin(s.now * (joy ? 6.8 : 2.2))
      at(b, x, y, st.z, st.face + (joy ? 50 * Math.sin(s.now * .8) : 12 * Math.sin(s.now * .6)), 1.25, sad ? 9 + 3 * Math.max(0, Math.sin(s.now * 7)) * Math.max(0, Math.sin(s.now * .8)) : -4, 5 * k); p.set(0, b); p.set(1, hinge(limb, b, -.36, .68, 0, sad ? -50 : 0, 0, joy || away ? -60 - 26 * k : 8 * k)); p.set(2, hinge(limb, b, .36, .68, 0, sad ? -50 : 0, 0, joy || away ? 60 - 26 * k : 8 * k)); p.set(3, hinge(limb, b, -.17, .24, 0, joy * 26 * k)); p.set(4, hinge(limb, b, .17, .24, 0, joy * -26 * k)); p.set(5, hinge(limb, b, 0, .7, -.2, 6 * k, 14 * Math.sin(s.now * 1.3))); this.point(x, y + .8, st.z, 1)
    } else if (id === 'bear') {
      const to = said === 'a' && s.site ? { x: s.site.x - 3.2, z: s.site.z + 3 } : st, walking = go(to.x, to.z, 1.1, said ? 30 : st.face), k = Math.sin(this.step * 2.3), want = said && !walking ? 1 : 0, breath = Math.sin(s.now * 1.5); this.puffed += (want - this.puffed) * Math.min(1, s.dt * 1.6); const lies = this.puffed
      h.y += (this.relief.at(h.x, h.z) - h.y) * Math.min(1, s.dt * 6); at(b, h.x, h.y + (walking ? Math.abs(k) * .07 : 0) + lies * .62, h.z, h.yaw, 1 + lies * .012 * breath, -86 * lies, walking ? 3.5 * k : (1 - lies) * 3 * Math.sin(s.now * .8)); p.set(0, b)
      p.set(1, hinge(limb, b, 0, 1.75, 0, walking ? 4 * k : lies * 6 + (1 - lies) * (10 + 9 * Math.sin(s.now * .55)), (1 - lies) * 12 * Math.sin(s.now * .37), 8 * Math.sin(s.now * .4) * (1 - lies))); p.set(2, hinge(limb, b, -.55, 1.5, .05, walking ? 20 * k : -26 * lies - 2 * breath, 0, 22 * lies)); p.set(3, hinge(limb, b, .5, 1.5, .1, -8 * lies)); p.set(4, hinge(limb, b, -.33, .6, 0, walking ? -26 * k : 0, 0, -9 * lies)); p.set(5, hinge(limb, b, .33, .6, 0, walking ? 26 * k : 0, 0, 9 * lies)); this.point(h.x, h.y + 1.7 - lies * .7, h.z, 1.5)
    } else if (id === 'whale') {
      // It circles high over the roofs and in front of the great tree; its clouds keep to themselves a little.
      const to = this.swim('whale' + said, said === 'a' ? [-20, 6, 9, 7] : said ? [2, 4, 15, 8] : [0, 2, 23, 11], s.town, { low: said === 'a' ? 10.4 : 12.6, room: 3.6, over: 14, trunk: 4 + s.town.tree.full * .3, pace: 1.3, lag: 1.1 }, s.dt); h.yaw = turnTo(h.yaw, Math.atan2(to.x - h.x, to.z - h.z) / D, s.dt * 40)
      const wave = Math.sin(t * 1.15), y = h.y + Math.sin(t * .4) * .8; at(b, h.x, y, h.z, h.yaw, 1.3, 5 * Math.cos(t * .4) - 3 * wave, -8); p.set(0, b); p.set(5, hinge(limb, b, 0, 0, 0, 3 * wave, 5 * Math.sin(t * .5))); hinge(limb, b, 0, 0, -1.1, 9 * wave); p.set(1, limb); const tail = limb.clone(); p.set(2, hinge(limb, tail, 0, .04, -3.3, 16 * Math.sin(t * 1.15 - .8))); p.set(3, hinge(limb, b, -1.1, -.6, .8, 0, 0, 16 * Math.sin(t * .9))); p.set(4, hinge(limb, b, 1.1, -.6, .8, 0, 0, -16 * Math.sin(t * .9)))
      if (said && !this.leaving && t > this.puffed) { this.puffed = t + (said === 'a' ? .5 : 3.2); const a0 = h.yaw * D; s.puff(said === 'a' ? 'splash' : 'song', h.x + Math.sin(a0) * 1.6, y + (said === 'a' ? 3 : -1.4), h.z + Math.cos(a0) * 1.6) } this.point(h.x, y, h.z, 3)
    } else {
      const come = Math.min(1, t / 7), m = come * come * (3 - 2 * come), away = this.leaving / 3.2, x = st.x + (1 - m) * 11 + away * 3, z = st.z + (1 - m) * 6, ground = this.relief.at(st.x, st.z), y = ground + (1 - m) * 15 + away * 7 + (come >= 1 && !away ? .02 * Math.sin(s.now) : .15 * Math.sin(s.now * 1.2)); at(b, x, y, z, st.face, 1, 0, (1 - m) * 6 * Math.sin(s.now)); p.set(0, b); p.set(1, b)
      const out = come >= 1 && !away ? 1 : 0; at(b, x + out * -1.5, out ? ground : y + .16, z + out * 1.1, st.face + 10 * Math.sin(s.now * .5), 1.15); p.set(2, b); p.set(3, hinge(limb, b, 0, .4, .05, 5 * Math.sin(s.now * 1.4), 18 * Math.sin(s.now * .6))); this.point(x, y + 2.4, z, 2)
    }
  }
  private point(x: number, y: number, z: number, r: number) { this.spot.x = x; this.spot.y = y; this.spot.z = z; this.spot.r = r }
  private welcome(id: GuestId) {
    this.puppet?.remove(); this.id = id; this.lap = null; this.clock = 0; this.leaving = 0; this.step = 0; this.leg = 0; this.puffed = 0; const st = STATION[id], from = COMES_FROM[id]; Object.assign(this.here, { x: from?.[0] ?? st.x, z: from?.[1] ?? st.z, y: from?.[2] ?? this.relief.at(from?.[0] ?? st.x, from?.[1] ?? st.z), yaw: st.face })
    const limbs: Limb[] = []; let n = 0; for (const [m, joints] of PARTS[id]) for (const j of joints) limbs.push({ bone: n++, g: this.kit.build([{ m, j: [j] }], { split: 2, cells: [.045, .09], key: `${m}:${j}` }) })
    this.puppet = this.puppets.add(limbs, n)
  }
}
