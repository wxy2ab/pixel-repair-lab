// The dead. A foe goes down the way its body would and the way it was struck: a shell throws a runt across the road and only
// knocks a giant over. Then it lies there for a while before the ground takes it, so a charge that was cut down can still be seen.
import * as THREE from 'three'
import { Batch } from './batches'
import type { BossBody } from './bosslook'
import type { GameEvent } from './engine'
import type { Effects } from './fx'
import { laid } from './laid'
import type { LordPose } from './lordPose'
import type { EnemyDef, TowerKind } from './types'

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
/** Seconds it lies on the road after that, and how long the ground takes over it. Spirits and flames leave nothing behind. */
const LIES = 2.6, SINKS = .8
const LEAVES_NOTHING = new Set<DeathStyle>(['fade', 'burst', 'sink'])
/** So many bodies may lie about at once; past that the oldest go under at once. */
const ROOM = 84
const FALL = 13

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
  lord?: string; pose?: LordPose
  model: string; joint: string; x: number; y: number; z: number; heading: number; scale: number; flying: boolean; tint?: string
  body: BossBody | null; style: DeathStyle; blow: Blow; char: boolean; cold: boolean
  /** Height of the body itself, half its thickness when it lies, and how little a blow moves it (1 for a runt). */
  h: number; thick: number; light: number
}
interface Body extends Remains {
  t: number; side: number; landed: number
  /** Seconds until it lies still, seconds in the air of them, whole turns on the way, how far it is thrown and how fast it goes up. */
  down: number; air: number; turns: number; far: number; up: number
}

const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _axis = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _s = new THREE.Vector3()
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color(), _w = new THREE.Color()
const SOOT = new THREE.Color('#2a2220'), RIME = new THREE.Color('#a9d8f4')

export class Fallen {
  private readonly bodies: Body[] = []
  private readonly marks: { x: number; z: number; r: number; t: number; dur: number; turn: number }[] = []
  private readonly scorch: Batch
  private dust = 0

  constructor(private readonly fx: Effects, parent: THREE.Object3D, private readonly shake: (power: number) => void) {
    // A ragged blot, darkest in the middle.
    const blot = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), at = blot.getAttribute('position')
    for (let i = 1; i < at.count; i++) { const k = 1 + Math.sin(i * 2.7) * .1 + Math.sin(i * 5.1) * .08; at.setXYZ(i, at.getX(i) * k, 0, at.getZ(i) * k) }
    this.scorch = new Batch(blot, laid(0x120d0a, .38), parent, 24)
  }

  get count() { return this.bodies.length }

  add(r: Remains) {
    const { style, blow, body } = r, reduced = this.fx.reduced
    const b: Body = { ...r, t: 0, side: Math.random() < .5 ? -1 : 1, landed: 0, down: DOWN[style] * (body ? 1.2 + body.tier * .45 : 1), air: 0, turns: 0, far: 0, up: 0 }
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
    if (style === 'burst' || r.char) this.mark(r.x, r.z, Math.min(1.6, .55 + r.h * .4))
    this.bodies.push(b)
    let lying = 0
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const o = this.bodies[i]
      if (!LEAVES_NOTHING.has(o.style) && ++lying > ROOM) o.t = Math.max(o.t, this.ends(o) - SINKS)
    }
  }
  /** Soot on the road. */
  mark(x: number, z: number, r: number, dur = 5) {
    if (this.marks.length > 40) this.marks.shift()
    this.marks.push({ x, z, r, t: 0, dur, turn: Math.random() * 6.28 })
  }
  /** Somebody gets up again from here: his body goes with him. */
  rouse(x: number, z: number, r = 1.1) {
    let best = -1, far = r * r
    this.bodies.forEach((b, i) => { const d = (b.x + b.blow.dx * b.far - x) ** 2 + (b.z + b.blow.dz * b.far - z) ** 2; if (d < far) { far = d; best = i } })
    if (best >= 0) this.bodies.splice(best, 1)
  }

  private ends(b: Body) { return b.down + (LEAVES_NOTHING.has(b.style) ? 0 : LIES * (b.body ? 1.25 : 1) + SINKS) }
  /** The height of its middle once it lies. */
  private restingAt(b: Remains) { return b.style === 'flip' ? b.h * .42 : b.thick }

  /** `push` draws a body with this matrix and colour, `wings` being how far its wings are raised. */
  draw(dt: number, push: (b: Remains, m: THREE.Matrix4, color: THREE.Color, wings: number) => void, tint: (color: string | undefined) => THREE.Color) {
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
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i], ends = this.ends(b)
      b.t += dt
      if (b.t > ends) { this.bodies.splice(i--, 1); continue }
      this.pose(b, dt)
      const sink = LEAVES_NOTHING.has(b.style) ? 0 : Math.max(0, b.t - ends + SINKS) / SINKS
      if (sink > 0) _m.elements[13] -= sink * sink * (b.body ? Math.min(b.body.w, b.body.l) * .85 : b.thick * 2.4 + .12)
      const k = Math.min(1, b.t / b.down)
      _c.copy(tint(b.tint))
      if (b.char) _c.lerp(SOOT, .7)
      else if (b.cold) _c.lerp(RIME, .45)
      if (b.style === 'fade') _c.multiplyScalar(1.3 - k * 1.15)
      else if (b.style === 'burst') _c.multiplyScalar(2.2 - k * 1.6)
      else {
        // The blow lights it up, and whoever is down turns grey and dark beside the living.
        const grey = (_c.r + _c.g + _c.b) / 3
        _c.lerp(_w.setScalar(grey), .35 * k).multiplyScalar((1 - .42 * k) * (1 + 1.3 * Math.max(0, 1 - b.t / .1)))
      }
      push(b, _m, _c, b.style === 'fall' ? .5 * Math.sin(b.t * 30) * (1 - k) - .12 * k : 0)
      if (b.char && b.landed && sink === 0 && Math.random() < dt * 2.2) {
        this.fx.particle({ x: _m.elements[12], y: .35, z: _m.elements[14], vy: .7, life: 1.1, size: .32, endSize: .8, color: '#4a4440', alpha: .4, gravity: 0 }, false)
      }
    }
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
        // An axle gives way: it drops on one corner and stays there, smoking.
        const c = Math.min(1, k * 1.4) ** 2
        rz = b.side * c * .34
        rx = c * .16
        y = -c * .1 * s
        if (!b.landed && c >= 1) { b.landed = 1; this.fx.vfx.skirt(b.x, b.z, 1.5, 12); this.fx.vfx.play('rock', { position: [b.x, .6, b.z], count: 7, scale: .9, colorStart: ['#8a6238', '#6b4a2a'] }) }
        if (b.landed && Math.random() < dt * 9) this.fx.particle({ x: b.x + (Math.random() - .5) * .8, y: .9, z: b.z + (Math.random() - .5) * .8, vy: 1.1, life: 1.2, size: .4, endSize: 1.1, color: '#5a5450', alpha: .45, gravity: 0 }, false)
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

  dispose() { this.scorch.dispose(); (this.scorch.mesh.material as THREE.Material).dispose() }
}
const _m = new THREE.Matrix4(), WHITE = new THREE.Color(1, 1, 1)
