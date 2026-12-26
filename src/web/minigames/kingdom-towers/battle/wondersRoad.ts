// What a wonder lets loose on the road: logs and burning bales that roll against the march, rocks and pillars that come down, lava,
// frost and fumes that lie on a stretch, bridges that fall away and waves that run through. Whatever lasts in the rules is drawn from the
// state of the rules for as long as it lasts, and leaves its mark on the ground when it is over.
import type { GameEvent } from '../../hero-towers/engine'
import { ROAD_HALF } from '../../hero-towers/maps'
import type { Flooding, Rolling } from '../../hero-towers/wonders'
import type { WonderWorks } from '../../hero-towers/wonderWorks'
import { ARMS } from '../art/arms'
import { times, turn } from '../art/moves'
import type { Actor } from '../scene/actor'
import { ink, type Paint } from '../scene/fx'
import { FLAMES, FROST, POOL, RING, SHOCK, WARN } from '../scene/marks'
import { ASH, BUBBLE, CHIP, DROP, DUST, EMBER, FIRE, FLAKE, LEAFLET, PLUME, SHARD, SMOKE, SPARK, WISP } from '../scene/motes'
import { CHAIN, LIGHTLINE, ROPE } from '../scene/strands'
import { blaze, thunderbolt } from './spells'
import { type Bands, BLAZING, CHARRED, DOWN, FROZEN, FUMES, HOLE, ICEHOLE, MOLTEN, ROOTED, type Step, STREAM, SUNLIT, WET } from './wondersBand'
import { LEAF, POST, ROOT, SLAB, STRAW } from './wondersForge'
import type { Props } from './wondersProps'
import { clamp, cos, ease, hypot, max, min, random, sin, some, springy, type World } from './world'

export type Wonder = Extract<GameEvent, { t: 'wonder' }>
export type On<K extends Wonder['on']> = Extract<Wonder, { on: K }>
export type Kill = Extract<GameEvent, { t: 'kill' }>
const { PI, atan2, abs, floor, exp } = Math, TAU = PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k

/** Drops are as pale as the day allows: at night they are no lamps. */
const PALE = new Set([DROP, DUST, BUBBLE, FLAKE])
export const dim = (w: World) => 1 - .62 * w.light.weather.w
export const splash = (w: World, x: number, y: number, z: number, n: number, speed: number, more: Parameters<World['fx']['spray']>[7] = {}) => { const size = (more.size ?? .1) * .62; w.fx.spray(DROP, x, y, z, 0x86a8b2, n * 1.5, speed, { life: .8, gravity: 11, up: 1, power: .8 * dim(w), stretch: .035, ...more, size, end: size * .5 }) }
/** What running water throws up: small drops and soft foam, and never the one as large as the other. */
export const froth = (w: World, x: number, y: number, z: number, vx: number, vy: number, vz: number, much = 1) => { const { motes } = w.fx, k = dim(w); if (random() < .5) motes.add(DROP, x, y, z, vx, vy, vz, .7, .055 * much, .03, 8, .3, ink(0x9cbec8).p, k); else motes.add(DUST, x, y, z, vx * .6, vy * .55, vz * .6, .9, .18 * much, .7 * much, 2.4, .9, ink(0xdce8ea).p, .42 * k) }
/** Things that go on for some seconds and are drawn anew in every picture. */
export class Shows {
  private readonly all: { t: number; long: number; draw: (k: number, t: number) => void; end?: () => void }[] = []
  run(long: number, draw: (k: number, t: number) => void, { late = 0, end }: { late?: number; end?: () => void } = {}) { if (this.all.length < 160) this.all.push({ t: -late, long, draw, end }) }
  frame(dt: number) { for (let k = this.all.length - 1; k >= 0; k--) { const s = this.all[k]; s.t += dt; if (s.t < 0) continue; if (s.t >= s.long) { this.all.splice(k, 1); s.end?.() } else s.draw(s.t / s.long, s.t) } }
  clear() { this.all.length = 0 }
}
/** A spot where something has just struck, so that whoever falls to it is thrown the right way; or goes down where he stands. */
interface Struck { x: number; z: number; r: number; t: number; dx: number; dz: number; force: number; blast: boolean; pts?: readonly Step[]; down?: 'water' | 'lava' | 'sky' }
interface Roll { what: Rolling; t: number; x: number; z: number; fx: number; fy: number; fz: number; dx: number; dz: number; angle: number; far: number; hop: number; id: number; track: Track }
interface Track { pts: Step[]; low: number; high: number; reached: number; left: number; what: Rolling }
interface Lake { what: Flooding; pts: Step[]; t: number; dur: number; over: number; seed: number }
interface Hole { pts: Step[]; t: number; shut: number; bottom: number; gap: boolean; stone: boolean; leaves: boolean }
interface Pit { x: number; z: number; r: number; t: number; seed: number }
interface Dive { a: Actor; x: number; y: number; z: number; t: number; into: 'water' | 'lava' | 'sky'; dx: number; dz: number; size: number }

/** How large what rolls is, how thick, and what it leaves behind. */
const ROLLS: Record<Rolling, { size: number; r: number; band: number; half: number; much: number }> = {
  log: { size: 1.2, r: .46, band: ROOTED, half: 1.5, much: .5 }, bale: { size: 1.3, r: .8, band: CHARRED, half: .85, much: .85 }, cart: { size: 1.25, r: .3, band: ROOTED, half: .8, much: .5 }, penguin: { size: 1.7, r: .3, band: FROZEN, half: 1.2, much: .5 },
}
/** The look of whatever lies over a stretch: the ribbon, its colour, how thick, and what rises from it. */
const LAKES: Record<Flooding, { band: number; tone: Paint; much: number; light?: Paint }> = {
  sun: { band: SUNLIT, tone: 0xffc060, much: 1, light: 0xffc870 }, lava: { band: MOLTEN, tone: 0xff8a34, much: 1, light: 0xff7a2c }, iron: { band: MOLTEN, tone: 0xffa050, much: 1, light: 0xff9a48 }, sulfur: { band: FUMES, tone: 0xbca650, much: .92 }, spore: { band: FUMES, tone: 0xb8849a, much: .85 }, poison: { band: FUMES, tone: 0x848e4e, much: .9 },
  roots: { band: ROOTED, tone: 0x6a4a28, much: 1 }, soulfire: { band: BLAZING, tone: 0x5c84c4, much: .6, light: 0x7c98b0 }, birdfire: { band: BLAZING, tone: 0xff6a28, much: .62, light: 0xff8a3c }, fire: { band: BLAZING, tone: 0xff7a2a, much: .8, light: 0xff8a3c }, cold: { band: FROZEN, tone: 0xc4def0, much: .95 },
}
const EARTH = 0xb8a588, HALF = ROAD_HALF + .62, SKYLANDS = new Set(['crystal', 'storm', 'shadow'])

export class Road {
  readonly shows = new Shows(); private readonly rolls = new Map<number, Roll>(); private readonly tracks: Track[] = []; private readonly lakes = new Map<number, Lake>(); private readonly holes: Hole[] = []; private readonly pits: Pit[] = []; private readonly struck: Struck[] = []; private readonly diving = new Map<Actor, Struck>(); private readonly dives: Dive[] = []
  constructor(private readonly w: World, private readonly works: WonderWorks, private readonly props: Props, private readonly bands: Bands) {}
  clear() { this.shows.clear(); this.rolls.clear(); this.lakes.clear(); this.diving.clear(); for (const list of [this.tracks, this.holes, this.pits, this.struck, this.dives]) list.length = 0 }
  private mote(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: Paint, power: number, late = 0) { this.w.fx.motes.add(shape, x, y, z, vx, vy, vz, life, from, to, gravity, drag, ink(tone).p, PALE.has(shape) ? power * dim(this.w) : power, 0, late) }

  /** A ring that runs out over half the map: a thin one, or its glow would drown everything it passes. */
  wide(x: number, z: number, far: number, tone: Paint, long: number, power: number, late = 0) {
    const { fx } = this.w, c = ink(tone).l; fx.after(late, () => fx.ring(x, z, .5, far, tone, long, power * .14)); this.shows.run(long, k => { const r = .5 + (far - .5) * (1 - (1 - k) ** 1.8), a = power * (1 - k) ** 1.1 * min(1, k * 12); fx.marks.put(RING, x, z, r, c, a, { y: .07 }); fx.marks.put(RING, x, z, r * .97, c, a * .4, { y: .068 }) }, { late })
  }

  // ---- who dies here ------------------------------------------------------------------------------------------------
  /** He was struck down by something of ours just now: he flies away from it, or goes down with it. */
  kill(ev: Kill) {
    if (!this.struck.length && !this.lakes.size && !this.holes.length && !this.pits.length) return; const { w } = this; let f = null; for (const o of w.foes.all.values()) if (o.kill === ev) { f = o; break } if (!f) return
    const { now } = w, near = (s: Struck) => s.pts ? s.pts.some(p => (p.x - ev.x) ** 2 + (p.z - ev.z) ** 2 < s.r * s.r) : hypot(s.x - ev.x, s.z - ev.z) < s.r
    let s = this.struck.findLast(s => now - s.t < .3 && near(s)); if (!s && !f.e.def.flying) { const lake = [...this.lakes.values()].find(l => LAKES[l.what].band === MOLTEN && !l.over && l.pts.some(p => (p.x - ev.x) ** 2 + (p.z - ev.z) ** 2 < 3)); if (lake) s = { x: ev.x, z: ev.z, r: 1, t: now, dx: 0, dz: 0, force: 0, blast: false, down: 'lava' } }
    if (!s) return; if (s.down && f.y < .8 && !f.e.def.boss) { this.diving.set(f.actor, s); f.how = { dx: s.dx, dz: s.dz, force: 0, blast: false }; return }
    let { dx, dz } = s; if (!dx && !dz) { dx = ev.x - s.x; dz = ev.z - s.z } else { const side = Math.sign((ev.x - s.x) * -dz + (ev.z - s.z) * dx) || (random() < .5 ? 1 : -1), a = side * (.35 + random() * .6); [dx, dz] = [dx * cos(a) - dz * sin(a), dz * cos(a) + dx * sin(a)] } const l = hypot(dx, dz) || 1; f.how = { dx: dx / l, dz: dz / l, force: s.force, blast: s.blast }
  }
  strike(x: number, z: number, r: number, force: number, blast: boolean, more: Partial<Struck> = {}) { if (this.struck.length > 24) this.struck.shift(); this.struck.push({ x, z, r, t: this.w.now, dx: 0, dz: 0, force, blast, ...more }) }
  /** Everybody near is shaken, whether it hurts him or not. */
  jolt(x: number, z: number, r: number, much: number) { for (const f of this.w.foes.all.values()) { const d = hypot(f.x - x, f.z - z); if (d < r && f.y < 1.5 && !f.kill) f.actor.jolt((f.x - x) / (d + .2), (f.z - z) / (d + .2), much * (1 - d / r * .6)) } }

  // ---- what rolls ---------------------------------------------------------------------------------------------------
  crash(ev: On<'crash'>) {
    const { w } = this, { fx } = w, { x, z, what } = ev; let v: Roll | null = null, near = 9; for (const o of this.rolls.values()) if (o.what === what) { const d = hypot(o.x - x, o.z - z); if (d < near) { near = d; v = o } }
    const dx = v?.dx ?? 0, dz = v?.dz ?? 0
    if (!ev.end) { if (v) v.hop = 0; this.strike(x - dx * .4, z - dz * .4, 1.3, what === 'penguin' ? .85 : 1.45, what !== 'penguin', { dx, dz }); fx.strike(x, .6, z, dx, dz, 7, what === 'bale' ? 0xffb050 : what === 'penguin' ? 0xe8f4fc : 0xffe2b0, 1); fx.skirt(x, z, .7, 7, EARTH); if (what === 'log') fx.spray(CHIP, x, .5, z, 0x9a7448, 7, 3.4, { size: .1, end: .08, life: .9, gravity: 10, up: .8 }); if (what === 'bale') fx.hit('fire', x, .6, z, .9); w.shake(.05); return }
    // The last of its strength is gone: it bursts, or gets up and hops off.
    if (what === 'penguin') { this.hopOff(x, z, dx, dz); return } const stuff = this.props.stock
    fx.skirt(x, z, 1.4, 16, EARTH)
    if (what === 'log') { const log = stuff.model('log'); for (let k = 0; k < 3; k++) w.debris.toss(log, x + some(.8), .5, z + some(.8), dx * 2.6 + some(2), 2.6 + random() * 2, dz * 2.6 + some(2), { size: .3 + random() * .16, life: 3.4, spin: 5 }); for (let k = 0; k < fx.some(8); k++) w.debris.toss(ARMS.plank, x + some(1), .5, z + some(1), dx * 2 + some(4), 3 + random() * 3, dz * 2 + some(4), { size: .5 + random() * .4, life: 2.6, tint: 0x8a6a44, much: .5 }); fx.spray(CHIP, x, .5, z, 0x9a7448, 18, 4, { size: .12, end: .09, life: 1, gravity: 10, up: .9 }); w.shake(.08) }
    if (what === 'bale') { fx.blast(x, .5, z, 1.3, { smoke: 1.2, dust: 0x9a8468 }); blaze(w, x, z, 1.2, 16); for (let k = 0; k < fx.some(7); k++) w.debris.toss(STRAW, x, .6, z, some(5), 3 + random() * 3, some(5), { size: 1 + random() * .8, life: 1.8, trail: 'fire' }); fx.marks.keep(fx.now, 4, FLAMES, x, z, 1.4, ink(0xff7a2a).l, .9); w.shake(.1) }
    if (what === 'cart') { const cart = stuff.kit('minecart'), ore = cart.parts.ore?.model; fx.blast(x, .4, z, 1.5, { tone: 0xffb060, smoke: .7 }); fx.spray(SPARK, x, .4, z, 0xffd890, 22, 6, { size: .06, end: .015, life: .6, gravity: 9, power: 1.9 }); w.debris.toss(cart.base, x, .7, z, dx * 2.4 + some(1), 5, dz * 2.4 + some(1), { size: 1.1, life: 3.4, spin: 6, bounce: .3 }); w.debris.toss(ore, x, .9, z, dx * 3, 5.6, dz * 3, { size: .7, life: 2.6 }); for (let k = 0; k < fx.some(9); k++) w.debris.toss(ARMS.stone, x, .7, z, some(5) + dx * 2, 3.4 + random() * 3, some(5) + dz * 2, { size: 1 + random() * .7, life: 2.6, tint: k % 3 ? undefined : 0x9cb8cc, much: .7 }); this.strike(x, z, 1.8, 1.7, true); w.shake(.2) }
  }
  /** A penguin that has had enough stands up, shakes itself and leaves the road. */
  private hopOff(x: number, z: number, dx: number, dz: number) {
    const { w } = this, model = this.props.stock.model('penguin'), side = random() < .5 ? 1 : -1, sx = -dz * side, sz = dx * side, from = atan2(dz, dx), to = atan2(sz, sx); w.fx.spray(FLAKE, x, .3, z, 0xf0f8ff, 9, 2.4, { size: .1, life: .8, gravity: 5, up: .7 })
    this.shows.run(2.5, (k, t) => { const up = springy(clamp(t / .35)), go = max(0, t - .9), hop = go > 0 ? abs(sin(go * 9)) * .24 : 0, yaw = mix(from, from + Math.atan2(sin(to - from), cos(to - from)), ease(clamp((t - .5) / .35))), shake = t < .9 ? sin(t * 52) * .16 * max(0, 1 - abs(t - .55) * 3) : sin(go * 9) * .2; this.props.bodies.put(model, x + sx * go * 1.9, .3 * (1 - up) + hop, z + sz * go * 1.9, times(turn(yaw, -1.45 * (1 - up)), turn(0, 0, shake)), 1.7 * min(1, (1 - k) * 5), t < .9 ? { clip: 'cheer', when: t * 1.2 % 1 } : { clip: 'walk', when: go * 2.4 % 1 }) })
  }
  private rolling() {
    const { w, works, props } = this, { dt, fx } = w, { bodies } = props
    for (const r of works.rollers) {
      const look = ROLLS[r.what]; let v = this.rolls.get(r.id)
      if (!v) {
        const site = props.sites.reduce((a, b) => hypot(b.spot.x - r.x, b.spot.z - r.z) < hypot(a.spot.x - r.x, a.spot.z - r.z) ? b : a), s = site.spot, l = r.id * 1.7
        // Everything that rolls down one road works on the same track.
        let track = this.tracks.find(t => t.what === r.what && t.left > 3 && hypot(t.pts[t.pts.length - 1].x - r.x, t.pts[t.pts.length - 1].z - r.z) < 1.6); if (!track) this.tracks.push(track = { pts: works.stretch({ spot: s.i, path: r.path, along: r.from, x: r.x, z: r.z }, r.to - r.from, 0), low: r.to, high: r.from, reached: r.from, left: 6, what: r.what })
        this.rolls.set(r.id, v = { what: r.what, t: 0, x: r.x, z: r.z, fx: s.x + sin(l) * .5, fy: .9, fz: s.z + cos(l) * .5, dx: -r.dx, dz: -r.dz, angle: random() * 6, far: 0, hop: 9, id: r.id, track }); fx.skirt(s.x, s.z, 1, 8, EARTH); fx.spray(CHIP, s.x, .8, s.z, 0x9a7a54, 5, 2, { size: .09, life: .8, gravity: 9, up: .8 })
      }
      v.t += dt; v.hop += dt; v.track.reached = min(v.track.reached, r.dist); v.track.left = 6; const follow = 1 - exp(-dt * 24), ox = v.x, oz = v.z; v.x += (r.x - v.x) * follow; v.z += (r.z - v.z) * follow; v.dx = -r.dx; v.dz = -r.dz; const moved = hypot(v.x - ox, v.z - oz); v.far += moved; v.angle += moved / look.r
      // Out of its rack in a leap, then it hops over every bump and over whoever lies in its way.
      const k = min(1, v.t / .32), lane = r.what === 'penguin' ? ((r.id % 3) - 1) * .62 : 0, x = mix(v.fx, v.x - v.dz * lane, ease(k)), z = mix(v.fz, v.z + v.dx * lane, ease(k)), up = (1 - k) * v.fy + sin(k * PI) * .6 + abs(sin(v.far * .9 / look.r * .5 + v.id)) * .07 + (v.hop < .34 ? sin(v.hop / .34 * PI) * .42 : 0), yaw = atan2(v.dz, v.dx) + sin(v.id * 2.1) * .1, c = cos(yaw), s = sin(yaw); fx.marks.shade(x, z, look.r + .6, .4)
      if (r.what === 'penguin') {
        const swing = sin(v.t * 7 + v.id) * .24; bodies.put(props.stock.model('penguin'), x - c * .45, .24 + up, z - s * .45, times(turn(yaw, -1.42 + sin(v.t * 9 + v.id) * .06), turn(0, swing, 0)), look.size, { clip: 'air', when: v.t * .8 % 1 }); if (w.often(22)) this.mote(random() < .5 ? FLAKE : DUST, x - c * .7 + some(.5), .1, z - s * .7 + some(.5), -c * 1.2 + some(1), 1 + random(), -s * 1.2 + some(1), .7, .1, .3, 2, 1, 0xeef6fc, .7)
      } else if (r.what === 'cart') {
        const kit = props.stock.kit('minecart'), q = times(turn(yaw, sin(v.t * 31) * .03), turn(0, 0, sin(v.t * 23) * .05)); bodies.put(kit.base, x, up * .5, z, q, look.size); if (kit.parts.ore) bodies.put(kit.parts.ore.model, x, up * .5 + .35 * look.size, z, q, look.size)
        if (w.often(44)) { const e = random() < .5 ? 1 : -1; this.mote(SPARK, x - s * .5 * e - c * .3, .08, z + c * .5 * e - s * .3, -c * 3 + some(1.4), .8 + random() * 1.4, -s * 3 + some(1.4), .4, .06, .014, 7, .4, 0xffd080, 2) } if (w.often(12)) this.mote(DUST, x - c, .15, z - s, some(.6), .5, some(.6), .9, .2, .8, -.05, 1.2, EARTH, .5)
      } else {
        const bale = r.what === 'bale'; bodies.rolling(props.stock.model(r.what), x, up, z, yaw, v.angle, look.size, bale ? { burn: .75, tint: 0x4a3424, much: min(.7, v.t * .5), flash: .08 } : {})
        if (w.often(bale ? 8 : 18)) this.mote(DUST, x - c * look.r + some(1.4) * s, .15, z - s * look.r + some(1.4) * c, -c * .8 + some(.6), .5 + random() * .4, -s * .8 + some(.6), 1, .2, .8, -.05, 1.2, EARTH, .5); if (!bale && w.often(9)) this.mote(CHIP, x + some(1.4) * s, .3, z + some(1.4) * c, -c * 2 + some(1), 2, -s * 2 + some(1), .8, .08, .06, 9, .2, 0x8a6a44, 1)
        if (bale) { fx.marks.put(POOL, x, z, 2.6, ink(0xff8a34).l, .8 + w.light.weather.w * .5); if (w.often(48)) { const a = random() * TAU; this.mote(FIRE, x + c * cos(a) * .75 + some(.7) * s, .8 + up + sin(a) * .75, z + s * cos(a) * .75 + some(.7) * c, -c * 1.6 + some(.4), 1.6, -s * 1.6 + some(.4), .5, .24, .7, -1, .8, 0xff8a34, 1.25) } if (w.often(12)) this.mote(SMOKE, x - c * .5, 1.5, z - s * .5, -c + some(.4), 1.5, -s + some(.4), 1.7, .3, 1.3, -.1, .6, 0x3e3832, .6); if (w.often(18)) this.mote(EMBER, x + some(.8), 1, z + some(.8), some(1.4), 2 + random(), some(1.4), 1, .06, .02, -.1, .5, 0xffb050, 1.8) }
      }
    }
    if (this.rolls.size > works.rollers.length) for (const id of this.rolls.keys()) if (!works.rollers.some(r => r.id === id)) this.rolls.delete(id)
    for (let k = this.tracks.length - 1; k >= 0; k--) {
      const t = this.tracks[k], look = ROLLS[t.what], n = t.pts.length, from = clamp(floor((t.reached - t.low) / max(.1, t.high - t.low) * (n - 1)), 0, n - 1), fade = min(1, t.left / 3); t.left -= dt; if (t.left <= 0) { this.tracks.splice(k, 1); continue }
      this.bands.strip(look.band, from ? t.pts.slice(from) : t.pts, look.half, [.5, .4, .3], look.much * fade, { share: t.left / 6, over: .3, y: .06 }); if (t.what === 'bale' && t.left > 2.5 && w.often(26)) { const p = t.pts[from + floor(random() * (n - from))]; this.mote(random() < .7 ? FIRE : EMBER, p.x + some(.7), .1, p.z + some(.7), some(.2), 1, some(.2), .5, .12, .3, -.7, .8, 0xff8432, 1.1) }
    }
  }

  // ---- what comes down ----------------------------------------------------------------------------------------------
  fall(ev: On<'fall'>) {
    const { w, props, works } = this, { fx } = w, { x, z, r, dur, what } = ev, site = props.sites[ev.spot], s = site?.spot; if (!s) return; const { bodies, stock } = props
    if (dur > .2) this.shows.run(dur, k => { fx.marks.put(WARN, x, z, r, [1, .36, .16], r > 2 ? .58 : .8, { share: k, y: .1 }) })
    switch (what) {
      case 'boulder': {
        const p = props.spot(site, 'boulder'), size = p?.size ?? 1.2, from = p && p.grown > .3 ? [p.x, p.y + .5 * size, p.z] : [s.x, 2.6, s.z], rock = stock.model('boulder'), yaw = atan2(z - from[2], x - from[0]), seed = random() * 6; fx.skirt(from[0], from[2], .8, 8, EARTH); fx.spray(CHIP, from[0], from[1], from[2], 0x9a8a72, 9, 2.2, { size: .12, life: 1, gravity: 10, up: .5 })
        this.shows.run(dur, k => { const e = k * k, px = mix(from[0], x, .25 * k + .75 * e), pz = mix(from[2], z, .25 * k + .75 * e), py = mix(from[1], .75, e) + sin(k * PI) * .7 * (1 - k); bodies.middle(rock, px, py, pz, turn(yaw, -k * 7 - seed), size); fx.marks.shade(px, pz, 1 + k * .4, .2 + .3 * k); if (w.often(40)) this.mote(DUST, px + some(.6), py + some(.4), pz + some(.6), 0, .3, 0, .8, .2, .7, 0, 1, EARTH, .5) }); break
      }
      case 'pillar': {
        // It leans, hangs for a moment, and goes over.
        const p = props.spot(site, 'hoodoo'), size = p?.size ?? 1, model = p?.kit.base ?? stock.model('hoodoo'), yaw = atan2(z - s.z, x - s.x); fx.skirt(s.x, s.z, .9, 9, 0xc8b090)
        this.shows.run(dur, k => { const a = PI * .47 * k ** 2.6; bodies.put(model, s.x, 0, s.z, turn(yaw, -a), size); if (w.often(30)) { const h = random() * 3 * size; this.mote(CHIP, s.x + cos(yaw) * sin(a) * h + some(.4), cos(a) * h, s.z + sin(yaw) * sin(a) * h + some(.4), some(.5), .3, some(.5), .9, .09, .07, 9, .2, 0xc0a47c, 1) } }); break
      }
      case 'icehole': fx.cracks(x, z, r * 1.2, 2, 0x3a5a70); break
      case 'fireball': {
        const gun = props.spot(site, 'ladle'), from: [number, number, number] = gun ? [gun.x + cos(gun.yaw) * 1.7 * gun.size, gun.y + 2.1 * gun.size, gun.z + sin(gun.yaw) * 1.7 * gun.size] : [s.x, 1.7, s.z], l = hypot(x - from[0], z - from[2]) || 1
        if (gun) { fx.muzzle(...from, (x - from[0]) / l, .7, (z - from[2]) / l, 1.8, 0xffa050); w.shake(.12) } else fx.gather('fire', ...from, .9, .2); w.debris.lob(ARMS.meteor, from, [x, .3, z], dur, gun ? 5.4 : 3.6, { size: gun ? 1.1 : .9, trail: 'fire', spin: 7 })
        fx.streak(0xffa448, gun ? .7 : .5, dur, (k, o) => { o.x = mix(from[0], x, k); o.z = mix(from[2], z, k); o.y = mix(from[1], .3, k) + 4 * (gun ? 5.4 : 3.6) * k * (1 - k) }, { kind: 3, tail: .34, power: 1.3 }); break
      }
      case 'blast': if (works.def.id === 'powder-store') this.fuse(s.x, s.z, x, z, dur); else { const from: [number, number, number] = [s.x, 1.2, s.z]; w.debris.lob(ARMS.flask, from, [x, .3, z], dur, 2.6, { size: 1.7, trail: 'smoke' }) } break
      case 'steam': fx.gather('wind', x, .3, z, 1, .2); break
      case 'lightning': break
    }
  }
  /** A cord on the ground that burns away, all the way to the powder. */
  private fuse(ax: number, az: number, bx: number, bz: number, seconds: number) {
    const { w } = this, { fx } = w, n = 22, far = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / far, nz = (bx - ax) / far, way = Array.from({ length: n }, (_, i) => { const k = i / (n - 1), side = sin(k * 11) * .16 * sin(k * PI); return [mix(ax, bx, k) + nx * side, .07, mix(az, bz, k) + nz * side] })
    this.shows.run(seconds, k => {
      const at = k * (n - 1), i = floor(at), f = at - i, a = way[i], b = way[min(n - 1, i + 1)], x = mix(a[0], b[0], f), z = mix(a[2], b[2], f), rest = [x, .07, z, ...way.slice(i + 1).flat()]; if (rest.length > 3) fx.strands.line(rest, rest.length / 3, .07, .07, [.3, .24, .17], 1, ROPE, .3)
      fx.marks.put(POOL, x, z, .9, ink(0xffb050).l, 1.2); if (w.often(80)) this.mote(SPARK, x, .1, z, some(2.6), 1 + random() * 2, some(2.6), .35, .055, .012, 7, .3, 0xffd890, 2.1); if (w.often(16)) this.mote(SMOKE, x, .15, z, some(.2), .7, some(.2), .9, .08, .34, -.05, .6, 0xb0a89c, .5)
    })
    // Whoever knows what is in those kegs has time to be afraid.
    for (let k = 0; k < 3; k++) fx.after(seconds - 1.2 + k * .4, () => fx.ring(bx, bz, 3.4, .4, 0xffa050, .36, .8))
  }
  land(ev: On<'land'>) {
    const { w, props, works } = this, { fx } = w, { x, z, r, what } = ev, { now } = fx; if (what !== 'icehole') this.strike(x, z, r + .5, what === 'steam' ? 1.3 : what === 'lightning' ? .5 : 1.9, what !== 'lightning')
    w.land.stir(x, z, r + 1.6, 1, now, .7, 5); if (what !== 'lightning') this.jolt(x, z, r + 2.5, .3)
    switch (what) {
      case 'boulder': {
        fx.quake(x, z, r + .4, 1.3); fx.cracks(x, z, r * 1.1, 9); fx.skirt(x, z, r, 18, EARTH); for (let k = 0; k < fx.some(8); k++) w.debris.toss(ARMS.stone, x, .5, z, some(5), 3 + random() * 3.4, some(5), { size: 1 + random(), life: 2.6 }); w.shake(.26);
        // The first one stays where it is and shuts the road; the others break.
        fx.after(.05, () => { if (w.engine.barriers.some(b => b.wonder === 'boulder' && hypot(b.x - x, b.z - z) < 1)) return; const rock = props.stock.model('boulder'); for (let k = 0; k < 4; k++) w.debris.toss(rock, x + some(.4), .7, z + some(.4), some(3.4), 2.4 + random() * 2, some(3.4), { size: .42 + random() * .2, life: 4.2, spin: 4, bounce: .25 }) }); break
      }
      case 'pillar': {
        const s = props.sites.reduce((a, b) => hypot(b.spot.x - x, b.spot.z - z) < hypot(a.spot.x - x, a.spot.z - z) ? b : a).spot, dx = x - s.x, dz = z - s.z; fx.quake(x, z, r + .6, 1.2); w.shake(.24)
        // It breaks where it lies: drums, splinters, and a long cloud of dust.
        for (let k = 0; k < 6; k++) { const u = .35 + k * .19, px = s.x + dx * u, pz = s.z + dz * u; fx.skirt(px, pz, .8, 5, 0xc8b090); fx.cracks(px, pz, .9, 6); w.debris.toss(ARMS.boulder, px, .4, pz, some(1.6), 1.2 + random() * 1.4, some(1.6), { size: .95 - k * .07, life: 5.4, spin: 3, tint: 0xc09468, much: .75, bounce: .2 }); w.debris.toss(ARMS.stone, px, .5, pz, some(4), 3 + random() * 2, some(4), { size: 1 + random() * .6, life: 2.4, tint: 0xc09468, much: .7 }) } break
      }
      case 'icehole': {
        this.pits.push({ x, z, r, t: 0, seed: random() }); this.strike(x, z, r + .2, 0, false, { down: 'water' }); fx.shatter(x, .15, z, 1.6); splash(w, x, .2, z, 34, 6, { size: .12, end: .05, life: 1, gravity: 11, up: 1.1, from: r * .6 }); fx.spray(DUST, x, .3, z, 0xeaf4fa, 9, 2, { size: .4, end: 1.4, life: 1, power: .55, from: r * .5 }); for (let k = 0; k < fx.some(8); k++) { const a = random() * TAU; w.debris.toss(SLAB, x + cos(a) * r * .6, .2, z + sin(a) * r * .6, cos(a) * 2.6, 3.4 + random() * 2.6, sin(a) * 2.6, { size: .5 + random() * .5, life: 1.6, spin: 6 }) } fx.ring(x, z, r * .6, r + 1.6, 0xd4eaf6, .5, .8); w.shake(.2); break
      }
      case 'blast': {
        const fused = works.def.id === 'powder-store'; fx.blast(x, .2, z, r, { big: true }); fx.wave('fire', x, z, r * 1.3, 1.2); blaze(w, x, z, r * .7, 18); w.shake(fused ? .45 : .24); if (!fused) break
        fx.after(.09, () => fx.blast(x + .9, .5, z - .5, r * .62, { big: true, tone: 0xffa040 })); fx.after(.2, () => fx.blast(x - 1, .3, z + .5, r * .5, {})); for (let k = 0; k < fx.some(12); k++) w.debris.toss(ARMS.plank, x, .6, z, some(9), 6 + random() * 6, some(9), { size: .8 + random() * .6, life: 2.6, trail: k % 3 ? 'smoke' : 'fire', tint: 0x4a3626, much: .6 }); this.after(CHARRED, [{ x: x - r * .5, z, dx: 1, dz: 0 }, { x: x + r * .5, z, dx: 1, dz: 0 }], r * .8, 9, 1); break
      }
      case 'steam': {
        fx.skirt(x, z, r, 14, 0xe8eef0); fx.ring(x, z, .3, r + .6, 0xe8f2f4, .4, .9); fx.pillar(x, z, r * .5, 6.4, 0xe4eef2, .7, .3); w.shake(.16)
        for (let q = 0; q < 6; q++) fx.after(q * .09, () => { for (let k = 0; k < fx.some(9); k++) this.mote(DUST, x + some(r * .8), .2, z + some(r * .8), some(1), 4 + random() * 5, some(1), 1.1 + random() * .5, .24, 1.1, .6, 1.3, 0xeef4f6, .6); for (let k = 0; k < fx.some(5); k++) this.mote(DROP, x + some(.8), .3, z + some(.8), some(3), 5 + random() * 4, some(3), 1, .055, .03, 11, .1, 0x9cbec8, 1) }); this.after(WET, [{ x: x - r * .4, z, dx: 1, dz: 0 }, { x: x + r * .4, z, dx: 1, dz: 0 }], r * .8, 5); break
      }
      case 'lightning': {
        for (const { spot, props: list } of props.sites) if (spot.lit) { const p = list.find(p => p.def.m === 'rodspire'); if (p) { const top = 5.2 * p.size * p.body.high; fx.bolt([{ x: p.x + some(2), y: 11, z: p.z - 2 }, { x: p.x, y: top, z: p.z }], 0xc4d8ff, .3, .24, { jag: 1, forks: 2 }); fx.bolt([{ x: p.x, y: top, z: p.z }, { x: mix(p.x, x, .5), y: top * .7 + 1, z: mix(p.z, z, .5) }, { x, y: .2, z }], 0xc4d8ff, .26, .26, { jag: .9, forks: 1 }) } }
        thunderbolt(w, x, 0, z, .8, 0xb4c8f4); fx.after(.09, () => thunderbolt(w, x + some(1), 0, z + some(1), .55, 0xb4c8f4)); fx.ring(x, z, .4, r + 1.4, 0xc4d8ff, .4, 1); fx.shell(x, .1, z, r + .6, 0xc4d8ff, .35, .7, 'wave', .5); w.shake(.28); break
      }
      case 'fireball': fx.blast(x, .3, z, r, { big: true }); fx.wave('fire', x, z, r * 1.2, 1.1); blaze(w, x, z, r * .8, 18); fx.marks.keep(now, 5, FLAMES, x, z, r * .9, ink(0xff7a2a).l, .9); w.shake(.3); break
    }
  }

  // ---- what lies on a stretch ---------------------------------------------------------------------------------------
  /** What is left on the ground for some seconds when something is over. */
  private after(band: number, pts: readonly Step[], half: number, seconds: number, share = 0, much = 1, tone: Paint = 0x8a8a8a, cools = true) { const t = ink(tone).l; this.shows.run(seconds, k => this.bands.strip(band, pts, half, t, much * min(1, (1 - k) * 2.2), { share: cools ? share * (1 - k) ** 1.6 : share, y: .055, over: 1 })) }
  private flooded() {
    const { w, works } = this, { dt } = w
    for (const f of works.floods) { let l = this.lakes.get(f.id); if (!l) { this.lakes.set(f.id, l = { what: f.what, pts: f.pts, t: 0, dur: f.dur, over: 0, seed: random() }); this.pour(l) } l.t += dt; l.t += clamp(f.t - l.t, -.05, .05) }
    for (const [id, l] of this.lakes) { if (!works.floods.some(f => f.id === id)) { if (!l.over) this.drain(l); l.over += dt; l.t += dt } if (l.over > .7) { this.lakes.delete(id); continue } this.lake(l) }
  }
  /** The moment it breaks loose. */
  private pour(l: Lake) {
    const { w } = this, { fx } = w, { pts, what } = l, p = pts[pts.length >> 1]; if (!p) return
    switch (what) {
      case 'lava': case 'iron': fx.wave('fire', p.x, p.z, 3, 1.1); fx.flash(p.x, 1, p.z, 9, 0xff8a34, .6); fx.spray(DROP, p.x, .3, p.z, 0xffa040, 26, 5, { size: .16, end: .05, life: 1, gravity: 11, up: 1, power: 1.7 }); w.shake(.2); break
      case 'roots': { w.shake(.14); const n = pts.length; for (let i = 0; i < n; i += 2) { const q = pts[i]; fx.after(abs(i - n / 2) * .03, () => { fx.skirt(q.x, q.z, 1, 5, 0xa08a62); fx.spray(CHIP, q.x, .2, q.z, 0x6a5236, 6, 3.2, { size: .13, life: 1, gravity: 10, up: 1 }) }) } break }
      case 'cold': fx.wave('frost', p.x, p.z, 3.4, 1); for (let i = 0; i < pts.length; i += 3) { const q = pts[i]; fx.after(abs(i - pts.length / 2) * .035, () => fx.spray(SHARD, q.x, .2, q.z, 0xe0f2fc, 5, 2.4, { size: .13, life: .9, gravity: 8, up: 1 })) } break
      case 'sun': fx.flash(p.x, 2, p.z, 14, 0xffd890, .7); fx.ring(p.x, p.z, .5, 4, 0xffd890, .5, .8); break
      case 'sulfur': case 'spore': case 'poison': fx.wave('venom', p.x, p.z, 2.6, .6); break
      default: fx.wave('fire', p.x, p.z, 2.8, .9); for (let i = 0; i < pts.length; i += 2) { const q = pts[i]; fx.after(abs(i - pts.length / 2) * .03, () => { for (let k = 0; k < fx.some(4); k++) this.mote(FIRE, q.x + some(1.4), .2, q.z + some(1.4), some(.4), 2 + random(), some(.4), .6, .3, .9, -.8, .8, LAKES[what].tone, 1.2) }) }
    }
  }
  /** It is over: what it has done to the ground stays for a while. */
  private drain(l: Lake) {
    const { pts, what } = l
    if (what === 'lava') this.after(MOLTEN, pts, HALF, 7, 1, 1, 0xff8a34, false); if (what === 'iron') this.after(MOLTEN, pts, HALF, 11, 1, 1, 0xffa050, false)
    if (what === 'fire' || what === 'birdfire' || what === 'soulfire' || what === 'lava') this.after(CHARRED, pts, HALF, 13, .9); if (what === 'cold') { this.after(FROZEN, pts, HALF, 3, 0, .9); this.after(WET, pts, HALF, 7) } if (what === 'roots') this.after(ROOTED, pts, HALF * .9, 5, 0, .8)
  }
  private lake(l: Lake) {
    const { w, bands } = this, { fx, now, dt } = w, { pts, what, t } = l, look = LAKES[what], n = pts.length, front = ease(min(1, t / .55)), fade = l.over ? 1 - l.over / .7 : min(1, t / .25), tone = ink(look.tone).l, long = n * 1, mid = (n - 1) / 2
    // Molten iron grows a skin and stops; lava stays liquid nearly to the end.
    const crust = what === 'iron' ? ease(clamp((t - .7) / (l.dur * .7))) : what === 'lava' ? .12 + .5 * clamp((t - l.dur + 1.6) / 1.6) : what === 'soulfire' ? .34 : 0
    bands.strip(look.band, pts, HALF, tone, look.much * fade, { front, share: crust, own: l.seed }); const live = fade * front, near = (k: number) => pts[clamp(Math.round(mid + (k - .5) * (n - 1) * front), 0, n - 1)]
    if (look.light) for (let i = 1; i < n; i += 4) if (abs(i - mid) <= mid * front + .5) fx.marks.put(POOL, pts[i].x, pts[i].z, 3.6, ink(look.light).l, (.34 + w.light.weather.w * .5) * live * (1 - crust * .7) * (.9 + .1 * sin(now * 9 + i)))
    /** Something small somewhere on it, so many a metre and second. */
    const rise = (many: number, make: (x: number, z: number, p: Step) => void) => { const count = many * long * live * dt; for (let k = floor(count + random()); k > 0; k--) { const p = near(random()), side = some(HALF * .92); if (w.near(p.x, .5, p.z, 1.5)) make(p.x - p.dz * side, p.z + p.dx * side, p) } }
    // Flames stay below the knees of whoever has to be seen walking through them.
    switch (what) {
      case 'lava': case 'iron': rise(1.6 * (1 - crust * .8), (x, z) => this.mote(EMBER, x, .1, z, some(.6), 1.4 + random() * 1.4, some(.6), 1.1, .07, .02, -.1, .5, 0xffa848, 1.8)); rise(1.1 * (1 - crust), (x, z) => this.mote(FIRE, x, .06, z, 0, 1, 0, .5, .14, .42, -.7, .8, 0xff7a2a, 1.1)); rise(.5, (x, z) => this.mote(SMOKE, x, .3, z, some(.2), .9, some(.2), 1.7, .2, 1, -.05, .6, what === 'iron' ? 0x9a948c : 0x4a423c, .4)); rise(.25 * (1 - crust), (x, z) => { for (let k = 0; k < 3; k++) this.mote(DROP, x, .1, z, some(1.6), 2 + random() * 1.6, some(1.6), .6, .1, .04, 10, .1, 0xffb050, 1.7) }); if (what === 'iron') rise(1.4 * (1 - crust), (x, z) => this.mote(SPARK, x, .1, z, some(2.4), 2 + random() * 2, some(2.4), .5, .05, .014, 9, .2, 0xffe0a0, 2)); break
      case 'fire': case 'birdfire': case 'soulfire': { const soul = what === 'soulfire'; rise(soul ? 1.6 : 2.6, (x, z) => { const tall = random() < .14 ? 1.5 : 1; this.mote(FIRE, x, .05, z, some(.25), (.8 + random() * .5) * tall, some(.25), .44, .15, .36 * tall, -.6, .8, look.tone, soul ? .55 : .95) }); rise(soul ? .8 : 1.1, (x, z) => this.mote(EMBER, x, .3, z, some(.7), 1.8 + random(), some(.7), 1, .06, .02, -.2, .5, soul ? 0xb4c4d4 : 0xffb050, soul ? 1.2 : 1.7)); if (soul) { rise(1.5, (x, z) => this.mote(WISP, x, .25, z, some(.4), 1.1 + random() * .7, some(.4), 1.2, .3, .08, -.3, .5, 0xa4b8cc, .8)); rise(.8, (x, z) => this.mote(DUST, x, .4, z, some(.3), 1.3, some(.3), 1.4, .25, .9, -.2, .5, 0x9caab8, .3)) } else rise(.6, (x, z) => this.mote(SMOKE, x, 1.1, z, some(.3), 1.1, some(.3), 1.6, .3, 1.2, -.05, .6, 0x3a332e, .45)); if (what === 'birdfire') rise(.35, (x, z) => this.mote(PLUME, x, 1.6, z, some(.5), -.3, some(.5), 1.5, .2, .16, .2, .8, 0xe88a3c, 1.1)); break }
      case 'sulfur': case 'spore': case 'poison': rise(1.7, (x, z) => this.mote(DUST, x, .25, z, some(.3), .4 + random() * .4, some(.3), 2, .4, 1.3, -.02, .6, look.tone, .4)); if (what === 'spore') rise(1.8, (x, z) => this.mote(EMBER, x, .3, z, some(.3), .5, some(.3), 2.2, .065, .04, -.05, .6, 0xe0b8c4, 1.2)); if (what === 'poison') rise(1.6, (x, z) => this.mote(BUBBLE, x, .1, z, 0, .7, 0, 1.1, .07, .17, -.2, .4, 0xb4b06a, .9)); break
      case 'cold': rise(1.3, (x, z) => this.mote(FLAKE, x, .8 + random(), z, some(.3), -.3, some(.3), 1.8, .1, .07, 0, .6, 0xf2faff, 1)); rise(.6, (x, z) => this.mote(DUST, x, .2, z, some(.3), .25, some(.3), 1.8, .3, 1.1, 0, .6, 0xe4f0f8, .3)); break
      case 'sun': for (let i = 1; i < n; i += 3) { const p = pts[i], sway = sin(now * .7 + i) * .3; fx.strands.line([p.x - 7.6 + sway, 13, p.z - 2.4, p.x - 3.8 + sway * .5, 6.5, p.z - 1.2, p.x, .1, p.z], 3, 1, 2.6, tone, .3 * live * (.85 + .15 * sin(now * 5 + i * 2)), LIGHTLINE, .2) } rise(2.2, (x, z) => this.mote(EMBER, x, .2, z, some(.2), .8 + random() * .6, some(.2), 1.2, .055, .02, -.1, .5, 0xffe0a0, 1.6)); rise(.6, (x, z) => this.mote(DUST, x, .2, z, 0, .7, 0, 1, .16, .6, -.1, .6, 0xf4e0b8, .3)); break
      case 'roots': for (let i = 0; i < n * 2; i++) { const p = pts[min(n - 1, i >> 1)], d = abs((i >> 1) - mid), up = springy(clamp((t - d * .035) / .4)) * Number(t > d * .035) * (l.over ? 1 - ease(l.over / .7) : 1); if (up <= .02) continue; const side = (i % 2 ? 1 : -1) * (.3 + (i % 3) * .34), a = i * 2.4 + 1; w.piece(ROOT, p.x - p.dz * side, -.62 * (1 - min(1, up)) * .9, p.z + p.dx * side, { yaw: a, size: (.8 + (i * 7 % 5) * .13) * (.35 + .65 * up), seed: (i * .37 + l.seed) % 1, roll: sin(now * 1.3 + i) * .03 }) } rise(.35, (x, z) => this.mote(LEAFLET, x, .6, z, some(.5), .5, some(.5), 1.8, .12, .09, .4, .8, 0x98a060, 1)); break
    }
  }

  // ---- what tears a road open, or runs through it ---------------------------------------------------------------------
  sweep(ev: On<'sweep'>) {
    const { w, works } = this, { fx } = w, { pts, what } = ev, n = pts.length, { biome } = w.engine.level.map; if (!n) return
    if (what === 'quake') {
      w.shake(.7); for (let k = 0; k < 3; k++) this.wide(ev.x, ev.z, 24, 0xc4b08a, 1.6, .7 - k * .16, k * .22); fx.quake(ev.x, ev.z, 2.2, 1.2); fx.cracks(ev.x, ev.z, 3.4, 10); w.land.stir(ev.x, ev.z, 26, 1, w.now, 1.5, 26)
      for (const path of w.engine.paths) for (let i = 0; i < path.pts.length; i += 7) { const p = path.pts[i], late = hypot(p.x - ev.x, p.z - ev.z) * .028; if (random() < .85) fx.after(late, () => { if (!w.near(p.x, .5, p.z, 2)) return; fx.skirt(p.x, p.z, 1.2, 6, EARTH); if (random() < .5) w.debris.toss(ARMS.stone, p.x + some(1), .1, p.z + some(1), some(1), 2.4 + random() * 1.6, some(1), { size: .7 + random() * .6, life: 1.6 }) }) }
      for (const f of w.foes.all.values()) { const d = hypot(f.x - ev.x, f.z - ev.z); fx.after(d * .028, () => { if (!f.kill) f.actor.jolt(some(1), some(1), .5) }) } this.strike(ev.x, ev.z, 99, .9, false); return
    }
    if (what === 'collapse') {
      const sky = SKYLANDS.has(biome) || works.def.play.kind === 'pair', stone = works.def.play.kind === 'pair', bottom = biome === 'volcano' ? DOWN.lava : sky ? DOWN.sky : DOWN.water; const leaves = works.def.id === 'drawbridge'; this.holes.push({ pts, t: 0, shut: 0, bottom, gap: false, stone, leaves }); w.shake(.36); this.strike(ev.x, ev.z, 2, 0, false, { pts, down: bottom === DOWN.lava ? 'lava' : bottom === DOWN.sky ? 'sky' : 'water' })
      if (!leaves) pts.forEach((p, i) => { for (const e of [-1, 1]) { const x = p.x - p.dz * e * .8, z = p.z + p.dx * e * .8, late = abs(i - n / 2) * .02; if (stone) w.debris.toss(i % 2 ? ARMS.boulder : ARMS.stone, x, .2, z, some(2), 2 + random() * 1.8, some(2), { size: i % 2 ? .5 : 1.4, life: .75, late, tint: 0x8c84a0, much: .5 }); else w.debris.toss(ARMS.plank, x, .2, z, some(2.4), 2.6 + random() * 2.4, some(2.4), { size: 1.1 + random() * .5, life: .72, late, spin: 5 }) } }); fx.skirt(ev.x, ev.z, 1.8, 14, EARTH)
      if (bottom === DOWN.water) for (let i = 0; i < n; i += 2) { const p = pts[i]; fx.after(.32 + random() * .2, () => splash(w, p.x, .05, p.z, 10, 4.6, { size: .11, end: .05, life: .9, gravity: 11, up: 1.2 })) } if (bottom === DOWN.lava) fx.after(.34, () => fx.spray(DROP, ev.x, .1, ev.z, 0xffa040, 24, 5, { size: .14, end: .05, life: 1, gravity: 11, up: 1.2, power: 1.7 })); return
    }
    // A wave: it comes from the far end of the stretch and runs against the march.
    const high = what === 'wave' ? 2.7 : 1.6, seconds = .32 + .052 * n, long = pts.reduce((s, p, i) => i ? s + hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0, 0); let last = n; w.shake(what === 'wave' ? .4 : .2); { const p = pts[n - 1]; this.strike(ev.x, ev.z, 2, 1.25, false, { pts, dx: -p.dx, dz: -p.dz }) }
    this.shows.run(seconds, k => {
      const s = long * (1.02 - k * 1.06), i = clamp(Math.round(s / long * (n - 1)), 0, n - 1), p = pts[i], tall = high * min(1, k * 7) * max(.12, 1 - max(0, k - .72) * 3.2); this.bands.crest(pts, s, tall, 1.95)
      this.bands.strip(STREAM, pts.slice(i), 1.85, [.2, .46, .54], .95, { share: 1, own: -1, over: .4 }); this.bands.strip(WET, pts.slice(i), 1.95, [.5, .5, .5], 1, { over: .4, y: .055 })
      while (last > i) { last--; const q = pts[last]; this.jolt(q.x, q.z, 1.8, .5); if (last % 2) { splash(w, q.x, tall * .6, q.z, 9, 4, { size: .13, end: .05, life: .9, gravity: 10, up: .8, from: 1.2 }); w.land.stir(q.x, q.z, 3, 1, w.now, .6) } }
      for (let q = 0; q < 3; q++) if (w.often(46)) { const u = some(1.9); froth(w, p.x - p.dz * u - p.dx * tall * .5, tall * (.7 + random() * .3), p.z + p.dx * u - p.dz * tall * .5, -p.dx * 3 + some(1.4), 1.4 + random() * 1.6, -p.dz * 3 + some(1.4), 1.2) }
    }, { end: () => { this.shows.run(1.5, k => this.bands.strip(STREAM, pts, 1.85, [.2, .46, .54], .9 * (1 - k), { share: .6, own: .6, front: 1 - k * .15 })); this.after(WET, pts, 1.95, 7); const p = pts[0]; fx.skirt(p.x, p.z, 1.8, 16, 0xe8f4f6); splash(w, p.x, .5, p.z, 26, 5, { size: .13, end: .05, life: 1, gravity: 10, up: .9 }) } })
  }
  private open() {
    const { w, bands } = this, { dt, fx } = w, gap = w.engine.barriers.some(b => b.wonder === 'gap')
    for (let k = this.holes.length - 1; k >= 0; k--) {
      const h = this.holes[k], n = h.pts.length; h.t += dt; if (gap && h.t < 2) h.gap = true; if (h.shut || (h.gap ? !gap : h.t > 2.6)) { if (!h.shut) this.mend(h); h.shut += dt; if (h.shut > .55) { this.holes.splice(k, 1); continue } } const open = ease(min(1, h.t / .3)) * (1 - ease(h.shut / .55)); bands.strip(HOLE, h.pts, 1.72, [1, 1, 1], 1, { front: open, own: h.bottom, over: .5 })
      if (h.leaves) this.leaf(h, open); else if (!h.stone) for (let i = 0; i < n; i += 2) for (const e of [-1, 1]) { const q = h.pts[i], c = (i * 5 + (e > 0 ? 2 : 0)) % 4; if (!c || abs(i - (n - 1) / 2) > (n - 1) / 2 * open) continue; w.piece(POST, q.x - q.dz * e * 1.5, -.14 * c, q.z + q.dx * e * 1.5, { yaw: i * 2.1 + e, pitch: (c - 2) * .16, roll: (i % 3 - 1) * .14, size: open, seed: (i * .37 + .1) % 1 }) }
      const p = h.pts[floor(random() * n)]; if (h.bottom === DOWN.lava) { fx.marks.put(POOL, h.pts[n >> 1].x, h.pts[n >> 1].z, 3.4, ink(0xff8a34).l, .7 * open); if (w.often(10)) this.mote(EMBER, p.x + some(1), .1, p.z + some(1), some(.4), 1.6, some(.4), 1.2, .06, .02, -.1, .4, 0xffa848, 1.7) } else if (h.bottom === DOWN.sky) { if (w.often(9)) this.mote(DUST, p.x + some(1.2), .1, p.z + some(1.2), some(.3), .5, some(.3), 1.6, .3, 1, -.02, .6, 0xa49cc0, .3) } else if (w.often(6)) this.mote(DROP, p.x + some(1), .05, p.z + some(1), some(.6), 1.8, some(.6), .7, .05, .03, 8, .2, 0x86a8b2, .8)
    }
    for (let k = this.pits.length - 1; k >= 0; k--) {
      const p = this.pits[k]; p.t += dt; if (p.t > 7) { this.pits.splice(k, 1); this.w.fx.marks.keep(w.now, 5, FROST, p.x, p.z, p.r * 1.1, [.8, .9, 1], .6); continue } const back = clamp((p.t - 4.6) / 2.3), grown = springy(min(1, p.t / .3)); bands.disc(ICEHOLE, p.x, p.z, p.r * min(1.05, grown), [1, 1, 1], min(1, (7 - p.t) * 4), { share: back, own: p.seed })
      for (let i = 0; i < 8; i++) { const a = i * 2.4 + p.seed * 6 + p.t * .05, d = p.r * (.28 + (i * 7 % 10) * .05); w.piece(SLAB, p.x + cos(a) * d, .03 + sin(p.t * 1.9 + i) * .03, p.z + sin(a) * d, { yaw: a * 2, pitch: sin(p.t * 1.6 + i) * .09, roll: cos(p.t * 1.4 + i * 2) * .09, size: (.42 + (i * 3 % 4) * .11) * min(1, p.t * 3) * (1 - ease(clamp((p.t - 6.3) / .6))), seed: (i * .31) % 1 }) } if (w.often(5 * (1 - back))) this.mote(DUST, p.x + some(p.r * .7), .1, p.z + some(p.r * .7), 0, .4, 0, 1.6, .2, .8, 0, .6, 0xeaf4fa, .3)
    }
  }
  /** A bridge is drawn up from both ends: its leaves stand on their hinges and hang on chains until they fall back. */
  private leaf(h: Hole, open: number) {
    const { w } = this, { strands } = w.fx, n = h.pts.length, shake = h.shut ? 0 : max(0, 1 - h.t * 1.4) * sin(w.now * 40) * .02
    for (const [i, side] of [[0, 1], [n - 1, -1]] as const) {
      const p = h.pts[i], q = h.pts[i + side * min(3, n - 1)], l = hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / l, dz = (q.z - p.z) / l, yaw = atan2(dz, dx), up = open * 1.32 + shake, x = p.x - dx * .1, z = p.z - dz * .1, far = hypot(h.pts[n >> 1].x - p.x, h.pts[n >> 1].z - p.z) / 3.2; w.piece(LEAF, x, .1, z, { yaw, pitch: up, size: far })
      for (const e of [-1.2, 1.2]) { const tip = [x + dx * cos(up) * 2.9 * far - dz * e * far, .2 + sin(up) * 2.9 * far, z + dz * cos(up) * 2.9 * far + dx * e * far] as const, foot = [p.x - dx * 1.7 - dz * e * 1.35, .1, p.z - dz * 1.7 + dx * e * 1.35] as const; strands.span(...foot, ...tip, .16, [.15, .155, .17], 1, CHAIN, .12 * open) }
    }
  }
  /** The planks are laid again, from both ends. */
  private mend(h: Hole) { const { w } = this, n = h.pts.length; w.fx.skirt(h.pts[n >> 1].x, h.pts[n >> 1].z, 1.4, 8, EARTH); if (h.leaves) w.fx.after(.42, () => { const p = h.pts[n >> 1]; w.fx.quake(p.x, p.z, 1.7, .9); w.fx.skirt(p.x, p.z, 1.6, 14, EARTH); w.shake(.16) }); if (h.stone || h.leaves) return; this.shows.run(.6, k => h.pts.forEach((p, i) => { const late = 1 - abs(i - (n - 1) / 2) / max(1, n / 2), t = clamp((k - late * .45) / .4), y = .06 + (1 - ease(t)) * 1.5; if (t > 0) for (const e of [-.62, .62]) w.piece(ARMS.plank, p.x - p.dz * e, y, p.z + p.dx * e, { yaw: atan2(p.dx, -p.dz), pitch: (1 - t) * 2 * Math.sign(e), size: 1.7, seed: (i * .37) % 1 }) })) }
  /** What lay across the road is gone again. */
  opened(ev: On<'open'>) {
    const { w } = this, { fx } = w, { x, z } = ev; if (ev.what === 'boulder') { fx.quake(x, z, 1.4, 1); fx.skirt(x, z, 1.2, 12, EARTH); const rock = this.props.stock.model('boulder'); for (let k = 0; k < 5; k++) w.debris.toss(rock, x + some(.5), .7, z + some(.5), some(3), 2 + random() * 2, some(3), { size: .4 + random() * .2, life: 3.4, spin: 4 }); for (let k = 0; k < fx.some(9); k++) w.debris.toss(ARMS.stone, x, .8, z, some(4.4), 3 + random() * 2.4, some(4.4), { size: .9 + random() * .8, life: 2.2 }) }
    if (ev.what === 'portcullis') { fx.spray(SPARK, x, 2.4, z, 0xffd890, 9, 2, { size: .05, end: .014, life: .5, gravity: 8, power: 1.7 }); fx.skirt(x, z, 1.3, 7, EARTH) }
  }
  gate(ev: On<'gate'>) { if (ev.what !== 'portcullis') return; const { w } = this, { fx } = w, { x, z } = ev; fx.after(.33, () => { fx.quake(x, z, 1.9, 1.1); fx.skirt(x, z, 1.5, 14, EARTH); fx.spray(SPARK, x, .15, z, 0xffd890, 18, 4.4, { size: .06, end: .014, life: .5, gravity: 9, power: 2, from: 1 }); this.jolt(x, z, 3, .5); w.shake(.28) }); fx.after(.3, () => this.strike(x, z, 1.8, .8, false)) }
  /** The rock that shuts the road trembles under the blows and breaks up as its time runs out. */
  private blocks() { const { w, props } = this; for (const b of w.engine.barriers) if (b.wonder === 'boulder') { const left = b.life ? (b.lifeT ?? 0) / b.life : 1, shake = left < .2 ? sin(w.now * 47) * .03 * (1 - left * 5) : 0; props.bodies.middle(props.stock.model('boulder'), b.x + shake, .72, b.z, turn(b.id, 2 * b.id), 1.35, { seed: .2 }); w.fx.marks.shade(b.x, b.z, 1.3, .5); if (left < .3 && w.often(8)) this.mote(CHIP, b.x + some(.7), 1.1, b.z + some(.7), some(1), 1, some(1), .8, .09, .07, 9, .2, 0x9a8a72, 1) } }

  /** Whoever goes down with it is taken over from the other dead and sinks. */
  private sink() {
    const { w } = this, { fx, dt, now } = w
    if (this.diving.size) { const dead = w.fallen['all']; for (const [a, s] of this.diving) { const k = dead.findIndex(d => d.a === a); if (k < 0) continue; const d = dead[k]; dead.splice(k, 1); this.dives.push({ a, x: d.x, y: d.y, z: d.z, t: -random() * .12, into: s.down!, dx: s.x - d.x, dz: s.z - d.z, size: a.n[3] }) } this.diving.clear() }
    for (let k = this.dives.length - 1; k >= 0; k--) {
      const d = this.dives[k], { a } = d, slow = d.into === 'lava'; d.t += dt; const t = max(0, d.t), long = slow ? 1.5 : .62; if (t > long) { this.dives.splice(k, 1); if (d.into === 'water') { splash(w, d.x, .05, d.z, 9, 3.6, { size: .1, end: .04, life: .7, gravity: 11, up: 1.1 }); fx.ring(d.x, d.z, .2, 1, 0xdceef4, .5, .6) } continue }
      const y = slow ? -a.form.tall * d.size * .95 * ease(t / long) : .35 * sin(min(1, t * 3.4) * PI) * Number(t < .3) - max(0, t - .16) ** 2 * 13; a.place(d.x + d.dx * min(.3, t * .4) * .3, y, d.z + d.dz * min(.3, t * .4) * .3); a.yaw += slow ? 0 : dt * 3; a.mood(0, slow ? min(1, t * 1.4) : 0, 0, 0); a.marks(0, 0, 0); a.hold(now, a.has('hurt') ? 'hurt' : 'idle', slow ? .4 + .3 * sin(t * 9) : (t * 2.4) % 1); w.crowd.put(a.form, a.n)
      if (slow && w.often(20)) this.mote(random() < .7 ? FIRE : EMBER, d.x + some(.3), .15, d.z + some(.3), 0, 1.3, 0, .5, .2, .5, -.7, .8, 0xff8a34, 1.2); if (slow && w.often(5)) this.mote(ASH, d.x, .6, d.z, some(.4), 1, some(.4), 1, .1, .06, 0, .6, 0x4a423c, 1)
    }
    while (this.struck.length && now - this.struck[0].t > .6) this.struck.shift()
  }
  /** What lies on the road where somebody stands. */
  lying(x: number, z: number): Flooding | null { for (const l of this.lakes.values()) if (!l.over) for (const p of l.pts) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 4.4) return l.what; return null }
  /** How deep somebody stands in the water: whoever has not been dragged under by it wades. */
  wades(x: number, z: number, tall: number): number {
    let deep = 0; for (const p of this.pits) if (p.t < 6) deep = max(deep, clamp((p.r * .92 - hypot(p.x - x, p.z - z)) / .5) * min(1, p.t * 5) * (1 - clamp((p.t - 5) / .9))); for (const h of this.holes) if (h.bottom === DOWN.water && !h.shut) for (const p of h.pts) deep = max(deep, clamp((1.3 - hypot(p.x - x, p.z - z)) / .5) * min(1, h.t * 5))
    return deep * tall * .4
  }
  /** Lays a ribbon for somebody else. */
  lay(...ribbon: Parameters<Bands['strip']>) { this.bands.strip(...ribbon) }
  frame() { this.rolling(); this.flooded(); this.open(); this.blocks(); this.shows.frame(this.w.dt); this.sink() }
  /** A wave of pressure that runs over the ground. */
  shock(x: number, z: number, r: number, tone: Paint, seconds: number) { this.w.fx.marks.keep(this.w.now, seconds, SHOCK, x, z, r, ink(tone).l, .8) }
}
