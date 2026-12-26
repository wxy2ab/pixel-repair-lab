// The dead. Whoever falls goes down the way his body would and the way he was struck: a shell throws a runt across the road and only
// knocks a giant over. His colours go out with the blow and the ground presses him flat, so nothing he held stands up. What stays for
// five seconds is a rough grey trace, a third of a body above the road, so a charge that was cut down can still be seen.
import * as THREE from 'three'
import { Batch } from './batches'
import type { BossBody } from './bosslook'
import type { GameEvent } from './engine'
import type { Effects } from './fx'
import { LAID, laid } from './laid'
import type { LordPose } from './lordPose'
import type { EnemyDef, Point, TowerKind } from './types'

/** How an enemy goes down, by body: soldiers topple, stone crumbles, slime splats, bones scatter, spirits rise and fade, critters end up on
 * their backs, flyers drop out of the sky, fire flares out and carts break down. 'sink' is for any other way of leaving the road. */
export type DeathStyle = 'topple' | 'crumble' | 'splat' | 'bones' | 'fade' | 'flip' | 'fall' | 'burst' | 'wreck' | 'sink'
const styles = (style: DeathStyle, ...models: string[]) => Object.fromEntries(models.map(m => [m, style])) as Record<string, DeathStyle>
const DEATH_STYLE: Partial<Record<string, DeathStyle>> = {
  ...styles('crumble', 'golem', 'gargoyle', 'magmabrute', 'tortoise', 'treantking', 'copperman', 'puppet', 'testudo', 'hushstone', 'hourmummy', 'nestdoll', 'mimic'),
  ...styles('splat', 'slime', 'mudling', 'slimeking', 'krakenspawn', 'grublet', 'waxrunner', 'silkworm'),
  ...styles('bones', 'skeleton', 'lich'),
  ...styles('fade', 'wraith', 'warlock', 'shaman', 'summoner', 'foxspirit', 'demon', 'demonking', 'nightwalker', 'exorcist', 'mirrormage', 'fogbearer', 'soulbanner', 'phantom', 'twofold',
    'shadestitcher', 'lumenjelly', 'cloudsheep', 'cloudray'),
  ...styles('burst', 'emberling', 'gremlin', 'imp', 'phoenix', 'powderimp', 'emberchick'),
  ...styles('flip', 'rat', 'scarab', 'spider', 'crab', 'scorpion', 'badger', 'salamander', 'hyena', 'leaper', 'shutshell', 'eggmother', 'slimesnail', 'briarback', 'lodecrab', 'scapegoat', 'ninecat',
    'spelltoad', 'armyant', 'nullhound', 'spurox'),
  ...styles('wreck', 'ramcrew', 'chariot', 'warwagon', 'sailcart', 'airbarge'),
  kite: 'fall',
}
/** Armoured demons of a boss's size come down like a tower instead of floating off. */
const GIANT_DEATH: Partial<Record<string, DeathStyle>> = { demon: 'topple', demonking: 'topple' }
export const deathStyleOf = (model: string, flying: boolean, boss: boolean): DeathStyle =>
  (boss ? GIANT_DEATH[model] : undefined) ?? DEATH_STYLE[model] ?? (flying ? 'fall' : 'topple')
export const deathStyle = (def: EnemyDef): DeathStyle => deathStyleOf(def.model, !!def.flying, !!def.boss)

/** Seconds until it is down, by style. Whoever is thrown takes as long as the flight lasts. */
const DOWN: Record<DeathStyle, number> = { topple: .55, crumble: .6, splat: .2, bones: .35, fade: 1.5, flip: .4, fall: .6, burst: .3, wreck: .5, sink: .5 }
/** Spirits and flames leave nothing behind. */
const LEAVES_NOTHING = new Set<DeathStyle>(['fade', 'burst', 'sink'])
/** Seconds until the ground has taken the body and its trace has come out, seconds the trace lies there, and how long it takes to go under. */
const MELTS = .34, LIES = 5, SINKS = .9
/** Seconds before the landing from which on the body is pressed flat, and how long the blow leaves it its own colours. */
const LEAD = .2, FLASH = .1
/** So many traces may lie about at once and so many on one spot; past that the oldest go under early. */
const ROOM = 240, HEAP = 3
const FALL = 13

/** What is left lying of a body: the parts of models/hero-towers/remains.sculta. */
export const TRACES = ['person', 'curled', 'giant', 'beast', 'wings', 'shell', 'rubble', 'puddle', 'bones', 'wreck'] as const
export type Trace = typeof TRACES[number]
const TRACE_STYLE: Partial<Record<DeathStyle, Trace>> = { topple: 'person', crumble: 'rubble', splat: 'puddle', bones: 'bones', flip: 'beast', fall: 'wings', wreck: 'wreck' }
const traces = (trace: Trace, ...models: string[]) => Object.fromEntries(models.map(m => [m, trace])) as Record<string, Trace>
/** Whose body is another than the way it falls says; the player's own soldiers among them. */
const TRACE_MODEL: Partial<Record<string, Trace>> = {
  ...traces('shell', 'scarab', 'spider', 'crab', 'scorpion', 'lodecrab', 'armyant', 'eggmother', 'slimesnail', 'shutshell'),
  ...traces('beast', 'wolf', 'boarrider', 'ironhide', 'warlord', 'hydra', 'cavalry', 'horsearcher', 'bear', 'whitetiger'),
  ...traces('wreck', 'kite', 'mimic', 'puppet'),
  ...traces('bones', 'skeleton', 'skeletonguard'),
  treant: 'rubble', angel: 'wings',
}
/** The trace of this body, or null when it leaves none. */
export function traceOf(model: string, style: DeathStyle, big = false): Trace | null {
  if (LEAVES_NOTHING.has(style)) return null
  const trace = TRACE_MODEL[model] ?? TRACE_STYLE[style]!
  return trace === 'person' && big ? 'giant' : trace
}
/** How long the trace of a body is that was so tall and so long. The bigger the body, the smaller its share: a giant must not cover the road.
 * A banner or stilts make nobody's body longer. */
export const traceLength = (h: number, long: number) => Math.min(2.2, .8 * Math.max(long, Math.min(h, long * 1.25 + .6)) ** .7)

/** What struck it down: the direction away from the blow, how hard it was, and whether it went off in the middle of a crowd. */
export interface Blow { dx: number; dz: number; force: number; blast: boolean }
export const NO_BLOW: Blow = { dx: 0, dz: 0, force: 0, blast: false }
/** How far a tower's shot throws whoever it kills. Whatever is not listed lets him drop where he stands. */
const PUNCH: Partial<Record<TowerKind, number>> = { ballista: 1.25, cannon: 1.5, bomb: 1.6, rocket: 1.5, balloon: 1.3, sentinel: .8, archer: .45, watchtower: .5, mage: .7, elemental: .7, fire: .5 }

type Kill = Extract<GameEvent, { t: 'kill' }>
interface Burst { x: number; z: number; r: number; power: number }
/** Reads from the events of one step where the great blows went off, so that everybody who fell to one flies away from it. */
export function burstsOf(events: readonly GameEvent[], hero: { x: number; z: number }): Burst[] {
  const out: Burst[] = []
  for (const ev of events) {
    if (ev.t === 'impact') out.push({ x: ev.x, z: ev.z, r: ev.r, power: 1.3 })
    else if (ev.t === 'fx' && (ev.r ?? 0) > .9) out.push({ x: ev.x, z: ev.z, r: ev.r!, power: ev.name === 'explosion' || ev.name === 'dynamite' ? 1.9 : ev.name === 'arrowhit' ? .5 : 1.2 })
    else if (ev.t === 'trick' && ev.show === 'boom') out.push({ x: ev.tx, z: ev.tz, r: ev.n ?? 1.5, power: 1.6 })
    // What he does with his own body goes out from him.
    else if (ev.t === 'skill' && Math.hypot(ev.x - hero.x, ev.z - hero.z) < 1) out.push({ x: ev.x, z: ev.z, r: 3, power: 1.2 })
  }
  return out
}
export function blowOf(ev: Kill, bursts: readonly Burst[]): Blow {
  for (const b of bursts) {
    const dx = ev.x - b.x, dz = ev.z - b.z, d = Math.hypot(dx, dz)
    if (d > b.r + .6) continue
    return { dx: dx / (d || 1), dz: dz / (d || 1), force: b.power * (1 - .5 * d / (b.r + .6)), blast: true }
  }
  const force = ev.towerKind ? PUNCH[ev.towerKind] ?? 0 : ev.byHero ? .95 : .3
  if (!ev.from || force <= 0) return NO_BLOW
  const dx = ev.x - ev.from.x, dz = ev.z - ev.from.z, d = Math.hypot(dx, dz) || 1
  return { dx: dx / d, dz: dz / d, force, blast: false }
}

/** What the renderer last knew of it. */
export interface Remains {
  /** One of the player's soldiers. */
  own?: boolean
  lord?: string; pose?: LordPose
  model: string; joint: string; x: number; y: number; z: number; heading: number; scale: number; flying: boolean; tint?: string
  body: BossBody | null; style: DeathStyle; blow: Blow; char: boolean; cold: boolean
  /** Height of the body itself, half its thickness when it lies, its length on the ground, and how little a blow moves it (1 for a runt). */
  h: number; thick: number; long: number; light: number
}
interface Body extends Remains {
  t: number; side: number; landed: number
  /** When it hits the ground, and its trace once that is out. */
  hits: number; left: Lying | null | undefined
  /** Seconds until it lies still, seconds in the air of them, whole turns on the way, how far it is thrown and how fast it goes up. */
  down: number; air: number; turns: number; far: number; up: number
}
interface Lying {
  trace: Trace; x: number; z: number; turn: number; size: number; tone: THREE.Color; t: number
  /** Seconds it takes to come out of the ground, when it starts to go under, and how long it smokes. */
  rises: number; until: number; smokes: number
  /** Where he stood who lies here, for whoever wakes him. */
  fromX: number; fromZ: number
}

const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _axis = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _s = new THREE.Vector3()
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color()
const clamp = (v: number) => Math.max(0, Math.min(1, v))

/** Its faces from the lowest to the highest. Traces write no depth, so that every ring and spell circle is painted over them, and what is
 * drawn last lies on top. */
function fromBelow(g: THREE.BufferGeometry) {
  const at = g.getAttribute('position'), color = g.getAttribute('color'), level = (i: number) => at.getY(i * 3) + at.getY(i * 3 + 1) + at.getY(i * 3 + 2)
  const order = Array.from({ length: at.count / 3 }, (_, i) => i).sort((a, b) => level(a) - level(b)), out = new THREE.BufferGeometry()
  for (const [name, from] of [['position', at], ['color', color]] as const) {
    const to = new Float32Array(at.count * 3)
    order.forEach((face, i) => { for (let k = 0; k < 9; k++) to[i * 9 + k] = from.array[face * 9 + k] })
    out.setAttribute(name, new THREE.BufferAttribute(to, 3))
  }
  return out
}
/** A dark spot that fades towards its edge, one metre across. */
function smudge() {
  const g = new THREE.CircleGeometry(.5, 14).rotateX(-Math.PI / 2), n = g.getAttribute('position').count, rgba = new Float32Array(n * 4)
  rgba[3] = 1
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4))
  return g
}

export class Fallen {
  private readonly bodies: Body[] = []
  private readonly traces: Lying[] = []
  private readonly shapes = new Map<Trace, Batch | null>()
  private readonly earth = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...LAID })
  private readonly shade: Batch
  private readonly marks: { x: number; z: number; r: number; t: number; dur: number; turn: number }[] = []
  private readonly scorch: Batch
  private dust = 0

  /** `shape` gives the form of a trace; `wet` says whether a place is under water and how that looks; `beside` finds the nearest place
   * for a trace that has this radius, off the raised footings of the towers and the walls of the bridges. */
  constructor(private readonly fx: Effects, private readonly parent: THREE.Object3D, private readonly shake: (power: number) => void,
    private readonly shape: (trace: Trace) => THREE.BufferGeometry | null, private readonly wet: (p: Point) => { glint: string; shallow: string } | null = () => null,
    private readonly beside: (p: Point, r: number) => Point = p => p) {
    // A ragged blot, darkest in the middle.
    const blot = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), at = blot.getAttribute('position')
    for (let i = 1; i < at.count; i++) { const k = 1 + Math.sin(i * 2.7) * .1 + Math.sin(i * 5.1) * .08; at.setXYZ(i, at.getX(i) * k, 0, at.getZ(i) * k) }
    this.scorch = new Batch(blot, laid(0x120d0a, .38), parent, 24)
    this.shade = new Batch(smudge(), laid(0xffffff, .42, { vertexColors: true }), parent, 48)
    // First soot and shade, then the traces, then everything else that is painted on the ground.
    this.scorch.mesh.renderOrder = -3
    this.shade.mesh.renderOrder = -2
  }

  /** Bodies still on their way down or into the ground, and traces lying about. */
  get falling() { return this.bodies.length }
  get lying() { return this.traces.length }

  add(r: Remains) {
    const { style, blow, body } = r, reduced = this.fx.reduced
    const b: Body = { ...r, t: 0, side: Math.random() < .5 ? -1 : 1, landed: 0, down: DOWN[style] * (body ? 1.2 + body.tier * .45 : 1), hits: 0, left: undefined, air: 0, turns: 0, far: 0, up: 0 }
    const force = reduced || body ? 0 : blow.force * r.light
    if ((style === 'topple' || style === 'flip' || style === 'fall') && (force > .25 || style === 'fall')) {
      // The blow lifts it off its feet: it flies, turns over, bounces once and stays down.
      const start = style === 'fall' ? r.y : r.h / 2, end = this.restingAt(b)
      b.up = 1 + 2.7 * force + Math.random() * .8
      b.air = (b.up + Math.sqrt(b.up * b.up + 2 * FALL * Math.max(0, start - end))) / FALL
      b.far = (.5 + 1.5 * force) * b.air * (.85 + Math.random() * .4)
      b.turns = force > .95 ? 1 : 0
      b.down = b.air + .22
      if (!blow.dx && !blow.dz) { const a = Math.random() * Math.PI * 2; b.blow = { ...blow, dx: Math.sin(a), dz: Math.cos(a) } }
    } else if (!blow.dx && !blow.dz) {
      // Nobody in particular: it goes over to one side of the road.
      const a = r.heading + b.side * (1.2 + Math.random() * .7)
      b.blow = { ...blow, dx: Math.sin(a), dz: Math.cos(a) }
    }
    b.hits = b.air || (style === 'topple' ? b.down * .8 : b.down)
    if (style === 'burst' || r.char) this.mark(r.x, r.z, Math.min(1.6, .55 + r.h * .4))
    this.bodies.push(b)
  }
  /** Leaves the trace of the body in _m, which is down now. */
  private leave(b: Body): Lying | null {
    let trace = traceOf(b.model, b.style, !!b.body || (b.h > 2 && b.thick > .28 && b.long > 1.4))
    if (!trace) return null
    // Whoever lies has his head where his height points to; whoever sank down in his place looks the way he did.
    const e = _m.elements, tall = Math.hypot(e[4], e[5], e[6]) || 1, upX = e[4] / tall, upZ = e[6] / tall, lies = Math.hypot(upX, upZ) > .7
    const size = traceLength(b.h, b.long) * (.93 + Math.random() * .14), { x, z } = this.beside({ x: e[12] + upX * b.h / 2, z: e[14] + upZ * b.h / 2 }, size * .36)
    const water = this.wet({ x, z })
    if (water) {
      // Nothing lies on water: it goes under with a ring and a few drops.
      this.fx.ring(x, z, .2, .5 + b.long * .5, water.glint, .6, .6)
      this.fx.burst(x, .12, z, water.shallow, 6, 2.2, { size: .16, gravity: 7, life: .5 })
      return null
    }
    if (trace === 'person' && Math.random() < .5) trace = 'curled'
    const tone = new THREE.Color().setScalar(.8 + Math.random() * .22), rises = this.melts(b)
    if (b.char) tone.multiplyScalar(.55)
    else if (b.cold) tone.multiplyScalar(1.12).multiply(_c.setRGB(.93, 1, 1.09))
    const lying: Lying = {
      trace, x, z, turn: Math.atan2(lies ? upX : e[8], lies ? upZ : e[10]) + (Math.random() - .5) * .5, size, tone, t: 0, rises, until: rises + LIES * (b.body ? 1.25 : 1),
      smokes: b.style === 'wreck' ? 2.6 : b.char ? 2 : 0, fromX: b.x + b.blow.dx * b.far, fromZ: b.z + b.blow.dz * b.far,
    }
    this.traces.push(lying)
    for (let i = this.traces.length - 1, on = 0; i >= 0; i--) {
      const o = this.traces[i]
      if (this.traces.length - i > ROOM || (Math.hypot(o.x - x, o.z - z) < size * .45 && ++on > HEAP)) o.until = Math.min(o.until, Math.max(o.t, o.rises))
    }
    return lying
  }
  /** Soot on the road. Where some lies already it spreads a little instead of getting blacker. */
  mark(x: number, z: number, r: number, dur = 5) {
    for (const k of this.marks) {
      if (k.dur - k.t < 1.2 || Math.hypot(k.x - x, k.z - z) > (k.r + r) * .55) continue
      k.r = Math.min(2.2, Math.max(k.r, r) + .06)
      k.dur = k.t + dur
      return
    }
    if (this.marks.length > 40) this.marks.shift()
    this.marks.push({ x, z, r, t: 0, dur, turn: Math.random() * 6.28 })
  }
  /** Somebody gets up again from here: his body goes with him. */
  rouse(x: number, z: number, r = 1.1) {
    let body: Body | undefined, trace: Lying | undefined, far = r * r
    for (const b of this.bodies) {
      const d = (b.x + b.blow.dx * b.far - x) ** 2 + (b.z + b.blow.dz * b.far - z) ** 2
      if (d < far) { far = d; body = b; trace = b.left ?? undefined }
    }
    for (const o of this.traces) {
      const d = (o.fromX - x) ** 2 + (o.fromZ - z) ** 2
      if (d < far) { far = d; trace = o; body = undefined }
    }
    if (body) this.bodies.splice(this.bodies.indexOf(body), 1)
    if (trace) this.traces.splice(this.traces.indexOf(trace), 1)
  }

  /** Seconds the ground needs for this body. */
  private melts(b: Body) { return b.body ? MELTS * (1.4 + b.body.tier * .5) : MELTS }
  /** The height of its middle once it lies. */
  private restingAt(b: Remains) { return b.style === 'flip' ? b.h * .42 : b.thick }

  /** `push` draws a body with this matrix and colour, `wings` being how far its wings are raised and `grey` whether its own colours are gone. */
  draw(dt: number, push: (b: Remains, m: THREE.Matrix4, color: THREE.Color, wings: number, grey: boolean) => void, tint: (color: string | undefined) => THREE.Color) {
    this.dust = Math.max(0, this.dust - dt)
    this.scorch.begin()
    for (let i = 0; i < this.marks.length; i++) {
      const k = this.marks[i]
      k.t += dt
      if (k.t > k.dur) { this.marks.splice(i--, 1); continue }
      const r = k.r * Math.min(1, k.t * 9) * Math.min(1, (k.dur - k.t) / 1.2)
      _m.compose(_v.set(k.x, .05, k.z), _q.setFromAxisAngle(_y, k.turn), _s.set(r, 1, r))
      this.scorch.push(_m, WHITE)
    }
    this.scorch.end()
    this.drawTraces(dt)
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i], nothing = LEAVES_NOTHING.has(b.style)
      b.t += dt
      if (nothing && b.t > b.down) { this.bodies.splice(i--, 1); continue }
      this.pose(b, dt)
      if (!nothing && b.t >= b.down && b.left === undefined) b.left = this.leave(b)
      if (!nothing && b.t > b.down + this.melts(b)) { this.bodies.splice(i--, 1); continue }
      const k = Math.min(1, b.t / b.down), grey = !nothing && b.t > FLASH
      _c.copy(tint(b.tint))
      if (b.style === 'fade') _c.multiplyScalar(1.3 - k * 1.15)
      else if (b.style === 'burst') _c.multiplyScalar(2.2 - k * 1.6)
      // The blow lights it up, and with that its colours are gone.
      else if (!grey) _c.multiplyScalar(1 + 1.3 * Math.max(0, 1 - b.t / FLASH))
      else _c.setScalar((b.char ? .45 : b.cold ? 1.15 : .95) * (.75 + .25 * (.2126 * _c.r + .7152 * _c.g + .0722 * _c.b)) * (1.25 - .3 * k))
      if (!nothing) this.press(b)
      push(b, _m, _c, b.style === 'fall' ? .5 * Math.sin(b.t * 30) * (1 - k) - .12 * k : 0, grey)
    }
  }
  /** The ground takes the body in _m: it gets flatter from just before it lands, so that no pike stands up out of it, and then goes under
   * where its trace comes out. */
  private press(b: Body) {
    const lead = b.body ? LEAD * 1.6 : LEAD, near = clamp((b.t - b.hits + lead) / lead), k = clamp((b.t - b.down) / this.melts(b))
    if (!near) return
    const e = _m.elements, flat = (1 - .7 * near * near) * (1 - .85 * k)
    for (const i of [1, 5, 9, 13]) e[i] *= flat
    e[13] -= .16 * k * k
    if (!b.left || !k) return
    // It draws together to the size of what will stay.
    const small = 1 - (1 - Math.min(1, b.left.size / Math.max(b.h, b.long))) * k * k
    for (const i of [0, 2, 4, 6, 8, 10]) e[i] *= small
    e[12] = b.left.x + (e[12] - b.left.x) * small
    e[14] = b.left.z + (e[14] - b.left.z) * small
  }
  private batchOf(trace: Trace) {
    let batch = this.shapes.get(trace)
    if (batch === undefined) {
      const shape = this.shape(trace)
      batch = shape && new Batch(fromBelow(shape), this.earth, this.parent, 32)
      if (batch) batch.mesh.renderOrder = -1
      this.shapes.set(trace, batch)
    }
    return batch
  }
  private drawTraces(dt: number) {
    for (const b of this.shapes.values()) b?.begin()
    this.shade.begin()
    for (let i = 0; i < this.traces.length; i++) {
      const o = this.traces[i]
      o.t += dt
      if (o.t > o.until + SINKS) { this.traces.splice(i--, 1); continue }
      const under = clamp((o.t - o.until) / SINKS), out = (1 - (1 - clamp(o.t / o.rises)) ** 2) * (1 - under * under)
      _q.setFromAxisAngle(_y, o.turn)
      _m.compose(_v.set(o.x, .03 - (1 - out) * (.24 * o.size + .05), o.z), _q, _s.setScalar(o.size))
      this.batchOf(o.trace)?.push(_m, o.tone)
      _m.compose(_v.set(o.x, .044, o.z), _q, _s.set(1.1 * o.size * out, 1, 1.4 * o.size * out))
      this.shade.push(_m, WHITE)
      // Broken carts and whoever was on fire smoke for a while.
      if (o.t < o.smokes && Math.random() < dt * (o.trace === 'wreck' ? 9 : 2.2)) {
        this.fx.particle({ x: o.x + (Math.random() - .5) * .7 * o.size, y: .35, z: o.z + (Math.random() - .5) * .7 * o.size, vy: .9, life: 1.1, size: .34, endSize: .95, color: '#544e4a', alpha: .42, gravity: 0 }, false)
      }
    }
    for (const b of this.shapes.values()) b?.end()
    this.shade.end()
  }

  private thud(b: Body, x: number, z: number, size: number) {
    if (b.body || this.dust > .25) return
    this.dust += .05
    this.fx.burst(x, .12, z, '#9a8a6e', 5, 1.7, { size: .2 * size, additive: false, gravity: 4, life: .5, drag: 2.5 })
  }

  /** Writes to _m how the body is at this moment. */
  private pose(b: Body, dt: number) {
    const s = b.scale, k = Math.min(1, b.t / b.down), { dx, dz } = b.blow
    if (b.air > 0) { this.tumble(b); return }
    let y = 0, rx = 0, ry = b.heading, rz = 0, sx = s, sy = s, sz = s
    switch (b.style) {
      case 'topple': {
        // It staggers, then goes over like a felled tree, away from the blow; its feet stay where they were.
        const fall = Math.min(1, (k / .8) ** 2), settle = k > .8 ? Math.sin((k - .8) / .2 * Math.PI) * .08 : 0, angle = (fall - settle) * 1.5
        _q.setFromAxisAngle(_axis.set(dz, 0, -dx), angle).multiply(_t.setFromAxisAngle(_y, b.heading))
        _m.compose(_v.set(b.x, b.y * (1 - fall) + b.thick * Math.sin(angle) + Math.sin(Math.min(1, k / .3) * Math.PI) * .05 * s, b.z), _q, _s.set(s, s, s))
        if (k > .8 && !b.landed) {
          b.landed = 1
          this.thud(b, b.x + dx * b.h * .5, b.z + dz * b.h * .5, Math.min(2.5, s))
          if (b.body) this.crash(b, dx, dz)
        }
        return
      }
      case 'crumble': {
        // Stone gives way from the top into a heap, shuddering as it goes.
        const c = k ** .8
        sy = s * (1 - c * .74)
        sx = sz = s * (1 + c * .22)
        rz = Math.sin(k * 40) * .04 * (1 - k)
        break
      }
      case 'splat': {
        sy = s * Math.max(.09, 1 - k * .91)
        sx = sz = s * (1 + k * .6)
        break
      }
      case 'bones':
        // The frame folds in on itself and slumps sideways.
        sy = s * (1 - k * .7)
        sx = sz = s * (1 + k * .12)
        rz = b.side * k * .55
        break
      case 'wreck': {
        // An axle gives way, and it drops on one corner.
        const c = Math.min(1, k * 1.4) ** 2
        rz = b.side * c * .34
        rx = c * .16
        y = -c * .1 * s
        if (!b.landed && c >= 1) { b.landed = 1; this.fx.vfx.skirt(b.x, b.z, 1.5, 12); this.fx.vfx.play('rock', { position: [b.x, .6, b.z], count: 7, scale: .9, colorStart: ['#8a6238', '#6b4a2a'] }) }
        break
      }
      case 'fade':
        if (b.body) {
          // A great spirit is drawn down into the ground, bowed and slowly turning, while the light goes up out of it.
          const c = k * k
          y = -c * b.h
          rx = Math.min(1, k * 2.5) * .3
          ry = b.heading + k * .8 * b.side
          sx = sz = s * (1 - c * .35)
          const a = Math.random() * Math.PI * 2
          this.fx.particle({ x: b.x + Math.cos(a) * b.body.w * .4, y: .2 + Math.random() * b.h * (1 - c) * .8, z: b.z + Math.sin(a) * b.body.l * .4, vy: 3 + Math.random() * 3,
            life: .9, size: .4, endSize: .05, color: Math.random() < .5 ? '#b98cff' : '#9fd8ff', gravity: 0 })
          if (!b.landed) { b.landed = 1; this.fx.ring(b.x, b.z, b.body.w * .7, .4, '#b98cff', b.down, .8) }
          break
        }
        // The spirit lifts away, turning, thinning out.
        y = b.y + k * 1.3 * s
        ry = b.heading + k * k * 5 * b.side
        sx = sz = s * (1 - k * k * .75)
        sy = s * (1 + k * .35)
        if (Math.random() < dt * 9) this.fx.particle({ x: b.x + (Math.random() - .5) * .5, y: y + Math.random() * b.h, z: b.z + (Math.random() - .5) * .5, vy: 1, life: .7, size: .2, endSize: .03, color: '#b9a0ff', gravity: 0 })
        break
      case 'flip': {
        // Over onto its back with a hop, legs in the air.
        rz = b.side * k * Math.PI
        y = Math.sin(k * Math.PI) * .3 * s + k * b.h * .85
        if (k >= 1 && !b.landed) { b.landed = 1; this.thud(b, b.x, b.z, s) }
        break
      }
      case 'burst':
        y = b.y
        sx = sy = sz = s * (1 + k * (b.body ? .3 : .7))
        break
      default:
        // Anything that leaves without dying sinks and shrinks.
        rx = -k * 1.2
        y = b.flying ? b.y * (1 - k) : -k * .4 * s
        sx = sy = sz = s * (1 - k * .5)
    }
    // Whatever broke apart in the air comes down as it does so.
    if (b.flying && !LEAVES_NOTHING.has(b.style)) y += Math.max(0, b.y - b.y * (b.t / .5) ** 2)
    _m.compose(_v.set(b.x, y, b.z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))
  }
  /** In the air, turning over the way it was thrown: once more up from the road when it hits it, and then it lies. */
  private tumble(b: Body) {
    const { dx, dz } = b.blow, rest = this.restingAt(b), start = b.style === 'fall' ? b.y : b.h / 2
    const whole = (b.style === 'topple' ? Math.PI / 2 : Math.PI) + b.turns * Math.PI * 2
    const t = Math.min(b.t, b.air), hop = Math.max(0, Math.min(1, (b.t - b.air) / (b.down - b.air)))
    const middle = b.t < b.air ? start + b.up * t - FALL * t * t / 2 : rest + Math.sin(hop * Math.PI) * .16 * b.scale
    const angle = b.t < b.air ? (whole - .5) * (t / b.air) : whole - .5 * (1 - hop)
    const far = b.far * (.84 * t / b.air + .16 * (1 - (1 - hop) ** 2))
    if (b.style === 'fall') {
      // Out of the sky in a spiral, and flat on its back with the wings spread.
      _q.setFromAxisAngle(_axis.set(dz, 0, -dx), angle).multiply(_t.setFromAxisAngle(_y, b.heading + b.side * 2.4 * t / b.air))
      _m.compose(_v.set(b.x + dx * far, Math.max(rest, middle), b.z + dz * far), _q, _s.setScalar(b.scale))
    } else {
      // It turns about its middle, and the model stands on its feet.
      _q.setFromAxisAngle(_axis.set(dz, 0, -dx), angle).multiply(_t.setFromAxisAngle(_y, b.heading))
      _axis.set(0, -b.h / 2, 0).applyQuaternion(_q)
      _m.compose(_v.set(b.x + dx * far + _axis.x, Math.max(rest, middle) + _axis.y, b.z + dz * far + _axis.z), _q, _s.setScalar(b.scale))
    }
    if (b.t >= b.air && !b.landed) {
      b.landed = 1
      this.thud(b, b.x + dx * far, b.z + dz * far, Math.min(2.2, b.scale))
      // It lies across the place where it came down, not in front of it.
      if (b.body) this.crash(b, dx, dz, far - b.h * .5)
    }
  }
  /** A giant comes down: dust all along it, and the ground jumps. */
  private crash(b: Body, dx: number, dz: number, from = 0) {
    const size = Math.min(2.5, b.scale), tier = b.body!.tier
    for (const f of [.25, .55, .85]) this.fx.burst(b.x + dx * (from + b.h * f), .12, b.z + dz * (from + b.h * f), '#9a8a6e', 7, 1.8, { size: .22 * size, additive: false, gravity: 4, life: .55, drag: 2.5 })
    const x = b.x + dx * (from + b.h * .5), z = b.z + dz * (from + b.h * .5)
    this.fx.ring(x, z, .6, b.h * .75, '#d9c6a0', .6, .7)
    this.fx.vfx.quake(x, z, 1.2 + tier * .8, 1 + tier * .2)
    this.shake(.15 * tier)
  }

  dispose() {
    for (const b of [this.scorch, this.shade]) { b.dispose(); (b.mesh.material as THREE.Material).dispose() }
    for (const b of this.shapes.values()) b?.dispose()
    this.earth.dispose()
  }
}
const _m = new THREE.Matrix4(), WHITE = new THREE.Color(1, 1, 1)
