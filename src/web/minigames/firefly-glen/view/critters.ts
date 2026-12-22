// Animals and visitors. They have no part in the simulation: they wander, sleep and get in the way.
import * as THREE from 'three'
import { LANDING, type Guest } from '../glen'
import type { GuestId } from '../words'
import { dice, river, SQUARE, TREE, type XZ } from '../world'
import type { Kit, Paint } from './kit'
import type { Relief } from './maps'
import type { Limb, Puppet, Puppets } from './puppets'

const D = Math.PI / 180, a = new THREE.Matrix4(), b = new THREE.Matrix4(), limb = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
const at = (into: THREE.Matrix4, x: number, y: number, z: number, yaw: number, size: number, pitch = 0, roll = 0) => into.compose(v.set(x, y, z), q.setFromEuler(e.set(pitch * D, yaw * D, roll * D, 'YXZ')), s3.setScalar(size))
const hinge = (into: THREE.Matrix4, base: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry = 0, rz = 0) => { a.compose(v.set(x, y, z), q.setFromEuler(e.set(rx * D, ry * D, rz * D, 'YXZ')), one); into.multiplyMatrices(base, a); a.makeTranslation(-x, -y, -z); return into.multiply(a) }
const turnTo = (yaw: number, to: number, by: number) => { const d = ((to - yaw) % 360 + 540) % 360 - 180; return yaw + Math.max(-by, Math.min(by, d)) }

type Kind = 'hen' | 'duck' | 'sheep' | 'cat' | 'dog' | 'bird' | 'butterfly' | 'fish'
const JOINTS: Record<Kind, readonly string[]> = { hen: ['body', 'head'], duck: ['body', 'head'], sheep: ['body', 'head'], cat: ['body', 'head', 'tail'], dog: ['body', 'head', 'tail'], bird: ['body', 'wingL', 'wingR'], butterfly: ['body', 'wingL', 'wingR'], fish: ['body', 'tail'] }
const COUNT: Record<Kind, number> = { hen: 4, duck: 4, sheep: 4, cat: 2, dog: 1, bird: 9, butterfly: 10, fish: 5 }
type Animal = { x: number; z: number; y: number; yaw: number; tx: number; tz: number; wait: number; own: number; step: number; up: number; mood: number }
export type Scene = { now: number; dt: number; hour: number; season: number; wet: boolean; ice: number; sheep: boolean; kids: readonly XZ[]; perches: readonly (XZ & { y: number })[]; splash(x: number, z: number, big: number): void }

export class Critters {
  private readonly packs = new Map<Kind, { puppet: Puppet; list: Animal[] }>(); private readonly roll = dice(8128)
  constructor(kit: Kit, puppets: Puppets, private readonly relief: Relief) {
    const wings: Paint[] = [{ edba52: [.95, .62, .3] }, { edba52: [.95, .9, .6] }, { edba52: [.6, .7, .95] }, { edba52: [.96, .95, .92] }, { edba52: [.92, .5, .6] }]
    for (const kind of Object.keys(JOINTS) as Kind[]) {
      const joints = JOINTS[kind], limbs: Limb[] = []
      for (let i = 0; i < COUNT[kind]; i++) for (const [k, j] of joints.entries()) { const paint = kind === 'butterfly' ? wings[i % 5] : undefined; limbs.push({ bone: i * joints.length + k, g: kit.build([{ m: kind, j: [j], paint }], { split: 9, shelter: kind !== 'butterfly' && kind !== 'fish', ground: false, key: `${kind}:${j}:${kind === 'butterfly' ? i % 5 : ''}` }) }) }
      const puppet = puppets.add(limbs, joints.length * COUNT[kind]); if (kind === 'butterfly' || kind === 'fish') puppet.mesh.castShadow = false
      this.packs.set(kind, { puppet, list: Array.from({ length: COUNT[kind] }, (_, i) => this.born(kind, i)) })
    }
  }
  private born(kind: Kind, i: number): Animal { const c = this.den(kind, i); return { x: c.x, z: c.z, y: 0, yaw: this.roll() * 360, tx: c.x, tz: c.z, wait: this.roll() * 4, own: this.roll() * 10, step: 0, up: 0, mood: 0 } }
  /** The middle of where an animal likes to be. */
  private den(kind: Kind, i: number): XZ & { r: number } {
    switch (kind) {
      case 'hen': return i < 2 ? { x: 1, z: 9.7, r: 1.3 } : { x: -23.2, z: -4.6, r: 1.3 }
      case 'sheep': return { x: -30.7, z: -11.7, r: 2.3 }
      case 'cat': return i ? { x: 8.6, z: -4.2, r: 1.6 } : { x: 1.2, z: 6.4, r: 1.8 }
      case 'dog': return { x: 17.2, z: .4, r: 1.6 }
      case 'butterfly': return [{ x: -20, z: -1.6, r: 3 }, { x: 22.6, z: 11.4, r: 3 }, { x: -6.6, z: -3, r: 2 }, { x: 7.8, z: 8.6, r: 2 }, { x: 15.8, z: 4.6, r: 2 }][i % 5]
      default: return { x: 0, z: 0, r: 1 }
    }
  }
  update(s: Scene) {
    const night = s.hour > 20.3 || s.hour < 5.4
    for (const [kind, { puppet, list }] of this.packs) {
      const shown = kind === 'sheep' ? s.sheep : kind === 'butterfly' ? s.season < 2 && !s.wet && s.hour > 7 && s.hour < 18.5 : kind === 'bird' ? !night : kind === 'fish' ? s.ice < .3 : true
      puppet.visible = shown; if (!shown) continue
      const n = JOINTS[kind].length
      for (const [i, p] of list.entries()) {
        if (kind === 'bird') this.bird(p, i, s, puppet); else if (kind === 'fish') this.fish(p, i, s, puppet); else if (kind === 'duck') this.duck(p, i, s, puppet, night)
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
    // Ducks drift along the slow water below the stone bridge.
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
}

// ---- Visitors --------------------------------------------------------------------------------------------------------
const PARTS: Record<GuestId, readonly (readonly [string, readonly string[]])[]> = { stag: [['stag', ['body', 'head', 'front', 'back']]], koi: [['koi', ['front', 'middle', 'tail']]], giant: [['giant', ['body', 'head', 'armL', 'armR', 'legL', 'legR']]], band: [['raccoon', ['body', 'head', 'tail']], ['raccoon', ['body', 'head', 'tail']], ['raccoon', ['body', 'head', 'tail']], ['drum', ['root']]], owl: [['owl', ['body', 'head', 'wingL', 'wingR']]], pedlar: [['balloon', ['root', 'glow']], ['hedgehog', ['body', 'head']]] }
/** Where a visitor waits for an answer. */
export const STATION: Record<GuestId, XZ & { face: number }> = { stag: { x: -9.6, z: -12.6, face: 60 }, koi: { x: 0, z: 0, face: 0 }, giant: { x: 17, z: -13.6, face: -10 }, band: { x: SQUARE.x + .6, z: SQUARE.z + 2.9, face: 8 }, owl: { x: TREE.x + 3.9, z: TREE.z + .5, face: 10 }, pedlar: { x: LANDING.x, z: LANDING.z, face: -30 } }
export class Visitors {
  private puppet: Puppet | null = null; private id: GuestId | '' = ''; private clock = 0; private readonly here = { x: 0, y: 0, z: 0, yaw: 0 }; private step = 0; private leaving = 0
  /** Where to point at and tap; null when nobody is visiting. */
  readonly spot = { x: 0, y: 0, z: 0, r: 0 }
  constructor(private readonly kit: Kit, private readonly puppets: Puppets, private readonly relief: Relief) {}
  update(guest: Guest | null, s: { now: number; dt: number; site: XZ | null; kids: readonly XZ[] }) {
    if (guest && guest.id !== this.id) this.welcome(guest.id)
    if (!guest && this.id) { this.leaving += s.dt; if (this.leaving > 3.4) { this.puppet?.remove(); this.puppet = null; this.id = ''; this.spot.r = 0; return } }
    const p = this.puppet, id = this.id; if (!p || !id) return
    this.clock += s.dt; const t = this.clock, faded = Math.max(0, 1 - t / 2.2, this.leaving / 3.2); p.own(0, faded); const said = guest?.answer ?? '', h = this.here, st = STATION[id]
    const go = (x: number, z: number, speed: number, yaw?: number) => { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), by = Math.min(d, speed * s.dt); if (d > .06) { h.x += dx / d * by; h.z += dz / d * by; h.yaw = turnTo(h.yaw, Math.atan2(dx, dz) / D, s.dt * 160); this.step += by; return true } if (yaw !== undefined) h.yaw = turnTo(h.yaw, yaw, s.dt * 90); return false }
    if (id === 'stag') {
      const kid = s.kids[0], run = said === 'b', walking = run ? go(6 + Math.cos(t * .45) * 17, -2 + Math.sin(t * .45) * 9, 4.4) : said === 'a' ? go(TREE.x + 2.6, TREE.z + 5.4, 1.4, 200) : go(st.x, st.z, 1.3, st.face), k = Math.sin(this.step * 3.4), rest = said === 'a' && !walking ? 1 : 0; void kid
      h.y = this.relief.at(h.x, h.z); at(b, h.x, h.y - rest * .62 + (walking ? Math.abs(k) * .05 : 0), h.z, h.yaw, 1); p.set(0, b); p.set(1, hinge(limb, b, 0, 1.2, .45, rest * 16 + 5 * Math.sin(s.now * .7) + (walking ? 6 * k : 0), 12 * Math.sin(s.now * .4))); p.set(2, hinge(limb, b, 0, .82, .36, rest ? -84 : walking ? 32 * k : 0)); p.set(3, hinge(limb, b, 0, .82, -.42, rest ? 84 : walking ? -32 * k : 0)); this.point(h.x, h.y + 1.6, h.z, 1.3)
    } else if (id === 'koi') {
      const w = t * .2, low = said === 'a' ? 3.4 : said === 'b' ? 1.6 : 7.4, cx = said === 'a' ? -23 : said === 'b' ? -10 : -2, cz = said === 'a' ? 10 : said === 'b' ? 6 : 0, rx = said ? 6 : 22, rz = said ? 5 : 13, x = cx + Math.sin(w) * rx, z = cz + Math.cos(w) * rz, ease = Math.min(1, s.dt * .8); h.x += (x - h.x) * ease; h.z += (z - h.z) * ease; h.y += (low + Math.sin(t * .6) * .9 - h.y) * ease; h.yaw = turnTo(h.yaw, Math.atan2(x - h.x, z - h.z) / D, s.dt * 90)
      const wave = Math.sin(t * 2.4), big = 1.35; at(b, h.x, h.y + 1, h.z, h.yaw, big, 6 * Math.cos(t * .6), 10); p.set(1, b); p.set(0, hinge(limb, b, 0, 0, .3, 0, -9 * wave)); p.set(2, hinge(limb, b, 0, 0, -.3, 0, 20 * Math.sin(t * 2.4 - .9))); this.point(h.x, h.y + 1, h.z, 1.8)
    } else if (id === 'giant') {
      const to = said === 'a' && s.site ? { x: s.site.x - 3.4, z: s.site.z + 2.6 } : said === 'b' ? { x: -6.2, z: 3.8 } : st, walking = go(to.x, to.z, 1.5, said === 'a' ? 60 : said === 'b' ? -90 : st.face), k = Math.sin(this.step * 1.7), sits = said === 'b' && !walking ? 1 : 0, lift = said === 'a' && !walking ? 70 + 40 * Math.sin(s.now * 1.2) : 0
      h.y += (this.relief.at(h.x, h.z) - h.y) * Math.min(1, s.dt * 6); at(b, h.x, h.y + (walking ? Math.abs(k) * .1 : 0) - sits * .62, h.z, h.yaw, 1, 0, walking ? 3 * k : 0); p.set(0, b); p.set(1, hinge(limb, b, 0, 2.1, .3, 4 * Math.sin(s.now * .6), 16 * Math.sin(s.now * .35))); p.set(2, hinge(limb, b, -.85, 1.8, .1, walking ? 22 * k : -lift, 0, 2 * Math.sin(s.now))); p.set(3, hinge(limb, b, .85, 1.8, .1, walking ? -22 * k : -lift, 0, -2 * Math.sin(s.now))); p.set(4, hinge(limb, b, -.42, .8, 0, sits ? -80 : walking ? -24 * k : 0)); p.set(5, hinge(limb, b, .42, .8, 0, sits ? -80 : walking ? 24 * k : 0)); this.point(h.x, h.y + 2, h.z, 1.8)
    } else if (id === 'band') {
      const y = this.relief.at(st.x, st.z), beat = s.now * (said ? 7 : 3)
      for (let i = 0; i < 3; i++) { const x = st.x + (i - 1) * 1.05, z = st.z + (i === 1 ? .3 : 0), hop = Math.abs(Math.sin(beat + i * .5)) * (said ? .12 : .03); at(b, x, y + hop, z, st.face + 180 + (i - 1) * -16 + (said ? 12 * Math.sin(beat * .5 + i) : 0), 1.25, 0, 4 * Math.sin(beat + i)); p.set(i * 3, b); p.set(i * 3 + 1, hinge(limb, b, 0, .48, 0, 8 * Math.sin(beat + i), 10 * Math.sin(beat * .5 + i))); p.set(i * 3 + 2, hinge(limb, b, 0, .2, -.14, 0, 26 * Math.sin(beat * .7 + i))); if (i === 1) p.set(9, b) } this.point(st.x, y + .8, st.z, 1.6)
    } else if (id === 'owl') {
      const come = Math.min(1, t / 5), m = come * come * (3 - 2 * come), away = this.leaving / 3, x = st.x + (1 - m) * 16 + away * away * 26, y = 7.6 + (1 - m) * 9 + away * away * 9 + this.relief.at(TREE.x, TREE.z), z = st.z + (1 - m) * 14 - away * away * 12, flies = come < 1 || away > 0, flap = flies ? 50 * Math.sin(s.now * 8) + 30 : 0
      at(b, x, y, z, flies ? away ? 120 : 220 : st.face, 1.1, flies ? 24 : 0); p.set(0, b); p.set(1, hinge(limb, b, 0, .95, 0, 4 * Math.sin(s.now), flies ? 0 : 60 * Math.sin(s.now * .3))); p.set(2, hinge(limb, b, -.32, .95, 0, 0, 0, -flap)); p.set(3, hinge(limb, b, .32, .95, 0, 0, 0, flap)); this.point(x, y + .7, z, 1.3)
    } else {
      const come = Math.min(1, t / 7), m = come * come * (3 - 2 * come), away = this.leaving / 3.2, x = st.x + (1 - m) * 11 + away * 3, z = st.z + (1 - m) * 6, ground = this.relief.at(st.x, st.z), y = ground + (1 - m) * 15 + away * 7 + (come >= 1 && !away ? .02 * Math.sin(s.now) : .15 * Math.sin(s.now * 1.2)); at(b, x, y, z, st.face, 1, 0, (1 - m) * 6 * Math.sin(s.now)); p.set(0, b); p.set(1, b)
      const out = come >= 1 && !away ? 1 : 0; at(b, x + out * -1.5, out ? ground : y + .16, z + out * 1.1, st.face + 10 * Math.sin(s.now * .5), 1.15); p.set(2, b); p.set(3, hinge(limb, b, 0, .4, .05, 5 * Math.sin(s.now * 1.4), 18 * Math.sin(s.now * .6))); this.point(x, y + 2.4, z, 2)
    }
  }
  private point(x: number, y: number, z: number, r: number) { this.spot.x = x; this.spot.y = y; this.spot.z = z; this.spot.r = r }
  private welcome(id: GuestId) {
    this.puppet?.remove(); this.id = id; this.clock = 0; this.leaving = 0; this.step = 0; const st = STATION[id]; Object.assign(this.here, { x: id === 'stag' ? -14 : id === 'koi' ? -34 : st.x, z: id === 'stag' ? -16.5 : id === 'koi' ? 26 : st.z, y: id === 'koi' ? -9 : this.relief.at(st.x, st.z), yaw: st.face })
    const limbs: Limb[] = []; let n = 0; for (const [m, joints] of PARTS[id]) for (const j of joints) limbs.push({ bone: n++, g: this.kit.build([{ m, j: [j] }], { split: 2, key: `${m}:${j}` }) })
    this.puppet = this.puppets.add(limbs, n)
  }
}
