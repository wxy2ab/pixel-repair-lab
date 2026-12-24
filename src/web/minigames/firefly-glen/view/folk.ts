// The people of the town: built from a few parts, painted one by one, and moved by small poses for everything they do.
import * as THREE from 'three'
import { HEAD as HEAD_AT } from '../coast'
import { lookOf, type Folk, type Held } from '../glen'
import { INDOORS } from '../places'
import type { Looks } from '../people'
import type { Act } from '../tales'
import { BRIDGES, PLOTS, plotById } from '../world'
import type { Kit, Part, Paint } from './kit'
import { solidMaterial, type Look } from './look'
import type { Relief } from './maps'
import { PLACE, type Limb, type Puppet, type Puppets } from './puppets'

const TORSO = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, LEG_L = 4, LEG_R = 5, SIX = 6
/** Which hat somebody wears today: their own, one for the job, or a woolly one in winter. */
export const hatFor = (look: Looks, job: string, cold: boolean) => cold ? 'wool' : job === 'farm' || job === 'greenhouse' ? 'straw' : job === 'bakery' ? 'toque' : look.hat
export function personLimbs(kit: Kit, look: Looks, hat: string, scarf: boolean): Limb[] {
  const paint: Paint = { skin: look.skin, hair: look.hairColor, cloth: look.cloth, trim: look.trim }, build = (parts: Part[], more?: Paint) => kit.build(parts.map(p => ({ ...p, paint: { ...paint, ...more } })), { shelter: false, ground: false, split: 3, cells: [.045, .09] })
  const body = look.wear === 'tunic' ? 'folk' : look.wear === 'dress' ? 'folk-dress' : 'folk-coat', limbs: Limb[] = [
    { bone: TORSO, g: build([{ m: body, j: ['torso'] }, ...(scarf ? [{ m: 'wear-scarf', j: ['torso'] }] : [])]) },
    { bone: HEAD, g: build([{ m: 'folk', j: ['head'] }, { m: 'hair-' + look.hair, j: ['head'] }, ...(hat ? [{ m: 'hat-' + hat, j: ['head'] }] : [])], { c9544a: look.trim }) },
    ...([[ARM_L, 'armL'], [ARM_R, 'armR'], [LEG_L, 'legL'], [LEG_R, 'legR']] as const).map(([bone, j]) => ({ bone, g: build([{ m: 'folk', j: [j] }]) }))]
  // Shade under the chin and towards the feet instead of a full search for shelter.
  for (const l of limbs) { const p = l.g.attributes.position, k = l.g.attributes.kind; for (let i = 0; i < p.count; i++) { const y = p.getY(i), n = l.g.attributes.normal.getY(i); k.setZ(i, Math.min(1, (l.bone === HEAD ? .82 + .2 * n : l.bone > ARM_R ? .5 + y * 1.4 : .66 + .5 * y) + .08 * n)) } }
  return limbs
}

/** Everything a pose can bend, in degrees unless it says metres. */
const P = { lean: 0, sway: 1, nod: 2, turn: 3, tip: 4, lp: 5, lr: 6, rp: 7, rr: 8, ll: 9, lg: 10, up: 11, yaw: 12, lie: 13, N: 14 } as const
type Pose = Float32Array
const out = new Float32Array(P.N)
const set = (lean: number, nod: number, lp: number, rp: number, lr = 0, rr = 0) => { out[P.lean] = lean; out[P.nod] = nod; out[P.lp] = lp; out[P.rp] = rp; out[P.lr] = lr; out[P.rr] = rr }
const sit = (low = .17) => { out[P.ll] = 82; out[P.lg] = 78; out[P.up] = -low }
/** Fills `out` with what this person looks like doing `act` at time `t`. */
function posed(act: Act, t: number, own: number, sitting: boolean, kid: boolean, held: Held) {
  out.fill(0); const w = t + own * 7.3, s = Math.sin(w * 2), slow = Math.sin(w * .7), breath = Math.sin(w * 1.7) * 1.2
  switch (act) {
    case 'sleep': out[P.lie] = 1; set(0, 4 + breath, 6, 6, 8, 8); return
    case 'eat': set(3, 4 + Math.max(0, s) * 6, 18, 60 + 32 * Math.max(0, Math.sin(w * 1.6)), 4, 10); break
    case 'sip': set(2, slow * 5, 22, 48 + 44 * Math.max(0, Math.sin(w * .9) - .45) * 1.8, 6, 8); break
    case 'farm': set(24 + 5 * s, 8, 34 + 12 * s, 46 + 12 * Math.sin(w * 2 + .6), 10, 4); out[P.ll] = -6; out[P.lg] = 8; break
    case 'tend': set(15 + 4 * slow, 8, 30 + 8 * s, 50 + 8 * slow, 10, 4); break
    case 'chop': { const k = (w * .55) % 1, up = k < .62 ? k / .62 : 1 - (k - .62) / .1; set(8 + 14 * (1 - Math.max(0, up)), 6, 40 + 92 * Math.max(0, up), 40 + 98 * Math.max(0, up), -8, -8); out[P.ll] = -10; out[P.lg] = 12; break }
    case 'saw': set(20, 6, 46 + 22 * Math.sin(w * 5), 46 + 22 * Math.sin(w * 5), 4, 4); out[P.ll] = -10; out[P.lg] = 14; break
    case 'forge': case 'build': { const k = (w * 1.25) % 1, up = k < .55 ? k / .55 : Math.max(0, 1 - (k - .55) / .12); set(12, 10, 42, 34 + 74 * up, 8, 2); out[P.ll] = -4; out[P.lg] = 8; break }
    case 'pot': case 'bake': case 'mill': set(10, 12, 48 + 9 * Math.sin(w * 3), 48 + 9 * Math.sin(w * 3 + 1.6), 6, 6); break
    case 'paint': set(4, 2 + 4 * slow, 18, 74 + 13 * Math.sin(w * 2.6), 6, 8 + 12 * Math.sin(w * 1.1)); out[P.turn] = 8 * slow; break
    case 'read': case 'learn': set(3, 14, 52, 52, 14, 14); break
    case 'teach': set(0, -2, 14, 70 + 24 * slow, 8, 20); out[P.turn] = 14 * Math.sin(w * .5); break
    case 'fish': set(4, 6, 34, 42 + 3 * slow + (Math.sin(w * .31) > .96 ? 26 : 0), 4, 2); break
    case 'kite': set(-8, -30, 18, 128 + 12 * Math.sin(w * 2.2), 8, 12); out[P.turn] = 9 * slow; out[P.ll] = 6; out[P.lg] = -8; break
    case 'view': set(-3, -7 + 3 * slow, -14, -14, -12, 12); out[P.turn] = 16 * Math.sin(w * .33); break
    case 'watch': set(2, -6, 40 + (Math.sin(w * .6) > .5 ? 20 * s : 0), 40 - (Math.sin(w * .6) > .5 ? 20 * s : 0), 14, -14); break
    case 'act': set(-3 + 5 * slow, -4, 40 + 46 * Math.max(0, slow), held === 'lute' ? 40 + 16 * Math.sin(w * 7) : 70 + 40 * Math.max(0, -slow), 26, 18); out[P.turn] = 14 * slow; break
    case 'play': case 'cheer': { const k = Math.abs(Math.sin(w * (act === 'cheer' ? 4.2 : 3.3))), jump = Math.sin(w * .43) > -.2 || act === 'cheer'; set(0, -8, (jump ? 128 : 20) + 16 * s, (jump ? 128 : 20) - 16 * s, 24, 24); out[P.up] = jump ? k * (kid ? .17 : .12) : 0; out[P.ll] = 12 * s; out[P.lg] = -12 * s; out[P.yaw] = act === 'play' ? 60 * slow : 0; break }
    case 'chat': set(2 + 2 * slow, 5 * Math.sin(w * 2.3), 14 + 34 * Math.max(0, Math.sin(w * .8)), 14 + 40 * Math.max(0, Math.sin(w * .8 + 3)), 8, 8); out[P.turn] = 6 * slow; break
    case 'serve': case 'sell': set(6, 3 * s, 14, 56 + 16 * Math.max(0, slow), 8, 14 + 10 * slow); out[P.turn] = 14 * Math.sin(w * .6); break
    case 'dance': { const b = Math.sin(w * 5.2); set(0, -4, 78 + 40 * Math.sin(w * 2.6), 78 - 40 * Math.sin(w * 2.6), 34, 34); out[P.sway] = 9 * Math.sin(w * 2.6); out[P.up] = Math.abs(b) * .07; out[P.ll] = 22 * b; out[P.lg] = -22 * b; out[P.yaw] = 160 * Math.sin(w * .5); break }
    case 'bathe': set(-8, -8 + 3 * slow, 24, 24, 34, 34); break
    case 'flock': set(2, 0, 8, 62, 6, 10); out[P.turn] = 26 * slow; break
    case 'wish': { const up = Math.sin(w * .55) > -.2 ? 1 : 0; set(-3 * up, up ? -24 : 10, 26 + 14 * up, 26 + 14 * up, 16 * up, 16 * up); out[P.turn] = 10 * slow; break }
    case 'explore': set(6, -4 + 8 * slow, 14, 78, 8, 4); out[P.turn] = 30 * slow; break
    case 'picnic': set(-4, 5 * slow, 18, 34 + 44 * Math.max(0, Math.sin(w * .8)), 14, 10); break
    case 'weave': { const k = Math.sin(w * 2.4); set(8, 8, 56 + 12 * k, 56 - 12 * k, 10 + 14 * k, 10 - 14 * k); out[P.turn] = 9 * k; break }
    case 'fold': { const k = Math.max(0, Math.sin(w * 1.3)); set(10, 14, 52 + 6 * s, 52 + 6 * s, 4 + 20 * k, 4 + 20 * k); break }
    case 'sort': set(4, -4 + 8 * slow, 30, 62 + 44 * Math.sin(w * .9), 8, 6 + 14 * Math.sin(w * .63)); out[P.turn] = 16 * Math.sin(w * .45); break
    case 'grind': { const k = w * 3; set(14, 12, 44 + 10 * Math.cos(k), 44 + 10 * Math.cos(k), 6 + 9 * Math.sin(k), 6 - 9 * Math.sin(k)); out[P.sway] = 3 * Math.sin(k); break }
    case 'pick': { const k = Math.max(0, Math.sin(w * .9)), m = Math.max(0, Math.sin(w * .9 + .7)); set(6 - 10 * k, 8 - 24 * k, 26 + 84 * k, 36 + 92 * m, 10, 10); break }
    case 'stir': { const k = w * 2.1; set(8, 14, 20, 56 + 12 * Math.cos(k), 10, 4 + 16 * Math.sin(k)); out[P.sway] = 2.5 * Math.sin(k); break }
    case 'churn': { const k = Math.sin(w * 3.4); set(8 - 4 * k, 8, 60 + 22 * k, 60 + 22 * k, -4, -4); break }
    case 'carve': set(12, 14, 56, 48 + 16 * Math.abs(Math.sin(w * 6)) * (Math.sin(w * .8) > -.3 ? 1 : 0), 12, 0); out[P.tip] = 7 * slow; break
    case 'blow': { const k = Math.max(0, Math.sin(w * .7)); set(-6 + 8 * k, -6, 80 - 10 * k, 92 - 10 * k, 4, 4 + 8 * Math.sin(w * 3)); out[P.turn] = 10 * slow; break }
    case 'mend': set(10, 16, 50 + 4 * Math.sin(w * 3.1), 56 + 18 * Math.max(0, Math.sin(w * 1.9)), 10, 8); break
    case 'guide': set(0, -4 + 4 * slow, 14 + 20 * Math.max(0, -slow), 74 + 18 * slow, 8, 18 + 18 * Math.sin(w * .7)); out[P.turn] = 22 * Math.sin(w * .5); break
    case 'light': { const k = Math.max(0, Math.sin(w * .6)); set(-2, -12 * k, 20, 58 + 62 * k, 8, 4); break }
    // Hands folded in front, and now and then a slow, deep bow.
    case 'pray': { const k = Math.max(0, Math.sin(w * .34)) ** 2; set(4 + 30 * k, 12 + 8 * k, 62 - 6 * k, 62 - 6 * k, -13, -13); break }
    default: set(breath, 3 * slow, 6 + breath, 6 - breath, 6, 6); out[P.turn] = 14 * Math.sin(w * .4)
  }
  if (sitting) { sit(act === 'bathe' ? .1 : .17); out[P.lean] *= .5 } else if (act === 'picnic') sit(.21)
}

const D = Math.PI / 180, root = new THREE.Matrix4(), torso = new THREE.Matrix4(), limb = new THREE.Matrix4(), a = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
/** `base`, then a turn about the point (x, y, z). */
function hinge(into: THREE.Matrix4, base: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) { a.compose(v.set(x, y, z), q.setFromEuler(e.set(rx * D, ry * D, rz * D, 'YXZ')), one); into.multiplyMatrices(base, a); a.makeTranslation(-x, -y, -z); return into.multiply(a) }

const HELD: readonly Exclude<Held, ''>[] = ['can', 'basket', 'rod', 'hammer', 'axe', 'book', 'lamp', 'loaf', 'cup', 'brush', 'leaf', 'sack', 'pick', 'lute', 'orange']
/** Tools point away from the arm; everything else is kept upright. */
const GRIP: Partial<Record<Held, number>> = { hammer: 62, axe: 62, brush: 40, rod: -8 }

export type Seen = { id: number; x: number; y: number; z: number; face: number; size: number; shown: boolean; below: boolean; room: string }
type Actor = { puppet: Puppet; look: Looks; dress: string; pose: Pose; yaw: number; stride: number; x: number; y: number; z: number; px: number; pz: number; pd: number; py: number; seen: Seen; fresh: boolean }

export class People {
  readonly group = new THREE.Group()
  private readonly actors = new Map<number, Actor>(); private readonly held = new Map<Held, THREE.InstancedMesh>(); private readonly things: THREE.ShaderMaterial
  /** Everybody's place this frame, for bubbles, taps and the following camera. */
  readonly seen = new Map<number, Seen>()
  constructor(look: Look, private readonly kit: Kit, private readonly puppets: Puppets, private readonly relief: Relief, direct: boolean) {
    this.things = solidMaterial(look, { direct, snow: false }); this.group.add(puppets.group)
    for (const h of HELD) { const mesh = new THREE.InstancedMesh(kit.build([{ m: 'held-' + h }], { shelter: false, key: 'held-' + h }), this.things, 24); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; this.held.set(h, mesh); this.group.add(mesh) }
  }
  /** The ground under somebody's feet, bridges included. */
  footing(x: number, z: number) {
    const h = this.relief.at(x, z); if (x < -37) { const r = Math.hypot(x - HEAD_AT.x, z - HEAD_AT.z); if (r < 4.25) return h + .86 * Math.min(1, (4.25 - r) / 1.33) }
    for (const b of BRIDGES) { const dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, len = Math.hypot(dx, dz), k = ((x - b.a.x) * dx + (z - b.a.z) * dz) / (len * len); if (k > -.02 && k < 1.02 && Math.abs((x - b.a.x) * dz - (z - b.a.z) * dx) / len < b.wide) { const c = Math.max(0, Math.min(1, k)); return Math.max(h, b.a.y + (b.b.y - b.a.y) * c + Math.sin(c * Math.PI) * b.rise) } }
    return h
  }
  private spot(x: number, z: number, deep: number, y: number) {
    if (deep > -90) return deep
    if (y) { const p = PLOTS.find(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.w, p.d)); if (p) return this.relief.at(p.x, p.z) + y }
    return this.footing(x, z) + y
  }
  /** Remembers where everybody was before the next step of the simulation. */
  before(folk: readonly Folk[]) { for (const f of folk) { const w = this.actors.get(f.id); if (w) { w.px = f.x; w.pz = f.z; w.pd = f.deep } } }
  update(folk: readonly Folk[], options: { launch?: { who: number; t: number }; now: number; dt: number; part: number; cold: boolean; raining: boolean; peek: string; /** Whether a place is in the picture; people elsewhere are not drawn. */ sees(x: number, y: number, z: number): boolean; /** Too far away for anybody's shadow to show. */ far: boolean }) {
    const { now, dt, part, cold, raining, peek, sees, far } = options, used = new Set<number>(), counts = new Map<Held, number>(), ease = 1 - Math.exp(-dt * 9), inside = new Map<string, number>(); let changing = 0
    for (const f of folk) {
      used.add(f.id); let w = this.actors.get(f.id); const look = w?.look ?? lookOf(f), dress = `${hatFor(look, f.job, cold)}|${cold}|${f.age}`
      // Winter clothes come out of the chests one after the other.
      if (!w || w.dress !== dress && changing++ < 4) {
        const now = w && w.dress.endsWith(f.age) ? look : lookOf(f); w?.puppet.remove()
        const puppet = this.puppets.add(personLimbs(this.kit, now, hatFor(now, f.job, cold), cold), SIX)
        w = { puppet, look: now, dress: `${hatFor(now, f.job, cold)}|${cold}|${f.age}`, pose: w?.pose ?? new Float32Array(P.N), yaw: w?.yaw ?? f.face, stride: 0, x: f.x, y: 0, z: f.z, px: f.x, pz: f.z, pd: f.deep, py: 0, seen: w?.seen ?? { id: f.id, x: f.x, y: 0, z: f.z, face: 0, size: now.size, shown: false, below: false, room: '' }, fresh: true }; this.actors.set(f.id, w); this.seen.set(f.id, w.seen)
      }
      const within = !!f.inside, nooks = within && f.inside === peek ? INDOORS[modelOf(peek)] : undefined, walking = f.way.length > 0, below = f.deep > -90
      let x = f.x, z = f.z, y = 0, face = f.face, act: Act = f.act, sitting = f.sit, place: number = below ? PLACE.hall : PLACE.out
      if (within) {
        const n = inside.get(f.inside) ?? 0; inside.set(f.inside, n + 1); w.puppet.visible = !!nooks; w.seen.shown = !!nooks; w.seen.room = f.inside; w.fresh = true
        if (!nooks) { w.seen.x = x; w.seen.z = z; w.seen.y = this.relief.at(x, z) + 1; continue }
        const beds = nooks.filter(k => k.pose === 'lie'), seats = nooks.filter(k => k.pose !== 'lie'), lying = f.act === 'sleep' && beds.length > 0, k = lying ? beds[0] : seats[n % Math.max(1, seats.length)] ?? nooks[0], p = plotById.get(peek)!, turn = p.face * D, u = k.u + (lying ? (n % 3 - (n ? .5 : 0)) * .3 * Math.cos(k.face * D) : 0), t = k.v - (lying ? (n % 3 - (n ? .5 : 0)) * .3 * Math.sin(k.face * D) : 0)
        x = p.x + u * Math.cos(turn) + t * Math.sin(turn); z = p.z - u * Math.sin(turn) + t * Math.cos(turn); y = this.relief.at(p.x, p.z) + k.y - .02; face = p.face + k.face; sitting = k.pose === 'sit'; place = PLACE.room; if (act === 'sleep' && !lying) { act = 'rest'; sitting = true }
      } else {
        w.puppet.visible = true; w.seen.shown = true; w.seen.room = ''
        if (Math.hypot(f.x - w.px, f.z - w.pz) < 3) { x = w.px + (f.x - w.px) * part; z = w.pz + (f.z - w.pz) * part }
        const deep = below && w.pd > -90 ? w.pd + (f.deep - w.pd) * part : f.deep; y = this.spot(x, z, deep, walking ? 0 : f.y)
      }
      const flight = options.launch, chasing = flight?.who === f.id && act === 'kite'
      if (chasing) {
        // A short run out and a few backward steps, staying on the same patch of meadow.
        const reach = Math.sin(Math.PI * Math.min(1, flight.t / 3))
        x += 1.45 * reach
        y = this.footing(x, z)
        face = 36 + 39 * reach
      }
      const jump = w.fresh || Math.hypot(x - w.x, z - w.z) > 3; if (jump) { w.y = y; w.yaw = face; w.fresh = false } else { const d = Math.hypot(x - w.x, z - w.z); w.stride += d / (w.look.size * .62); w.y += (y - w.y) * Math.min(1, dt * 14) }
      w.x = x; w.z = z; let dy = ((face - w.yaw) % 360 + 540) % 360 - 180; w.yaw += dy * Math.min(1, dt * 8)
      if (walking && !within) { const k = Math.sin(w.stride * Math.PI), run = f.act === 'walk' && raining ? 1.25 : 1; out.fill(0); set(4 * run, 0, 27 * k * run, f.held === 'lamp' ? 70 : f.held === 'sack' ? 64 : f.held && f.held !== 'pick' ? 24 : -27 * k * run, 5, 5); out[P.ll] = -34 * k * run; out[P.lg] = 34 * k * run; out[P.up] = Math.abs(Math.cos(w.stride * Math.PI)) * .03; out[P.sway] = 2.5 * k }
      else posed(act, now, f.id, sitting, f.age === 'kid', f.held)
      if (flight && !within && !below) {
        if (chasing) {
          const stride = Math.sin(w.stride * Math.PI)
          out[P.ll] += 36 * stride
          out[P.lg] -= 36 * stride
          out[P.up] = .045 * Math.abs(stride)
        } else if (act !== 'sleep') {
          out[P.nod] -= 32 * Math.sin(Math.PI * Math.min(1, flight.t / 4))
        }
      }
      const umbrella = raining && !cold && !within && !below && (walking || act === 'view' || act === 'stroll') && (!f.held || f.held === 'pick') && !(f.act === 'play'); if (umbrella) { out[P.rp] = 74; out[P.rr] = 6 }
      const pose = w.pose, k = jump ? 1 : walking ? Math.min(1, ease * 1.8) : ease; for (let i = 0; i < P.N; i++) pose[i] += (out[i] - pose[i]) * (i === P.up || act === 'dance' || act === 'cheer' ? Math.min(1, k * 2.5) : k)
      this.apply(w, pose, x, w.y, z, place); if (!sees(x, w.y, z)) w.puppet.visible = false; w.puppet.mesh.castShadow = this.puppets.cast && !far
      const s = w.seen; s.x = x; s.y = w.y; s.z = z; s.face = w.yaw; s.size = w.look.size; s.below = below
      const item: Held = umbrella ? 'leaf' : act === 'sleep' ? '' : f.held; if (item && (!within || item !== 'can')) this.carry(item, pose[P.rp] + pose[P.lean], counts)
    }
    for (const [id, w] of this.actors) if (!used.has(id)) { w.puppet.remove(); this.actors.delete(id); this.seen.delete(id) }
    for (const [h, mesh] of this.held) { mesh.count = counts.get(h) ?? 0; if (mesh.count) mesh.instanceMatrix.needsUpdate = true }
  }
  /** Draws everybody again who is outdoors, for a picture taken from somewhere else. */
  reveal() { for (const w of this.actors.values()) w.puppet.visible = w.seen.shown; this.puppets.flush() }
  private readonly hand = new THREE.Matrix4()
  private apply(w: Actor, p: Pose, x: number, y: number, z: number, place: number) {
    const s = w.look.size, u = w.puppet
    root.compose(v.set(x, y + p[P.up] * s, z), q.setFromEuler(e.set(-90 * D * p[P.lie], (w.yaw + p[P.yaw]) * D, 0, 'YXZ')), new THREE.Vector3(s, s, s)); if (p[P.lie] > .01) { a.makeTranslation(0, -.5 * p[P.lie], .12 * p[P.lie]); root.multiply(a) }
    hinge(torso, root, 0, .2, 0, p[P.lean], 0, p[P.sway]); u.set(TORSO, torso)
    u.set(HEAD, hinge(limb, torso, 0, .6, 0, p[P.nod], p[P.turn], p[P.tip]))
    u.set(ARM_L, hinge(limb, torso, -.11, .55, 0, -p[P.lp], 0, -p[P.lr])); hinge(limb, torso, .11, .55, 0, -p[P.rp], 0, p[P.rr]); u.set(ARM_R, limb); this.hand.copy(limb)
    u.set(LEG_L, hinge(limb, root, -.08, .24, 0, -p[P.ll], 0, 0)); u.set(LEG_R, hinge(limb, root, .08, .24, 0, -p[P.lg], 0, 0)); u.own(place)
  }
  private carry(item: Held, pitch: number, counts: Map<Held, number>) {
    const mesh = this.held.get(item)!, n = counts.get(item) ?? 0; if (n >= 24) return
    counts.set(item, n + 1); a.compose(v.set(.21, .3, .02), q.setFromEuler(e.set((GRIP[item] ?? pitch) * D, 0, 0)), one); mesh.setMatrixAt(n, limb.multiplyMatrices(this.hand, a))
  }
  dispose() { for (const w of this.actors.values()) w.puppet.remove(); this.actors.clear(); for (const m of this.held.values()) m.dispose(); this.things.dispose() }
}
export const HOME_MODELS = ['cottage-a', 'cottage-b', 'cottage-c'] as const
/** Homes take turns between three shapes. */
export const modelOf = (plot: string) => { const p = plotById.get(plot); return p?.work === 'home' ? HOME_MODELS[(+plot.slice(1) - 1) % 3] : p?.work ?? plot }
