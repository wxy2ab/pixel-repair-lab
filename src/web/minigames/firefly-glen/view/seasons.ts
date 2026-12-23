// A visit of one of the season gods, from the first breath of wind to the last petal: the light, the front that runs over
// the land, the way the god takes, what falls from the sky, and where the camera likes to stand. Everything follows from how
// far the visit has gone, so a town that is opened again in the middle of one goes on right there.
import * as THREE from 'three'
import { FORETOLD, STEP, type Glen, type Visit } from '../core'
import { HEAD } from '../coast'
import { clamp, ease, mix } from '../maths'
import { BOX, dice, PLOTS, riverGap, SQUARE, TREE } from '../world'
import { Celestial } from './celestial'
import { setBlessing, setMood, type SeasonLook } from './daylight'
import { Lotuses, type Bed } from './icelotus'
import { Kites } from './kites'
import type { Look } from './look'
import type { Relief } from './maps'
import { Close, Rain, Wake, Whirl } from './rains'
import type { SkyLook } from './sky'
import { Stars } from './stars'

export type Eye = { x: number; y: number; z: number; d: number; tilt: number; az: number }
type Key = readonly [p: number, x: number, y: number, z: number]
/** A smooth way through places that are passed at certain times. */
function course(keys: readonly Key[], p: number, out: THREE.Vector3) {
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = clamp((p - a[0]) / h, 0, 1), at = (k: 1 | 2 | 3) => {
    const slope = (j: number) => { const q = keys[Math.max(0, j - 1)], r = keys[Math.min(keys.length - 1, j + 1)]; return (r[k] - q[k]) / (r[0] - q[0]) }, m = slope(i) * h, n = slope(i + 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * n }
  return out.set(at(1), at(2), at(3))
}
/** 1 for a picture that is wider than high, 0 for a narrow one. */
export const broadness = (f: { w: number; h: number }) => ease(.95, 1.35, f.w / f.h)
/** By how much the clock slows down while a god is here, so that a visit of two hours has room for all of it. */
export const SLOWLY = .25
/** By how much the great tree outgrows itself in summer. */
export const GROWTH = .2
/** Hours for which what a god has done can still be seen. */
const TRACE = 8 * 60
/** The color of the seam of light that runs ahead. */
const AURA = [[1.5, .82, .95], [.62, 1.5, .8], [1.75, 1.16, .4], [.72, 1.05, 1.6]] as const
export type SeasonParts = { look: Look; sky: SkyLook; tints: SeasonLook; relief: Relief; direct: boolean; soft: boolean; calm: boolean; rich: number }
export type Showing = { now: number; dt: number; part: number; camera: THREE.PerspectiveCamera; /** How high the great tree is. */ tall: number; /** All lands are in the picture. */ wide: boolean; /** 1 for a picture that is wider than high, 0 for a narrow one. */ broad: number }

export class Seasons {
  readonly group = new THREE.Group()
  /** What the show asks of others: wind, how much the trees swell, and how much of it is on at all. */
  breeze = 0; lush = 0; on = 0; /** Set by the stage: gets the shaders of something ready before it is seen. */ prepare: (o: THREE.Object3D) => void = () => {}; /** 0 to 1 while a god is here, or -1. */ p = -1
  private god = -1; private celestial: Celestial | null = null; private rain: Rain | null = null; private near: Rain | null = null; private close: Close | null = null; private whirl: Whirl | null = null; private wake: Wake | null = null; private dust: Wake | null = null
  private stars: Stars | null = null; private streaks: Stars | null = null; private kites: Kites | null = null; private field: Lotuses | null = null; private steps: Lotuses | null = null; private throne: Lotuses | null = null
  private readonly todo: (() => void)[] = []; private readonly at = new THREE.Vector3(); private readonly then = new THREE.Vector3(); private readonly way = new THREE.Vector3()
  constructor(private readonly o: SeasonParts) { this.group.name = 'seasons' }
  /** Where the god is, for whoever wants to follow or strew something from its sleeves. */
  get spot() { return this.at }
  /** Everything a god needs. It is made one piece per picture while the god is still an hour away. */
  private keep(god: number, now: boolean, s: Showing) {
    if (this.god !== god) {
      this.clear(); this.god = god; const { look, tints, direct, rich } = this.o, few = (n: number) => Math.round(n * rich), [r, g, b] = AURA[god], { todo } = this; setBlessing(tints, god); look.uGift.value.set(+(god === 0), +(god === 1), +(god === 2), +(god === 3)); look.uAura.value.setRGB(r, g, b)
      const put = <T extends { mesh: THREE.Mesh } | { group: THREE.Group }>(o: T): T => { const what = 'mesh' in o ? o.mesh : o.group; this.group.add(what); this.prepare(what); return o }
      todo.push(() => { this.celestial = new Celestial(look, god, direct, rich > .9 ? 1 : rich > .5 ? .8 : .55); this.group.add(this.celestial.group); this.prepare(this.celestial.group) }, () => { this.wake = put(new Wake(look, (['petal', 'spark', 'ginkgo', 'snow'] as const)[god], few([1100, 900, 800, 1000][god]), direct, { size: [.3, .34, .36, .2][god], seed: 41, life: [11, 9, 10, 10][god], fall: [.75, .5, .9, .6][god] })) }, () => { this.dust = put(new Wake(look, 'spark', few(420), direct, { size: .26, seed: 42, life: 6, fall: .35 })) })
      if (god === 0) todo.push(() => { this.rain = put(new Rain(look, 'petal', few(2600), direct, { size: .3, fall: 1.7, seed: 11 })) }, () => { this.near = put(new Rain(look, 'petal', few(700), direct, { size: .3, fall: 1.5, seed: 14 })) }, () => { this.close = put(new Close(look, 'petal', few(26), direct, 12)) }, () => { this.whirl = put(new Whirl(look, 'petal', few(900), direct, .4, 13)) })
      if (god === 1) todo.push(() => { this.stars = put(new Stars(look, few(1250), direct, { seed: 61 })) }, () => { this.streaks = put(new Stars(look, few(30), direct, { seed: 62, far: true })); this.streaks.at.value.set(0, 60, -70); this.streaks.half.value.set(100, 22, 26) })
      if (god === 2) todo.push(() => { this.kites = put(new Kites(look, direct)) }, () => { this.rain = put(new Rain(look, 'ginkgo', few(2200), direct, { size: .34, fall: 2.1, seed: 21 })) }, () => { this.near = put(new Rain(look, 'ginkgo', few(560), direct, { size: .34, fall: 1.9, seed: 24 })) }, () => { this.close = put(new Close(look, 'ginkgo', few(22), direct, 22)) }, () => { this.whirl = put(new Whirl(look, 'ginkgo', few(700), direct, .44, 23)) })
      if (god === 3) todo.push(() => { this.rain = put(new Rain(look, 'snow', few(2800), direct, { size: .2, fall: 1.15, seed: 31 })) }, () => { this.near = put(new Rain(look, 'snow', few(700), direct, { size: .2, fall: 1, seed: 34 })) }, () => { this.close = put(new Close(look, 'snow', few(22), direct, 32)) },
        () => { this.field = put(new Lotuses(look, direct, rich > .9 ? 'plain' : 'rough', this.beds(few(780)))) }, () => { this.steps = put(new Lotuses(look, direct, rich > .6 ? 'plain' : 'rough', this.footprints(s.tall, s.broad), { stay: 5.5 })) }, () => { this.throne = put(new Lotuses(look, direct, rich > .6 ? 'fine' : 'plain', [{ x: SQUARE.x, z: SQUARE.z, y: this.o.relief.at(SQUARE.x, SQUARE.z) + .1, size: 4.3, birth: .44 }], { dim: .25 })) })
    }
    do this.todo.shift()?.(); while (now && this.todo.length)
  }
  /** Where the snow opens into flowers: on the grass, on the roads and on the water, sooner the nearer it is to where the god came in. */
  private beds(n: number): Bed[] {
    const roll = dice(909), list: Bed[] = [], { relief } = this.o, reach = (d: number) => { let p = 0; while (p < .36 && 185 * ease(-.06, .36, p) - 6 < d) p += .005; return p }
    for (let tries = 0; list.length < n && tries < n * 6; tries++) {
      const wild = list.length % 4 === 3, x = wild ? -52 + roll() * 104 : BOX.x0 + 1 + roll() * (BOX.x1 - BOX.x0 - 2), z = wild ? -34 + roll() * 62 : -21 + roll() * 43.5, inside = x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1, wet = inside ? z > -19 && riverGap(x, z) < -.4 : relief.at(x, z) <= -1.15; if (wild && inside || Math.hypot(x - TREE.x, z - TREE.z) < 3 || Math.hypot(x - SQUARE.x, z - SQUARE.z) < 4.2 || PLOTS.some(p => Math.abs(x - p.x) < p.w * .5 && Math.abs(z - p.z) < p.d * .5)) continue
      // Many of those by the river wait until the camera comes along.
      const size = .5 + .75 * roll() ** 1.6, late = inside && z > -4 && riverGap(x, z) < 3 && roll() < .7; list.push({ x, z, y: wet ? inside ? .05 : -1.12 : relief.at(x, z) + .02, size: wet ? size * 1.15 : size, birth: late ? .41 + roll() * .1 : reach(Math.hypot(x - HEAD.x, z - HEAD.z)) + .03 + roll() * .32, afloat: wet })
    } return list
  }
  /** A flower under every step the god takes through the air. */
  private footprints(tall: number, broad: number): Bed[] { const [over] = this.flight(tall, broad), at = new THREE.Vector3(), size = 5 + .13 * tall; return Array.from({ length: 26 }, (_, i) => { const p = .055 + i * .0136; course(over, p, at); return { x: at.x - .2 * size, y: at.y - 1.28 * size, z: at.z + (i % 2 ? 1.2 : -1.2), size: 1.5 + .012 * tall, birth: p + .004 } }) }
  private get things() { return [this.rain, this.near, this.close, this.whirl, this.wake, this.dust, this.stars, this.streaks, this.kites, this.field, this.steps, this.throne] }
  private clear() { this.todo.length = 0; for (const o of this.things) if (o) { this.group.remove('mesh' in o ? o.mesh : o.group); o.dispose() } this.stars = this.streaks = null; this.kites = null; this.field = this.steps = this.throne = null; if (this.celestial) { this.group.remove(this.celestial.group); this.celestial.dispose() } this.celestial = this.rain = this.near = this.close = this.whirl = this.wake = this.dust = null; this.god = -1 }
  /** The way over the land, and then up behind the great tree and along its crown. */
  private flight(tall: number, broad: number): readonly [readonly Key[], readonly Key[]] {
    // A narrow picture shows less of the land, so there the way across it is shorter and the god stays in it for longer.
    const x = broad * (5 + tall * .5), lift = mix(1.34, 1.08, broad), h = tall + this.o.relief.at(TREE.x, TREE.z), w = mix(.52, 1, broad)
    return [[[.02, -112 * w, 20 + h * .4, -70], [.12, -66 * w, 13 + h * .4, -34], [.21, -30 * w, 9 + h * .4, -3], [.29, 6 * w, 9 + h * .42, 9], [.36, 44 * w, 13 + h * .5, 2], [.43, 98 * w, 26 + h * .7, -26]], [[.48, x - 44, h * .62, -34], [.58, x - 16, h * (lift - .2), -27], [.68, x - 3, h * lift + 1, -19], [.84, x + 4, h * (lift + .06) + 3, -16], [1, x + 26, h * (lift + .7) + 22, -34]]]
  }
  /** Before anything else is drawn: the light of the visit, and everything that takes part in it. */
  update(g: Glen, s: Showing) {
    const { look, sky, calm } = this.o, v: Visit | null = g.gods.visit, t = g.t + s.part, spell = look.uSpell.value; this.p = -1; this.breeze = this.lush = this.on = 0
    if (!v || t > v.until + TRACE) { spell.w = 0; if (this.god >= 0 && !v) this.clear(); return }
    if (t < v.from - FORETOLD) return; this.keep(v.god, t >= v.from, s); const { god } = v, near = clamp((t - v.from) / FORETOLD + 1, 0, 1), p = clamp((t - v.from) / (v.until - v.from), 0, 1), here = t >= v.from && t < v.until, after = clamp((t - v.until) / TRACE, 0, 1)
    if (here) this.p = p
    // The front runs out from the headland; when the god has gone, what it did fades slowly.
    const fade = 1 - .5 * ease(.88, 1, p); spell.set(HEAD.x, HEAD.z, here || t >= v.until ? Math.max(0, 185 * ease(-.06, .36, p) - 6) : 0, t < v.from ? 0 : fade * (1 - ease(.5, 1, after)))
    const mood = (t < v.from ? .3 * near * near : mix(.3, 1, ease(0, .2, p)) * (1 - ease(.86, 1, p))); setMood(look, sky, god, mood * (calm ? .8 : 1)); this.on = t < v.from ? near * .3 : here ? 1 : 0
    const falling = t < v.from ? .05 * near : here ? mix(.05, 1, ease(.1, .42, p)) * mix(1, .12, ease(.86, 1, p)) : .12 * (1 - ease(.4, 1, after)), wind = look.uWind.value, c = s.camera, ahead = this.way.set(0, 0, -1).applyQuaternion(c.quaternion)
    // One rain over the town, and a second one that hangs in the air between the town and the eye.
    if (this.rain) { this.rain.at.value.set(0, 22, s.wide ? -15 : -6); this.rain.half.value.set(s.wide ? 98 : 62, 24, s.wide ? 62 : 46) } this.near?.at.value.copy(c.position).addScaledVector(ahead, 34); this.near?.half.value.set(34, 20, 26)
    for (const r of [this.rain, this.near]) if (r) { r.blow.value.set(wind.x, wind.y, .3 + wind.z * .5); r.set(falling) } this.close?.set(here && !calm ? ease(.3, .5, p) * (1 - ease(.86, .97, p)) : 0)
    this.breeze = god === 0 ? .3 * this.on : god === 2 ? .5 * this.on : 0
    // In summer the great tree shoots up like something that has held its breath, and settles again when the night is over.
    if (god === 1 && t >= v.from) { const k = ease(.1, .42, p); this.lush = (k + Math.sin(k * Math.PI * 3) * (1 - k) * .3) * (1 - ease(0, .5, after)) } const tall = s.tall * (1 + GROWTH * this.lush)
    this.whirl?.set(here ? ease(.44, .62, p) : 0, this.o.relief.at(TREE.x, TREE.z), tall, ease(.68, .84, p) * +(p < .999))
    const seconds = (v.until - v.from) * STEP / SLOWLY; if (this.stars) { this.stars.at.value.z = s.wide ? -26 : -14; this.stars.half.value.set(s.wide ? 92 : 58, 0, s.wide ? 49 : 37); this.stars.set(falling); this.streaks?.set(here ? ease(.2, .45, p) * (1 - ease(.88, 1, p)) : 0) }
    this.kites?.set(here ? p : -1, 1, s.tall); for (const o of [this.field, this.steps, this.throne]) o?.set(here ? p : -1, seconds)
    // The god itself.
    const god_ = this.celestial; if (god_) {
      const [over, up] = this.flight(tall, s.broad), first = p < .46, keys = first ? over : up, { at, then, way } = this; course(keys, p, at); course(keys, Math.min(1, p + .012), then); way.copy(then).sub(at); if (way.lengthSq() < 1e-6) way.set(1, 0, 0); way.normalize(); if (!first) { way.y = clamp(way.y, -.3, .34); way.x = Math.max(way.x, .3) } way.z *= .55; at.y += Math.sin(s.now * .9) * .35
      const strewn = [[.05, .42], [.5, .93]] as const, key = `${Math.round(s.tall)} ${s.broad.toFixed(2)}`, along = (q: number, out: THREE.Vector3) => { course(q < .46 ? over : up, q, out) }; for (const w of [this.wake, this.dust]) { w?.lay(key, along, strewn, 1.6 + s.tall * .05); w?.set(here ? p : -1, seconds, 1 - ease(.94, 1, p)) }
      const size = (5 + .13 * s.tall) * (first ? 1 : 1.12), there = here ? first ? ease(.02, .08, p) * (1 - ease(.4, .45, p)) : ease(.48, .56, p) * (1 - ease(.88, .99, p)) : 0; god_.update(at, way, s.camera.position, size, there, first ? .55 * ease(.06, .16, p) : ease(.52, .66, p))
    }
  }
  /** The way of the camera, from `home`, the usual picture of the valley, and back to it: the flight over the roofs is seen from up there; then it dives to the river and glides along between what has fallen on the water; and at last it rises to where the tree and the god stand against the sky. `near` tells how much of the picture is right before the eye. Whoever cannot bear moving pictures gets two that stand still. */
  shoot(home: Eye, tall: number, focal: number, size: { w: number; h: number }, calm: boolean): Eye & { near: number } {
    const p = Math.max(0, this.p), grand = this.view(tall, focal, size); if (calm) return { ...(p > .45 && p < .95 ? { ...grand, az: -4 } : home), near: 0 }
    const along = ease(.37, .56, p), dive = ease(.36, .45, p), rise = ease(.51, .6, p), low: Eye = { x: mix(-6.8, -7.8, along), y: mix(2.6, 1.7, along), z: mix(2.5, 8, along), d: Math.max(mix(42, 25, along), 8.6 * focal / size.w), tilt: mix(20, 13.5, along), az: mix(9, -2, along) }
    const blend = (a: Eye, b: Eye, k: number): Eye => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), d: a.d * (b.d / a.d) ** k, tilt: mix(a.tilt, b.tilt, k), az: mix(a.az, b.az, k) }); return { ...blend(blend(blend(home, low, dive), grand, rise), home, ease(.89, 1, p)), near: dive * (1 - rise) }
  }
  /** The best place of all: low over the water, so that the tree and the god stand against the sky and the edge of the meadow runs along the bottom of the picture. */
  view(tall: number, focal: number, size: { w: number; h: number }): Eye {
    const { p } = this, broad = broadness(size), foot = this.o.relief.at(TREE.x, TREE.z), high = tall * (1 + GROWTH * this.lush) + foot, eye = 4.5 + high * .36, half = Math.atan(size.h / 2 / focal), disc = (5 + .13 * tall) * 1.12 * 1.62, top = high * mix(1.34, 1.08, broad) + 5 + disc
    let d = Math.max(40, focal * (12 + high * 1.02) / size.w, focal * disc * 2.15 / size.w); for (let i = 0; i < 12; i++) { const need = Math.atan(eye / Math.max(8, d - 31)) + Math.atan((top - eye) / Math.max(8, d - 8)); if (need < half * 1.94) break; d *= Math.min(1.25, Math.max(1.01, need / half / 1.94)) }
    const tilt = Math.atan(eye / Math.max(8, d - 31)) + .006 - half; return { x: 2 + broad * high * .2, y: eye - d * Math.sin(tilt), z: -8, d: Math.min(d, 280), tilt: tilt * 180 / Math.PI, az: mix(-17, 13, ease(.37, 1, p)) }
  }
  dispose() { this.clear() }
}
