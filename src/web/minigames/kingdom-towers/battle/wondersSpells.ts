// What a wonder does to the armies: bells that stun, a witch's brew that turns soldiers into frogs, rays out of an old stone, dragons
// that pass over the road, crows and coconuts that rain on it, gusts of a windmill, blessings on the towers, and a rainbow that carries
// people back to where they came from.
import type { WonderWorks } from '../../hero-towers/wonderWorks'
import { ARMS } from '../art/arms'
import { type Quat, times, turn } from '../art/moves'
import { Actor } from '../scene/actor'
import { ink, type Paint } from '../scene/fx'
import { FROST, POOL, RING, SHOCK } from '../scene/marks'
import { BUBBLE, CHIP, DROP, DUST, EMBER, FIRE, GLOW, HEART, HOOP, LEAFLET, NOTE, PLUME, RUNE, SHARD, SMOKE, STAR, WISP, ZED } from '../scene/motes'
import { SIZE, TURN } from '../scene/skin'
import { BEAM, BURNING, LIGHTLINE, WINDY } from '../scene/strands'
import type { Foe } from './foes'
import { blaze, thunderbolt } from './spells'
import { BLAZING } from './wondersBand'
import { COCONUT, FROG, MOON } from './wondersForge'
import { hue } from './wondersKit'
import type { Props, Site } from './wondersProps'
import { dim, type On, type Road, Shows, splash } from './wondersRoad'
import { clamp, cos, ease, hypot, max, min, random, sin, some, springy, type World, type Xyz } from './world'

const { PI, atan2, abs } = Math, TAU = PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Bands of the bridge of light, quiet enough to lie beside the banners of either side. */
const RAINBOW = [0xd0604c, 0xdc9040, 0xd8c460, 0x6ca888, 0x5488c8, 0x8a68c0] as const
/** Who flies over the road: how large, how low, and what he breathes. */
const FLIERS = { dragon: { size: 1.55, low: 4.3, tone: 0xe8b04a, breath: 0xff8a34, much: .6 }, azure: { size: 1.6, low: 4.6, tone: 0x7cb8b0, breath: 0x9ccfe8, much: .65 }, phoenix: { size: 1.35, low: 3.8, tone: 0, breath: 0xff8a3c, much: 0 } } as const
export type Flier = keyof typeof FLIERS

export class Charms {
  readonly shows = new Shows()
  /** So long the light of the moon lies on everybody. */
  moonlit = 0; private readonly frogs = new Map<number, { until: number; from: number; seed: number }>(); private readonly dragons: Actor[] = []
  constructor(private readonly w: World, private readonly works: WonderWorks, private readonly props: Props, private readonly road: Road) {}
  clear() { this.shows.clear(); this.frogs.clear(); this.moonlit = 0 }
  hides(id: number) { return this.frogs.has(id) }
  private mote(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: Paint, power: number, late = 0) { this.w.fx.motes.add(shape, x, y, z, vx, vy, vz, life, from, to, gravity, drag, ink(tone).p, shape === DROP || shape === DUST ? power * dim(this.w) : power, 0, late) }
  /** Everybody within reach, the nearest first; `r` 0 is everybody there is. */
  private around(x: number, z: number, r: number, most = 30): { f: Foe; d: number }[] { const out: { f: Foe; d: number }[] = []; for (const f of this.w.foes.all.values()) { if (f.kill || !f.seen) continue; const d = hypot(f.x - x, f.z - z); if (!r || d <= r + .3) out.push({ f, d }) } return out.sort((a, b) => a.d - b.d).slice(0, most) }
  private get tone() { return ink(hue(this.works.def)).p }

  /** Whoever is slowed by one of these does not freeze: no frost for them. */
  private numb(x: number, z: number, r: number, seconds: number) { const { foes, now } = this.w; for (const f of foes.all.values()) if (!r || hypot(f.x - x, f.z - z) <= r + .4) f.hexed = max(f.hexed, now + seconds) }
  daze(ev: On<'daze'>) {
    const { w, props, road } = this, { fx } = w, { x, z, r, what } = ev, { sites } = props, spot = sites[ev.spot]?.spot ?? { x, z }, seen = this.around(x, z, r), tone = this.tone; if (this.works.def.id !== 'forbidden-books') this.numb(x, z, r, 11)
    switch (what) {
      case 'bell':
        // Every bell on the map answers, ring upon ring, and helmets ring along.
        sites.forEach(({ spot: s }, i) => { const own = s === spot ? 1 : .55; for (let k = 0; k < 4; k++) { road.wide(s.x, s.z, 15, tone, 1.4, (.95 - k * .18) * own, k * .26 + i * .07); if (own === 1) fx.after(k * .26, () => { fx.shell(s.x, 1.8, s.z, 3.4, tone, .5, .8, 'wave', .2); fx.flash(s.x, 2, s.z, 4, tone, .16, .3) }) } for (let k = 0; k < fx.some(12); k++) { const a = random() * TAU; this.mote(NOTE, s.x, 2, s.z, cos(a) * 4, 1 + random() * 2, sin(a) * 4, 1.4, .26, .16, 0, 1.2, 0xffe9b0, 1.1, random() * .7) } })
        for (const { f, d } of seen) fx.after(min(1, d * .045), () => { f.actor.jolt(some(1), some(1), .5); fx.add(HOOP, f.x, f.y + f.tall, f.z, 0, 0, 0, .5, .2, .9, 0, 0, tone, .9); fx.star(f.x, f.y + f.tall + .1, f.z, .4, 0xffe9b0, .3) }); w.shake(.16); break
      case 'moon':
        for (const { spot: s } of sites) { fx.pillar(s.x, s.z, .7, 12, tone, 2, .26); fx.rune(s.x, s.z, 2, tone, 2, { sides: 8, spin: .5 }) } for (let k = 0; k < 2; k++) road.wide(x, z, r || 11, tone, 1.3, .7, k * .35); this.moonlit = w.now + 16
        // A moon rises over the road and looks at everybody.
        this.shows.run(2.6, k => { const up = ease(min(1, k * 3)), y = 4 + up * 3, dim = min(1, (1 - k) * 4) * up; w.piece(MOON, x, y, z, { yaw: PI / 2 - .35 + k * .5, size: 1.25 * up * min(1, (1 - k) * 5), pitch: .7, flash: .1 }); fx.motes.add(GLOW, x, y, z - 1.2, 0, 0, 0, .05, 3.2, 3.2, 0, 0, ink(0x8c9ccc).p, .34 * dim); fx.marks.put(POOL, x, z, 4.6, ink(0xa8b8e8).l, .55 * dim) })
        seen.forEach(({ f }, i) => fx.after(.3 + i * .03, () => { fx.streak(tone, .16, .3, (k, o) => { o.x = mix(x, f.x, k); o.y = mix(7, f.y + f.tall, k); o.z = mix(z, f.z, k) }, { kind: LIGHTLINE, tail: .3 }); fx.star(f.x, f.y + f.tall + .3, f.z, .5, 0xe4e8ff, .5); fx.ring(f.x, f.z, .2, .9, tone, .5, .7) })); break
      case 'turtle': for (let k = 0; k < 3; k++) road.wide(spot.x, spot.z, r || 22, tone, 1.7, .9 - k * .2, k * .32); for (let k = 0; k < 3; k++) fx.after(k * .3, () => { w.land.splash(spot.x, spot.z, w.now, 1.4) }); fx.shell(spot.x, .4, spot.z, 9, tone, 1.1, .6, 'hush', .4); fx.rise(spot.x, spot.z, 2.4, tone, 30, 0, 1.6); seen.forEach(({ f, d }) => fx.after(min(1.2, d * .06), () => { fx.spray(BUBBLE, f.x, f.y + .3, f.z, 0xc4dcd0, 4, 1, { size: .1, end: .2, life: 1, gravity: -.6 }); fx.ring(f.x, f.z, .8, .3, tone, .5, .6) })); break
      case 'fox': for (let k = 0; k < 3; k++) road.wide(spot.x, spot.z, r || 20, 0xe4b8c4, 1.4, .9 - k * .2, k * .26); fx.petals(spot.x, 1.6, spot.z, 0xecc4cc, 22); seen.forEach(({ f, d }) => fx.after(min(1.1, d * .05), () => { fx.petals(f.x, f.y + f.tall, f.z, 0xecc4cc, 5); this.mote(HEART, f.x, f.y + f.tall + .3, f.z, 0, .7, 0, 1.1, .3, .22, 0, .6, 0xdc9aa8, 1.1); fx.streak(0x9cc4e8, .08, .6, (k, o) => { const a = k * 9; o.x = f.x + cos(a) * (.7 - k * .3); o.z = f.z + sin(a) * (.7 - k * .3); o.y = f.y + k * f.tall }, { kind: LIGHTLINE, tail: .3 }) })); break
      case 'frog': {
        fx.ring(x, z, .5, r, 0xa8a860, .7, .9); fx.rune(x, z, r * .8, 0xa8a860, 1, { sides: 6, spin: 1.4 })
        for (const { f, d } of seen) { if (f.e.def.boss || f.e.def.flying) continue; const late = d * .05; fx.after(late, () => { this.poof(f, 0xa4a468); this.frogs.set(f.e.id, { until: w.now + 3.5 - late, from: w.now, seed: random() }) }) } break
      }
      case 'sleep': {
        const cold = this.works.def.id === 'forbidden-books', tint = cold ? 0xc4dcf0 : 0xc0a8c8; if (r) { fx.ring(x, z, .5, r, tint, .8, .8); this.bank(x, z, r, tint, 26) } else road.wide(spot.x, spot.z, 24, tint, 1.7, .9)
        seen.forEach(({ f, d }) => fx.after(min(1.2, d * .05), () => { fx.spray(DUST, f.x, f.y + f.tall + .5, f.z, tint, 4, .5, { size: .3, end: .9, life: 1.4, gravity: .5, power: .5 }); if (cold) { fx.shatter(f.x, f.y + f.tall * .5, f.z, .6); fx.marks.keep(fx.now, 3, FROST, f.x, f.z, .8, [.8, .9, 1], .8) } else for (let k = 0; k < 3; k++) this.mote(ZED, f.x + .2, f.y + f.tall + .2, f.z, .3, .7, 0, 1.3, .16, .34, 0, .4, 0xf0e4f4, 1, k * .55) })); break
      }
      case 'mist': { const tint = 0xd4d8e0; if (r) this.bank(x, z, r, tint, 40); else for (const { f } of seen) this.bank(f.x, f.z, 1.2, tint, 3); road.wide(x, z, r || 14, tint, 1.3, .7); break }
    }
  }
  /** Fog that rolls over a place and hangs there. */
  private bank(x: number, z: number, r: number, tone: Paint, n: number) { for (let k = this.w.fx.some(n); k > 0; k--) { const a = random() * TAU, d = Math.sqrt(random()) * r; this.mote(DUST, x + cos(a) * d * .3, .5 + random() * .7, z + sin(a) * d * .3, cos(a) * d * .9, .1, sin(a) * d * .9, 2.6 + random(), .5, 1.9, 0, 1.1, tone, .4, random() * .3) } }
  private poof(f: Foe, tone: Paint) { const { fx } = this.w, y = f.y + f.tall * .45; fx.spray(DUST, f.x, y, f.z, tone, 10, 1.8, { size: .3, end: .95, life: .8, power: .7 }); fx.spray(STAR, f.x, y, f.z, 0xffe9b0, 6, 2.4, { size: .22, end: .03, life: .5, power: 1.4 }); fx.spray(BUBBLE, f.x, y, f.z, tone, 4, 1.4, { size: .1, end: .2, life: 1, gravity: -.5 }) }
  private hopping() {
    const { w, props } = this
    for (const [id, g] of this.frogs) {
      const f = w.foes.get(id); if (!f || f.e.dead) { this.frogs.delete(id); continue } if (w.now > g.until) { this.frogs.delete(id); this.poof(f, 0xc8bc94); continue }
      // Every now and then one of them jumps on the spot, turns, and does not understand what has happened to it.
      const t = w.now * (1.3 + g.seed * .5) + g.seed * 9, u = t % 1, hop = u < .42 ? sin(u / .42 * PI) : 0, size = clamp(f.tall * .72, .95, 2) * springy(min(1, (w.now - g.from) * 5)), yaw = Math.floor(t) * 2.4 + ease(min(1, u / .42)) * 2.4; props.bodies.put(FROG, f.x, f.y + hop * .55 * size * .6, f.z, turn(yaw, u < .42 ? cos(u / .42 * PI) * .5 : 0), size, { high: u > .42 && u < .55 ? .84 : 1 + hop * .1, seed: g.seed }); w.fx.marks.shade(f.x, f.z, .42 * size, .4); if (u < .05 && w.often(20)) this.mote(DUST, f.x, .1, f.z, some(.5), .3, some(.5), .6, .1, .36, 0, 1, 0xb8a588, .4)
    }
  }

  bolt(ev: On<'bolt'>) {
    const { w, props, road, works } = this, { fx } = w, { x, z, to, what } = ev, n = to.length || 1, mx = to.reduce((s, p) => s + p.x, 0) / n, mz = to.reduce((s, p) => s + p.z, 0) / n
    switch (what) {
      case 'bite': {
        const p = to[0], site = props.sites.reduce((a, b) => hypot(b.spot.x - p.x, b.spot.z - p.z) < hypot(a.spot.x - p.x, a.spot.z - p.z) ? b : a); site.aim = { x: p.x, z: p.z }; site.since = 0; fx.after(.19, () => { road.strike(p.x, p.z, 1.1, 0, false, { down: 'water' }); fx.quake(p.x, p.z, 1.3, .8); fx.slash(p.x, .7, p.z, 1.1, 0, 2.6, 0xf4ecd8, { seconds: .2, inner: .4 }); fx.slash(p.x, .5, p.z, 1.1, PI, 2.6, 0xf4ecd8, { seconds: .2, inner: .4 }); splash(w, p.x, .2, p.z, 18, 4.4, { size: .11, end: .05, life: .9, gravity: 11, up: 1 }); w.shake(.16) }); break
      }
      case 'ray': {
        const from = this.source(x, z), tone = this.tone; fx.gather('arcane', from.x, from.y, from.z, .8, .1); fx.flash(from.x, from.y, from.z, 7, tone, .3); w.shake(.18)
        to.forEach((p, i) => { const late = i * .012; for (let k = 0; k < 2; k++) fx.after(late + k * .08, () => fx.bolt([from, { x: mix(from.x, p.x, .5) + some(.6), y: mix(from.y, p.y, .5) + .7, z: mix(from.z, p.z, .5) + some(.6) }, p], tone, .2, .2, { jag: .5, forks: 1 })); fx.after(late, () => fx.beam(from.x, from.y, from.z, p.x, p.y, p.z, tone, .3, .32, BEAM)); fx.after(late + .15, () => { fx.hit('arcane', p.x, p.y, p.z, 1.1, false); fx.ring(p.x, p.z, .2, 1.4, tone, .35, .9); fx.scar(p.x, p.z, .6, 5, .6); road.strike(p.x, p.z, .9, .9, false, { dx: p.x - from.x, dz: p.z - from.z }) }) }); break
      }
      case 'volley': {
        // Every post shoots, one after the other, and the sky is full of strokes.
        const posts = props.sites.filter(s => s.spot.pad >= 0).map(s => w.towers.get(s.spot.pad)).filter(s => !!s); to.forEach((p, i) => { const s = posts[i % max(1, posts.length)], from: [number, number, number] = s ? [s.x + some(.3), s.tall + .5, s.z + some(.3)] : [x, 2.4, z], late = (i % 9) * .012; for (let k = 0; k < 2; k++) fx.after(late + k * .05, () => w.debris.lob(ARMS.bolt, from, [p.x + some(.3) * k, p.y, p.z + some(.3) * k], .2, .7, { size: 1.3, along: true })); fx.after(late, () => { const l = hypot(p.x - from[0], p.z - from[2]) || 1; fx.muzzle(...from, (p.x - from[0]) / l, .3, (p.z - from[2]) / l, .6, 0xf4e2b4); fx.streak(0xf0dcae, .1, .2, (k, o) => { o.x = mix(from[0], p.x, k); o.z = mix(from[2], p.z, k); o.y = mix(from[1], p.y, k) + 2.8 * k * (1 - k) }, { kind: LIGHTLINE, tail: .14 }) }); fx.after(late + .19, () => { fx.strike(p.x, p.y, p.z, p.x - from[0], p.z - from[2], 7, 0xf0dcae, 1); road.strike(p.x, p.z, .8, 1.1, false, { dx: p.x - from[0], dz: p.z - from[2] }) }) }); w.shake(.1); break
      }
      case 'dragon': case 'azure': {
        this.pass(what, x, z, mx, mz); to.forEach((p, i) => fx.after(.38 + i * .035, () => { if (what === 'dragon') { fx.blast(p.x, .2, p.z, 1.5, { smoke: .7, debris: .7 }); blaze(w, p.x, p.z, 1, 8) } else { thunderbolt(w, p.x, p.y, p.z, .75, 0xa8d4e4); splash(w, p.x, p.y, p.z, 8, 3, { size: .1, end: .04, life: .7, gravity: 9 }) } road.strike(p.x, p.z, 1.2, 1.5, true) })); fx.after(.4, () => w.shake(.3))
        // Fire lies on the road where his breath has gone.
        if (what === 'dragon') { const pts = works.stretch(works.place(works.spots[0]), -4, 4).filter(p => hypot(p.x - mx, p.z - mz) < 7), t = ink(0xff7a2a).l; if (pts.length > 1) this.shows.run(2.2, k => road.lay(BLAZING, pts, 1.3, t, min(1, k * 6) * min(1, (1 - k) * 2)), { late: .36 }) } break
      }
    }
  }
  /** From where a stone or a book sends out its light. */
  private source(x: number, z: number): Xyz { for (const site of this.props.sites) for (const p of site.props) if (p.def.m === 'obelisk') return { x: p.x, y: 3.1 * p.size, z: p.z }; const s = this.works.spots.reduce((a, b) => hypot(b.x - x, b.z - z) < hypot(a.x - x, a.z - z) ? b : a); return { x: s.x, y: 1.7, z: s.z } }

  /** Somebody great flies over the road, from where he lives to the crowd and away over the hills. */
  pass(who: Flier, ax: number, az: number, bx: number, bz: number, { long = 2, at = .24, late = 0, size, low }: { long?: number; at?: number; late?: number; size?: number; low?: number } = {}) {
    const { w } = this, { fx } = w, look = FLIERS[who], s = size ?? look.size, floor = low ?? look.low; let dx = bx - ax, dz = bz - az; const far = hypot(dx, dz); if (far < .5) { dx = 1; dz = -.3 } const l = hypot(dx, dz); dx /= l; dz /= l; const back = max(far, 9), yaw = atan2(dz, dx)
    const way = (k: number): Xyz => { const u = k < at ? -back * (1 - k / at) ** 1.4 : (k - at) / (1 - at) * 24, side = sin(k * 5) * 1.1; return { x: bx + dx * u - dz * side, y: floor + (k < at ? (1 - ease(k / at)) * 3.2 : ((k - at) / (1 - at)) ** 2 * 8), z: bz + dz * u + dx * side } }
    const actor = who === 'phoenix' ? null : this.dragons.pop() ?? new Actor(w.crowd.form(w.roster.troop('dragon')), s, .5), mouth = [0, 0, 0]
    this.shows.run(long, k => {
      const p = way(k), q = way(k + .02), run = hypot(q.x - p.x, q.z - p.z) || 1e-3, pitch = atan2(q.y - p.y, run) * .7, bank = -sin(k * 5 + 1) * .3, dim = min(1, k * 9) * min(1, (1 - k) * 5), own = times(turn(yaw + cos(k * 5) * .1, pitch), turn(0, 0, bank)); fx.marks.shade(p.x, p.z, 1.9 * s * .8, .34 * dim)
      if (actor) { const { n } = actor; n[SIZE] = s * dim; actor.tick(w.now, w.dt, 'run', 9, k > at - .12 && k < at + .3 ? 'shout' : null, clamp((k - at + .12) / .42)); if (look.much) actor.tint(ink(look.tone).p, look.much); actor.marks(0, .06, 0); actor.place(p.x, p.y, p.z); for (let i = 0; i < 4; i++) n[TURN + i] = own[i]; w.crowd.put(actor.form, n, true); if (actor.form.points.mouth) w.crowd.spot(actor.form, n, ...actor.form.points.mouth, mouth); else { mouth[0] = p.x + dx * 1.6 * s; mouth[1] = p.y + .4; mouth[2] = p.z + dz * 1.6 * s } } else this.phoenix(p, own, s * dim, k * long * 9, true)
      if (who !== 'phoenix' && k > at - .08 && k < at + .22) {
        // He breathes: a jet that runs ahead of him over the ground.
        const gx = mouth[0] + dx * 3.4, gz = mouth[2] + dz * 3.4, fire = who === 'dragon'; fx.strands.line([mouth[0], mouth[1], mouth[2], mix(mouth[0], gx, .5), mouth[1] * .55, mix(mouth[2], gz, .5), gx, .15, gz], 3, .2, 1.5, ink(look.breath).l, 1.3, fire ? BURNING : LIGHTLINE, .4); for (let q = 0; q < 4; q++) if (w.often(60)) { const v = 7 + random() * 3; this.mote(fire ? FIRE : random() < .5 ? DROP : DUST, mouth[0], mouth[1], mouth[2], dx * v + some(1.6), -mouth[1] * 1.7 + some(1), dz * v + some(1.6), .55, .2, fire ? 1 : .6, 0, .8, fire ? look.breath : 0xe0f0f4, fire ? 1.2 : .7) } fx.marks.put(POOL, gx, gz, 2.6, ink(look.breath).l, 1)
      }
      if (w.often(26)) this.mote(who === 'azure' ? WISP : EMBER, p.x + some(1.4), p.y + some(.4), p.z + some(1.4), 0, -.4, 0, 1.2, who === 'azure' ? .22 : .08, .03, 0, .4, who === 'azure' ? 0x9cd0d0 : 0xffc060, 1.3)
    }, { late, end: () => { if (actor) this.dragons.push(actor) } })
  }
  /** The bird of fire, with wings that beat. */
  phoenix(at: Xyz, own: Quat, size: number, beat: number, fast = false) {
    const { w, props } = this, kit = props.stock.kit('phoenix'); props.bodies.put(kit.base, at.x, at.y, at.z, own, size * kit.scale, { clip: 'run', when: beat / (PI * 2) % 1, burn: .4, flash: .1 })
    for (let i = 0; i < (fast ? 3 : 1); i++) if (w.often(fast ? 50 : 22)) this.mote(FIRE, at.x + some(1) * size, at.y + some(.2), at.z + some(1) * size, some(.3), .3, some(.3), .6, .3 * size, .08, -.5, .8, 0xff8a3c, 1.15); if (w.often(fast ? 12 : 3)) this.mote(PLUME, at.x + some(.8), at.y, at.z + some(.8), some(.4), -.5, some(.4), 1.8, .22, .16, .1, .8, 0xf0a048, 1.2)
  }

  /** The whole rookery takes to the air and wheels over the road until the last of them has had his turn. */
  flock(at: Site, seconds: number) {
    const { w, props } = this, bird = w.roster.foe('crow'), tree = props.spot(at, 'deadtree') ?? at.spot, { x: tx, z: tz } = at.spot.stand, own = Array.from({ length: 15 }, (_, i) => ({ turn: i * 2.4, wide: 1.8 + random() * 3.4, high: 2.6 + random() * 2.2, late: i * .05, rate: 1.7 + random() * .9, beat: random() }))
    w.fx.feathers(tree.x, 2, tree.z, 0x2c2a34, 12, 3)
    this.shows.run(seconds + 1.4, (_k, t) => { for (const o of own) {
      const u = t - o.late, up = ease(clamp(u / 1.1)), gone = max(0, u - seconds), a = o.turn + u * o.rate, r = o.wide * (.35 + .65 * up) + gone * 7, x = mix(tree.x, tx, up * .8) + cos(a) * r * up, z = mix(tree.z, tz, up * .8) + sin(a) * r * up; if (u <= 0) continue
      w.piece(bird, x, mix(1.9, o.high, up) + sin(u * 2.1 + o.turn) * .25 + gone * 3, z, { yaw: a + PI / 2, pitch: up < 1 ? .5 * (1 - up) : gone ? .4 : 0, roll: -.35 * up, size: 1.7 * min(1, u * 6) * clamp(1.4 - gone), clip: 'run', when: w.now * 1.4 + o.beat, seed: o.beat, side: 0 }); if (w.often(.5)) this.mote(PLUME, x, o.high, z, some(.4), -.4, some(.4), 2, .15, .12, .3, .9, 0x2c2a34, 1)
    } })
  }
  drop(ev: On<'drop'>) {
    const { w, props, road } = this, { fx } = w, { to, what } = ev, land = (blow: number, blast: boolean) => fx.after(.4, () => road.strike(to.x, to.z, 1, blow, blast, blast ? {} : { dx: to.x - ev.x, dz: to.z - ev.z })), site = props.sites.reduce((a, b) => hypot(b.spot.x - ev.x, b.spot.z - ev.z) < hypot(a.spot.x - ev.x, a.spot.z - ev.z) ? b : a)
    switch (what) {
      case 'coconut': {
        const tree = props.spot(site, 'monkey') ?? props.spot(site, 'palm'), h = 1.4 + random() * 1.4; w.debris.lob(COCONUT, [(tree?.x ?? ev.x) + some(.4), h, (tree?.z ?? ev.z) + some(.4)], [to.x, to.y, to.z], .42, 1.9, { size: 1.5, spin: 9, seed: .6, land: (x, y, z) => { fx.spray(CHIP, x, y, z, 0x6a4a30, 8, 3.4, { size: .1, end: .08, life: .9, gravity: 10, up: .7 }); splash(w, x, y, z, 9, 3, { size: .09, end: .04, life: .7, gravity: 9, up: .6 }); fx.star(x, y + .2, z, .6, 0xffe9b0, .2); w.shake(.03) } }); land(.8, false); break
      }
      case 'shell': {
        const s = w.towers.get(site.spot.pad), from: [number, number, number] = [s?.x ?? ev.x, s ? s.tall + .3 : 1.4, s?.z ?? ev.z], l = hypot(to.x - from[0], to.z - from[2]) || 1, dx = (to.x - from[0]) / l, dz = (to.z - from[2]) / l; fx.muzzle(...from, dx, .5, dz, 1.3, 0xffb060); fx.spray(SMOKE, ...from, 0xd8d0c4, 6, 1.6, { size: .3, end: 1.1, life: 1.2, power: .6 }); w.debris.lob(ARMS.cannon, from, [to.x, to.y, to.z], .42, 2.5, { size: 1.3, trail: 'smoke', land: (x, y, z) => { fx.blast(x, y > 1.4 ? y : .15, z, 1.15, { smoke: .8, scar: y < 1.4 }); w.shake(.05) } }); land(1.5, true); break
      }
      case 'ember': w.debris.lob(ARMS.meteor, [to.x + 1.6, 11.5, to.z - 2.4], [to.x, .25, to.z], .42, 0, { size: .95, trail: 'fire', land: (x, y, z) => { fx.blast(x, y, z, 1, { smoke: .5, debris: .5 }); fx.hit('storm', x, .5, z, .6) } }); fx.streak(0xffa850, .5, .42, (k, o) => { o.x = to.x + 1.6 * (1 - k); o.y = 11.5 - 11.2 * k; o.z = to.z - 2.4 * (1 - k) }, { kind: 3, tail: .3 }); land(1.3, true); break
      case 'crow': {
        // Out of the tree, down upon somebody's head, and up again with whatever shone on it.
        const bird = w.roster.foe('crow'), tree = props.spot(site, 'crow') ?? props.spot(site, 'deadtree'), from: Xyz = { x: (tree?.x ?? ev.x) + some(1.2), y: 2.6 + random() * 1.6, z: (tree?.z ?? ev.z) + some(1.2) }, away = random() * TAU, seed = random()
        this.shows.run(1.3, (_k, t) => { const u = min(1, t / .42), v = max(0, t - .42) / .88, x = mix(from.x, to.x, ease(u)) + cos(away) * v * 5, z = mix(from.z, to.z, ease(u)) + sin(away) * v * 5, y = mix(from.y, to.y + .3, u * u) + sin(u * PI) * 1.3 + v * 4.4, yaw = v > 0 ? away : atan2(to.z - from.z, to.x - from.x); w.piece(bird, x, y, z, { yaw, pitch: v > 0 ? .5 : -.75 * u, size: 2 * min(1, (1 - v) * 4) * min(1, u * 8), clip: 'run', when: w.now * 1.3 + seed, seed, side: 0 }); fx.marks.shade(x, z, .4, .2); if (w.often(9)) this.mote(PLUME, x, y, z, some(.5), -.3, some(.5), 1.4, .15, .12, .4, .9, 0x2c2a34, 1) })
        fx.after(.41, () => { fx.feathers(to.x, to.y, to.z, 0x2c2a34, 5); fx.slash(to.x, to.y, to.z, .6, random() * TAU, 1.8, 0xe4e0d8, { seconds: .16 }); fx.strike(to.x, to.y, to.z, 0, 0, 4, 0xe8dcc0, .7) }); land(.5, false); break
      }
    }
  }
  gust(ev: On<'gust'>) {
    const { w } = this, { fx } = w, { x, z, r } = ev; this.numb(x, z, r, 3.4); this.road.wide(x, z, r, 0xd8e0dc, 1, .7); fx.skirt(x, z, 1.8, 14, 0xd8d4c4); w.land.stir(x, z, r, 1, w.now, 1.2, r)
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, h = .7 + random() * 2.6; fx.streak(0xe8f0ee, .34, 1.1, (u, o) => { const d = .8 + u * r * .95, b = a + u * 1.5; o.x = x + cos(b) * d; o.z = z + sin(b) * d; o.y = h + sin(u * PI) * .5 }, { kind: WINDY, tail: .4, head: false, late: k * .03, power: .9 }) }
    for (let k = 0; k < fx.some(16); k++) { const a = random() * TAU; this.mote(LEAFLET, x + cos(a), .5 + random(), z + sin(a), cos(a + .6) * 7, 1.4, sin(a + .6) * 7, 1.6, .15, .11, .6, 1, 0xa8a468, 1) }
    for (const { f, d } of this.around(x, z, r)) fx.after(d * .05, () => { const l = d || 1; f.actor.jolt((f.x - x) / l, (f.z - z) / l, .8); if (f.y > 1) fx.hit('wind', f.x, f.y + f.tall * .5, f.z, 1.1, false) })
  }

  // ---- what helps the player ----------------------------------------------------------------------------------------
  gold({ x, z, amount }: On<'gold' | 'lives'>) { const { w } = this, { fx } = w; fx.coins(x, 1, z, min(26, 8 + amount / 12)); w.words.say('+' + Math.round(amount), 'ht-gold ht-big', x, 2.7, z, 1.8, { pop: .8 }); fx.ring(x, z, .3, 1.7, 0xffd070, .5, .8); fx.rise(x, z, 1, 0xffd070, 14); fx.flash(x, 1.2, z, 5, 0xffd070, .3, .6) }
  lives({ x, z, amount }: On<'gold' | 'lives'>) {
    const { w } = this, { fx } = w, good = amount > 0; w.words.say((good ? '+' : '−') + abs(amount) + ' ♥', good ? 'ht-trick ht-chance' : 'ht-trick', x, 2.8, z, 1.9, { pop: .6 }); if (!good) { fx.hit('shadow', x, .8, z, 1.3); return }
    fx.heal(x, .4, z, 1.4, 12); fx.rise(x, z, 1, 0xf0c0a8, 16); const { keep } = w.place; for (let k = 0; k < min(5, amount + 1); k++) fx.streak(0xe8a898, .13, 1.1, (u, o) => { o.x = mix(x, keep.x, ease(u)); o.z = mix(z, keep.z, ease(u)) + sin(u * PI) * some(.02); o.y = 1 + sin(u * PI) * (3 + k * .5) + u * 1.4 }, { kind: LIGHTLINE, tail: .22, late: k * .1 }); fx.after(1.1, () => { fx.ring(keep.x, keep.z, .6, 3.2, 0xf0b8a0, .6, .8); fx.rise(keep.x, keep.z, 1.6, 0xf0c0a8, 16) })
  }
  ally({ x, z, tower }: On<'ally'>) { const { fx } = this.w, tone = this.tone; if (tower) { fx.rune(x, z, 1.9, tone, .9, { sides: 6, spin: 1 }); fx.coil(x, z, 1, 3, tone, 0xffe9b0, .8, 1.6, .16); fx.pillar(x, z, 1, 5, tone, .8, .3); fx.skirt(x, z, 1.4, 12) } else { fx.ring(x, z, .4, 2.8, tone, .6, .9); fx.rune(x, z, 2.2, tone, .9, { sides: 5, spin: .8 }); fx.rise(x, z, 1.8, tone, 26); fx.flash(x, 1, z, 6, tone, .35) } }
  bless({ x, z, dur }: On<'bless'>) {
    const { w } = this, { fx } = w, tone = this.tone; this.road.wide(x, z, 7, tone, 1.1, .8); fx.coil(x, z, 1.2, 4, tone, 0xffe9b0, 1, 2, .2); fx.rise(x, z, 2, tone, 26, 0, 1.6); if (!dur) for (const s of w.allies.all.values()) { fx.heal(s.x, s.y + .3, s.z, .8, 5); fx.ring(s.x, s.z, .2, .9, 0xbcd4a4, .5, .7) }
    // From tower to tower the light runs on.
    let k = 0; for (const s of w.towers.all.values()) { const late = .1 + k++ * .035; fx.streak(tone, .2, .4, (u, o) => { o.x = mix(x, s.x, u); o.z = mix(z, s.z, u); o.y = 1.2 + sin(u * PI) * 2.6 + u * s.tall * .6 }, { kind: LIGHTLINE, tail: .24, late }); fx.after(late + .38, () => { fx.ring(s.x, s.z, .3, 1.9, tone, .5, .9); fx.rise(s.x, s.z, .9, tone, 12, .3, 1.4); fx.flash(s.x, s.tall, s.z, 4, tone, .3, .5) }) }
  }
  back(ev: On<'back' | 'lure'>) {
    // A bridge of light goes up from under their feet, and they are carried off over it.
    const { w } = this, { fx } = w, { x, z, to } = ev, path = w.engine.paths.reduce((a, b) => hypot(b.pts[0].x - x, b.pts[0].z - z) < hypot(a.pts[0].x - x, a.pts[0].z - z) ? b : a), home = path.pts[min(path.pts.length - 1, 12)], far = hypot(home.x - x, home.z - z) || 1, nx = -(home.z - z) / far, nz = (home.x - x) / far, high = min(9, 2.5 + far * .3)
    this.shows.run(1.9, k => { const shown = ease(min(1, k * 3.4)), dim = min(1, (1 - k) * 3), steps = 22; RAINBOW.forEach((c, i) => { const side = (i - 2.5) * .34, line = new Float32Array(steps * 3); for (let q = 0; q < steps; q++) { const u = q / (steps - 1) * shown; line[q * 3] = mix(x, home.x, u) + nx * side; line[q * 3 + 1] = .1 + 4 * (high + (2.5 - i) * .16) * u * (1 - u); line[q * 3 + 2] = mix(z, home.z, u) + nz * side } fx.strands.line(line, steps, .36, .36, ink(c).l, .27 * dim, BEAM, i * .17) }) }); fx.ring(x, z, 2.6, .4, 0xf0e8d8, .6, .8); fx.ring(home.x, home.z, .4, 2.6, 0xf0e8d8, .9, .7, 1.1)
    to.slice(0, 18).forEach((p, i) => { fx.spray(STAR, p.x, p.y + .4, p.z, 0xfff4dc, 5, 2, { size: .24, end: .03, life: .5, power: 1.4 }); fx.streak(RAINBOW[i % 6], .26, .95, (u, o) => { const e = ease(u), side = ((i % 5) - 2) * .4; o.x = mix(p.x, home.x, e) + nx * side; o.z = mix(p.z, home.z, e) + nz * side; o.y = p.y + .5 + 4 * high * e * (1 - e) }, { kind: LIGHTLINE, tail: .2, late: i * .03, land: () => fx.hit('holy', home.x, .5, home.z, .5) }) })
  }
  lure(ev: On<'back' | 'lure'>) { const { fx } = this.w, tone = 0x9cc4f0; fx.ring(ev.x, ev.z, 4.8, .5, tone, 1, .8); ev.to.slice(0, 24).forEach((p, i) => fx.after(i * .02, () => { fx.soul(p.x, p.y + .4, p.z, tone, .3); fx.coil(p.x, p.z, .55, 1.6, tone, 0xc4b4ec, .8, 1.6, .08, max(0, p.y - 1)) })) }
  bare(ev: On<'bare'>) {
    const { w, works, road } = this, { fx } = w, tone = this.tone, { x, z } = ev, wild = works.def.play.kind === 'channel'; for (const [k, r] of [26, 18].entries()) road.wide(x, z, r, tone, 1.5, .95 - k * .25, k * .2); fx.shell(x, .6, z, 5, tone, .7, .7, wild ? 'blast' : 'wave', .4); w.shake(.25); if (wild) { fx.blast(x, 1, z, 2.2, { tone: 0xb04a34, big: true, debris: .3, scar: false }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; fx.bolt([{ x, y: 1.4, z }, { x: x + cos(a) * 2.2, y: 1.8 + random(), z: z + sin(a) * 2.2 }, { x: x + cos(a) * 4.6, y: .2, z: z + sin(a) * 4.6 }], tone, .18, .3, { jag: .6, forks: 1 }) } }
    // Shields burst like glass; what they knew by heart is gone from their heads.
    for (const { f, d } of this.around(x, z, 0, 40)) fx.after(d * .035, () => { const y = f.y + f.tall * .55; fx.spray(SHARD, f.x, y, f.z, tone, 7, 3.4, { size: .15, end: .1, life: .8, gravity: 8, up: .6 }); fx.glow(f.x, y, f.z, .8 * f.tall / 1.5, tone, .25, .8); this.mote(RUNE, f.x, f.y + f.tall + .2, f.z, 0, 1.2, 0, .8, .24, .5, 0, .4, tone, 1); f.actor.jolt(some(1), some(1), .3) })
  }
  /** Somebody who has been paid for it sends a foul present over to where the enemy comes from. */
  sabotage(x: number, z: number) {
    const { w } = this, { fx } = w; fx.coins(x, .9, z, 7); w.engine.paths.slice(0, 3).forEach((path, i) => fx.after(.25 + i * .18, () => {
      const p = path.pts[min(path.pts.length - 1, 8)], far = hypot(p.x - x, p.z - z), long = 1 + far * .035; fx.spray(DUST, x, 1, z, 0xb8a868, 6, 1.6, { size: .16, end: .6, life: .7, power: .6 })
      w.debris.lob(ARMS.flask, [x, 1.2, z], [p.x, .3, p.z], long, 3 + far * .16, { size: 1.9, spin: 8, trail: 'smoke', land: (a, _b, c) => { fx.shatter(a, .4, c, .5); fx.ring(a, c, .3, 2.6, 0xb8a868, .6, .7); this.bank(a, c, 2.6, 0xa89c5c, 22); for (let k = 0; k < fx.some(8); k++) this.mote(BUBBLE, a + some(1.6), .3, c + some(1.6), 0, .9, 0, 1.6, .1, .2, -.1, .3, 0xc4b46c, .9) } })
    }))
  }
  /** Towers that carry a blessing keep a shimmer until it has run out. */
  private blessed() {
    const { w, works } = this, left = works.blessed; if (left <= 0) return; const { fx, now } = w, tone = this.tone, c = ink(tone).l, a = left < 3 ? .5 + .5 * sin(now * 9) : 1
    for (const s of w.towers.all.values()) { if (!w.near(s.x, 1, s.z, 1.5)) continue; fx.marks.put(RING, s.x, s.z, 1.32, c, .38 * a, { own: 9, own2: .4, y: .07 }); if (w.often(3.4 * a)) { const b = random() * TAU; this.mote(EMBER, s.x + cos(b) * .9, .5 + random() * .6, s.z + sin(b) * .9, 0, 1.2, 0, 1.3, .08, .025, -.1, .4, tone, 1.5) } if (w.often(1)) this.mote(STAR, s.x + some(.5), s.tall * (.4 + random() * .6), s.z + some(.5), 0, .2, 0, .5, .26, .03, 0, .4, tone, 1.3) }
  }
  frame() { this.hopping(); this.blessed(); this.shows.frame(this.w.dt) }
  /** For places that answer with a sound: rings that go out from there. */
  ringing(x: number, z: number, tone: Paint, n: number, r: number) { const { fx } = this.w; for (let k = 0; k < n; k++) fx.after(k * .16, () => { fx.ring(x, z, .4, r, tone, .8, .9 - k * .2); fx.marks.keep(fx.now, .7, SHOCK, x, z, r * .7, ink(tone).l, .5) }); for (let k = 0; k < fx.some(6); k++) this.mote(NOTE, x + some(.4), 1.3, z + some(.4), some(1.4), 1.4, some(1.4), 1.2, .2, .13, 0, .8, tone, 1.2) }
}
