// What the fighting looks like. Every event of the rules becomes light, fire, dust and splinters here, and whatever goes on for a
// while (shots under way, burning ground, waves, holes, domes) is drawn anew in every frame.
import { ARMS, HEIGHT, MASS, RADIUS, UNITS } from '../content'
import { BARED, BLAST, CLOAKED, CRASH, DEATH, DEFLECTED, DIG, DIVED, DOME_BREAK, DOME_HIT, DOWN, EVENT_FIELDS, EVENTS, FIZZLE, FLESH, FLY, GRABBED, GROUND, GUARD_BREAK, HACKED, HALO, HALO_BREAK, HEAL, HIT, HOOKED, HURLED, KEEN, LAUNCHED, LEAPT, LIVING, MENDED, MUZZLE, OVER_BRINK, PILLAR, PRICKED, PULSE, QUAKE, REBOUND, REVEALED, REVIVED, RICOCHET, RUSH, RUSHED, SET_UP, SHIELD, SLAM, SPAWNED, SPLIT, STASIS, STUN, SURFACED, SWUNG, THUD, VORTEX, WALL, WAVE, WITHERED } from '../crowd'
import { ARC, BEAM, BREATH } from '../shots'
import type { Battle, Fx } from '../engine'
import { H, W } from '../maps'
import type { RaceId, Side } from '../types'
import { hyp, hyp3 } from '../vec'
import type { Bodies } from './bodies'
import type { Light } from './shade'
import { stand, type Solids } from './solid'
import { BUBBLE, CASING, CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, GLOW, HOOP, pack, PETAL, PLUS, SHARD, SMOKE, SPARK, STAR, type Rgb, type Sparks } from './sparks'
import { OF_RACE, SKIN, STUFF, styleFor, styleOf, type Stuff } from './stuff'
import { ACID, ARC_, AURA, BLAZE, CLOUD, CRACKS, FAN, FURROW, LASER, MEND, PATH, PRISM, ROPE, RUNE, SHOCK, STASIS as STILL, SUNBEAM, SWEEP, VORTEX as WHIRL, WARN, type Traces } from './traces'
import type { Troops } from './troops'
import type { Works } from './works'

export const CRATER = 1, SOOT = 0, SLIME = 2, GOUGE = 3, SCALD = 4
export interface Stage {
  light: Light; sparks: Sparks; traces: Traces; bodies: Bodies; troops: Troops; works: Works; solids: Solids
  scar(kind: number, x: number, y: number, r: number, strength: number, turn?: number, narrow?: number): void
  /** Shakes the camera, more the closer it is. */
  jolt(force: number, x: number, y: number): void
  /** From 0 far out of sight to 1 right in front of the camera. */
  near(x: number, y: number): number
  /** Seconds of slow motion for something that happens once in a battle. */
  linger(seconds: number): void
}
const DUSTY = pack([.62, .57, .52]), WHITE = pack([1, 1, 1]), GREEN = pack([.42, 1, .62]), BLUE = pack([.5, .82, 1]), VIOLET = pack([.72, .42, 1]), GOLD = pack([1, .84, .4]), STEEL = pack([.55, .58, .64])
const HEALING: Rgb = [.35, 1.5, .75], HACK: Rgb = [1.1, .35, 1.9], COLD: Rgb = [.75, .6, 1.8], AMBER: Rgb = [1.7, 1.15, .35]
const rnd = Math.random, TAU = Math.PI * 2, at = [0, 0, 0]
const swing = (from: number, to: number) => from + (to - from) * rnd()

export class Arms {
  private read = 0; private later: { at: number; run: () => void }[] = []
  private readonly hits = new Map<number, { x: number; y: number; z: number; at: number }>()
  /** Colours of the light of every side. */
  private readonly tones: Rgb[]; private readonly packed: number[]; private readonly races: (RaceId | null)[]
  /** What the land is dusted with. */
  dirt = DUSTY; calm = false
  private readonly alight = new Float32Array(3)
  constructor(private readonly battle: Battle, private readonly s: Stage, tones: readonly Rgb[]) { this.tones = [...tones]; this.packed = tones.map(([r, g, b]) => { const m = Math.max(r, g, b); return pack([(r / m) ** (1 / 2.2), (g / m) ** (1 / 2.2), (b / m) ** (1 / 2.2)]) }); this.races = [battle.sides[0].race.id, battle.sides[1].race.id, null]; this.read = battle.crowd.events }

  // ---- small tools: x and y on the field, z up ----------------------------------------------------------
  private p(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, g: number, drag: number, tone: number, power = 1, stretch = 0, late = 0) { this.s.sparks.add(shape, x, z, y, vx, vz, vy, life, from, to, g, drag, tone, power, stretch, late) }
  private after(seconds: number, run: () => void) { this.later.push({ at: this.s.sparks.now + seconds, run }) }
  private many(n: number, w: number) { return this.s.sparks.some(n * w) }
  private hue(side: number, own: Rgb, tint: number, power = 1): Rgb { const t = this.tones[side] ?? this.tones[2]; return [(own[0] + (t[0] * 1.6 - own[0]) * tint) * power, (own[1] + (t[1] * 1.6 - own[1]) * tint) * power, (own[2] + (t[2] * 1.6 - own[2]) * tint) * power] }
  private stuffOf(side: number): Stuff { const race = this.races[side]; return race ? OF_RACE[race] : STUFF.steel }
  /** A ring of dust that spreads over the ground. */
  dust(x: number, y: number, r: number, n: number, w: number, tone = this.dirt, life = .9) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * 2.399, v = r * swing(1.6, 3.4); this.p(DUST, x + Math.cos(a) * r * .25, y + Math.sin(a) * r * .25, .15, Math.cos(a) * v, Math.sin(a) * v, swing(.2, 1), life * swing(.6, 1.2), r * .16 + .15, r * swing(.4, .7) + .4, 0, 3.4, tone, .62) }
  }
  chips(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, up = 1, glow = 1) {
    for (let k = this.many(n, w); k > 0; k--) { const a = rnd() * TAU, s = v * swing(.3, 1); this.p(CHIP, x, y, z, Math.cos(a) * s, Math.sin(a) * s, v * swing(.4, 1.3) * up, swing(1.1, 2.4), size * swing(.5, 1.3), size * .7, 17, .3, tone, glow) }
  }
  sparks(x: number, y: number, z: number, n: number, v: number, tone: number, w: number, dx = 0, dy = 0, wide = 1, long = 3) {
    for (let k = this.many(n, w); k > 0; k--) { const a = rnd() * TAU, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u), f = v * swing(.35, 1); this.p(SPARK, x, y, z, (Math.cos(a) * s * wide + dx) * f, (Math.sin(a) * s * wide + dy) * f, (Math.abs(u) * wide + .25) * f, swing(.16, .5), .05, .02, 13, 1.6, tone, 2.6, long) }
  }
  drops(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, dx = 0, dy = 0) {
    for (let k = this.many(n, w); k > 0; k--) { const a = rnd() * TAU, s = v * swing(.2, 1); this.p(DROP, x, y, z, Math.cos(a) * s + dx * v * .6, Math.sin(a) * s + dy * v * .6, v * swing(.4, 1.2), swing(.4, .9), size * swing(.5, 1.2), size * .3, 14, .4, tone, 1.2, .8) }
  }
  /** An explosion, `r` metres to its edge. */
  burst(x: number, y: number, z: number, r: number, stuff: Stuff, w: number, grounded = z < r * .8, power = 1) {
    const { s } = this, { way, hot, mid, dark, smoke, bits, light } = stuff, big = Math.sqrt(r)
    s.light.flare(s.light.time, x, Math.max(1, z + .5), y, 3.4 + r * 3.8, .14 + r * .05, [light[0] * .55 * power, light[1] * .55 * power, light[2] * .55 * power])
    this.p(STAR, x, y, z + .3, 0, 0, 0, .11 + r * .02, r * 1.45, r * .5, 0, 0, hot, 2.6 * power); this.p(GLOW, x, y, z + .3, 0, 0, 0, .22 + r * .04, r * 1.1, r * 1.9, 0, 0, mid, 1.1 * power)
    if (way === 'fire' || way === 'stone') {
      for (let k = this.many(5 + r * 4, w); k > 0; k--) { const a = rnd() * TAU, u = rnd(), v = r * swing(1, 4.2); this.p(FIRE, x + Math.cos(a) * r * .15, y + Math.sin(a) * r * .15, z + .2, Math.cos(a) * v * (1 - u * .5), Math.sin(a) * v * (1 - u * .5), v * u * 1.1, swing(.45, .95) * (.75 + big * .22), r * .22, r * swing(.38, .66), -1.2, 3.6, mid, 1) }
      for (let k = this.many(2 + r * 1.6, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(.4, 1.5); this.p(SMOKE, x, y, z + r * .2, Math.cos(a) * v, Math.sin(a) * v, r * swing(.6, 1.8), swing(1, 2) * (.8 + big * .25), r * .3, r * swing(.7, 1.1), -.5, 1.9, smoke, .55, 0, .08) }
    } else if (way === 'acid') {
      this.drops(x, y, z + .2, 9 + r * 6, 3.4 + r * 1.6, .13 + r * .03, mid, w); for (let k = this.many(4 + r * 2, w); k > 0; k--) { const a = rnd() * TAU, d = rnd() * r * .7; this.p(BUBBLE, x + Math.cos(a) * d, y + Math.sin(a) * d, .2, 0, 0, swing(.5, 1.7), swing(.4, 1), .08, swing(.14, .34), 0, 0, hot, 1, 0, rnd() * .4) }
      for (let k = this.many(3 + r * 2, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(.8, 2.6); this.p(SMOKE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(.4, 1.6), swing(.6, 1.2), r * .25, r * swing(.5, .8), 0, 2.6, dark, .6) }
    } else if (way === 'light') {
      this.p(HOOP, x, y, z + .3, 0, 0, 0, .35, r * .3, r * 1.7, 0, 0, mid, 2); for (let k = this.many(6 + r * 4, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(1, 3); this.p(PETAL, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(1, 4), swing(.7, 1.5), .13, .05, 2.4, 2, mid, 1.8) }
      for (let k = this.many(4 + r * 2, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(1, 3); this.p(GLOW, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(.5, 2.5), swing(.3, .7), r * .3, r * .1, 0, 3, hot, 1.4) }
    } else {
      this.p(HOOP, x, y, z + .3, 0, 0, 0, .3, r * 1.6, r * .2, 0, 0, mid, 2.2); for (let k = this.many(5 + r * 4, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(1.4, 4); this.p(SHARD, x, y, z + .3, Math.cos(a) * v, Math.sin(a) * v, swing(1, 5), swing(.4, 1), .15, .06, 11, 1, mid, 2.2) }
      for (let k = this.many(2 + r * 1.4, w); k > 0; k--) this.p(CRACKLE, x + swing(-.4, .4) * r, y + swing(-.4, .4) * r, z + swing(.1, .6) * r, 0, 0, 0, swing(.12, .3), r * .5, r * .7, 0, 0, hot, 1.8, 0, rnd() * .12)
      for (let k = this.many(3 + r * 2, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(.6, 2); this.p(SMOKE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(.4, 1.6), swing(.6, 1.2), r * .25, r * swing(.5, .8), 0, 2.4, dark, .6) }
    }
    this.sparks(x, y, z + .2, 5 + r * 4, 7 + r * 4, hot, w); this.chips(x, y, .3, 2 + r * 2.4, 4 + r * 1.9, .08 + r * .025, grounded ? this.dirt : bits, w)
    if (grounded) { s.traces.mark(SHOCK, x, y, r * 1.75, [light[0] * .7, light[1] * .7, light[2] * .7], .28 + r * .05, power); this.dust(x, y, r, 5 + r * 4, w); if (r > .7) s.scar(way === 'acid' ? SLIME : r > 1.6 ? CRATER : SOOT, x, y, r * swing(.8, 1.05), way === 'acid' ? .7 : .8) }
    s.jolt(.05 * r * r * power, x, y)
  }

  // ---- after every step of the rules ----------------------------------------------------------------------
  stepped() {
    const { crowd } = this.battle, { log } = crowd
    if (crowd.events - this.read > EVENTS) this.read = crowd.events - EVENTS
    for (; this.read < crowd.events; this.read++) {
      const k = this.read % EVENTS * EVENT_FIELDS, x = log[k + 1], y = log[k + 2], w = this.s.near(x, y)
      if (w > 0 || log[k] === DOME_HIT) this.event(log[k], x, y, log[k + 3], log[k + 4], log[k + 5], log[k + 6], log[k + 7], log[k + 8], log[k + 9], log[k + 10], log[k + 11], w)
      else this.unseen(log[k], x, y, log[k + 6], log[k + 7], log[k + 8])
    }
    for (const e of this.battle.fx) this.act(e)
    this.battle.fx.length = 0
  }
  /** Whatever happens out of sight still leaves its marks on the ground. */
  private unseen(kind: number, x: number, y: number, size: number, side: number, arm: number) {
    const { s } = this
    if (kind === BLAST && size > .7) { const { way } = arm >= 0 ? styleOf(arm).stuff : side < 2 ? this.stuffOf(side) : STUFF.stone; s.scar(way === 'acid' ? SLIME : size > 1.6 ? CRATER : SOOT, x, y, size, .75) }
    else if (kind === QUAKE) s.scar(CRATER, x, y, size * .6, .6)
    else if (kind === SURFACED) s.scar(CRATER, x, y, 1.4 + size * .5, 1)
    else if (kind === CRASH) s.scar(SOOT, x, y, 1 + size, .8)
  }
  private event(kind: number, x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, arm: number, type: number, a: number, id: number, w: number) {
    const { s } = this, { traces } = s, style = arm >= 0 ? styleOf(arm) : null, crowd = this.battle.crowd
    switch (kind) {
      case HIT: {
        const stuff = style?.stuff ?? STUFF.steel
        // Somebody has met the kind of soldier he fears: golden sparks, and a ring when the radar has shown where to aim.
        if (a >= KEEN && rnd() < .3 + size * .5) {
          this.p(STAR, x, y, z, 0, 0, 0, .17, .55 + size * .34, .15, 0, 0, GOLD, 2.6); this.sparks(x, y, z, 1.5 + size, 7, GOLD, w, -dx * .4, -dy * .4)
          if (a >= BARED) this.p(HOOP, x, y, z, 0, 0, 0, .24, .2, .8 + size * .4, 0, 0, GOLD, 1.7)
        }
        a &= KEEN - 1
        if (a === FLESH && type >= 0) {
          const skin = SKIN[UNITS[type].race], n = 2 + size * 2.5
          if (skin.way === 'acid') this.drops(x, y, z, n * 1.2, 3 + size * 1.6, .09 + size * .02, skin.mid, w, dx, dy); else if (skin.way === 'stone') { this.chips(x, y, z, n, 3.5 + size, .1 + size * .02, skin.bits, w); this.sparks(x, y, z, n * .5, 6, skin.mid, w, dx, dy) } else if (skin.way === 'light') for (let k = this.many(n, w); k > 0; k--) this.p(SHARD, x, y, z, dx * 3 + swing(-3, 3), dy * 3 + swing(-3, 3), swing(.5, 4), swing(.3, .6), .1, .04, 9, 1, skin.mid, 2); else this.sparks(x, y, z, n * 1.3, 7 + size * 2, skin.mid, w, dx * .6, dy * .6)
          this.p(size > .8 ? STAR : GLOW, x, y, z, 0, 0, 0, .1 + size * .03, .3 + size * .28, .1, 0, 0, stuff.hot, 1.7)
        } else if (a === HALO) { this.p(GLOW, x, y, z, 0, 0, 0, .16, .35 + size * .2, .6, 0, 0, BLUE, 1.6); this.sparks(x, y, z, 2 + size, 6, BLUE, w, -dx * .5, -dy * .5) }
        else if (a === SHIELD) { this.p(STAR, x, y, z, 0, 0, 0, .13, .5 + size * .3, .2, 0, 0, stuff.hot, 2.2); this.sparks(x, y, z, 4 + size * 2, 9, stuff.hot, w, -dx, -dy, .6) }
        else if (a === WALL) { this.sparks(x, y, z, 3 + size * 2, 8, stuff.hot, w, -dx * .5, -dy * .5); this.chips(x, y, z, 1 + size * 1.6, 4, .1 + size * .04, STEEL, w); this.p(GLOW, x, y, z, 0, 0, 0, .14, .4 + size * .3, .2, 0, 0, stuff.mid, 1.8); if (size > 1) this.p(SMOKE, x, y, z, -dx, -dy, 1, .8, .25, .8, 0, 1.5, stuff.smoke, .5) }
        else if (a === GROUND) { this.p(DUST, x, y, .1, dx * 1.5, dy * 1.5, 1.2, .5, .12, .45, 0, 2.5, this.dirt, .5); if (rnd() < .5 * w) this.sparks(x, y, .1, 1.6, 5, stuff.hot, w, dx * .3, dy * .3); if (size > .7 && rnd() < .3) s.scar(SOOT, x, y, .3 + size * .2, .5) }
        return
      }
      case BLAST: this.burst(x, y, z, size, style ? style.stuff : arm === -3 ? this.stuffOf(side) : side < 2 ? this.stuffOf(side) : STUFF.stone, w); return
      case THUD: this.dust(x, y, .4 + size * .5, 2 + size * 3, w); if (size > 1) { this.chips(x, y, .2, size * 2, 3, .09, this.dirt, w); s.jolt(size * .05, x, y) } if (size > 1.8) traces.mark(CRACKS, x, y, size * .8, [1.1, .7, .4], 3, .5); return
      case SLAM: this.p(STAR, x, y, z, 0, 0, 0, .16, .7 + size * .5, .3, 0, 0, WHITE, 2); this.p(HOOP, x, y, z, 0, 0, 0, .25, .2, .8 + size * .7, 0, 0, WHITE, 1); this.dust(x, y, .5 + size * .4, 3 + size * 3, w); this.chips(x, y, z, 2 + size * 3, 4.5, .1, this.dirt, w); s.jolt(size * .09, x, y); return
      case LAUNCHED: { const n = Math.min(4, 1 + size * .3); this.dust(x, y, .5 + n * .1, n + 1, w); for (let k = this.many(n, w); k > 0; k--) this.p(SPARK, x + swing(-.4, .4), y + swing(-.4, .4), swing(.1, .8), dx * size * .7, dy * size * .7, a * swing(.5, .9), .3, .035, .02, 5, 1, WHITE, .8, 5); return }
      case DEATH: this.leave(x, y, z, dx, dy, size, side, type, w); return
      case MUZZLE: if (style) this.flash(style.stuff, arm, x, y, z, dx, dy, size, a, id, w); return
      case HALO_BREAK: { this.p(HOOP, x, y, z, 0, 0, 0, .3, size, size * 3, 0, 0, this.packed[side], 1.8); this.p(GLOW, x, y, z, 0, 0, 0, .2, size * 2, size * 2.6, 0, 0, BLUE, 1.6); for (let k = this.many(10, w); k > 0; k--) { const b = rnd() * TAU; this.p(SHARD, x + Math.cos(b) * size, y + Math.sin(b) * size, z, Math.cos(b) * 4 + dx * 3, Math.sin(b) * 4 + dy * 3, swing(0, 4), swing(.4, .8), .14, .05, 9, 1.4, BLUE, 2) } return }
      case PULSE: traces.mark(AURA, x, y, size, this.hue(side, a ? HEALING : [1.2, 1.2, 1.4], a ? .2 : .7), a ? .9 : .6, 1, 1.02); if (a) for (let k = this.many(size * 1.4, w); k > 0; k--) { const b = rnd() * TAU, d = Math.sqrt(rnd()) * size; this.p(PLUS, x + Math.cos(b) * d, y + Math.sin(b) * d, .4, 0, 0, swing(1, 2), swing(.6, 1.1), .14, .2, 0, 0, GREEN, 1.6, 0, rnd() * .3) } else traces.mark(SHOCK, x, y, size, this.hue(side, [1.2, 1.2, 1.4], .7), .45); return
      case QUAKE: this.quake(x, y, size, side, type, w); return
      case LEAPT: this.dust(x, y, .5 + size * .5, 5, w); for (let k = this.many(4, w); k > 0; k--) this.p(SPARK, x + swing(-.5, .5), y + swing(-.5, .5), .2, dx * 4, dy * 4, swing(4, 8), .3, .04, .02, 9, 1, this.packed[side], 1.2, 5); return
      case RUSHED: { const d = hyp(dx, dy) || 1; traces.mark(FAN, x, y, 2.4 + size * 2, this.hue(side, [1.3, 1.2, 1], .6), .4, .9, .7, dx / d, dy / d); for (let k = this.many(7, w); k > 0; k--) this.p(DUST, x, y, .2, -dx / d * swing(2, 6) + swing(-2, 2), -dy / d * swing(2, 6) + swing(-2, 2), swing(.5, 2), swing(.5, 1), .3, .9, 0, 2.6, this.dirt, .6); return }
      case GRABBED: this.p(STAR, x, y, z, 0, 0, 0, .14, .8, .2, 0, 0, WHITE, 1.4); return
      case HURLED: { traces.mark(FAN, x, y, 3, this.hue(side, [1.3, 1.2, 1], .5), .35, .8, .5, dx, dy); this.dust(x, y, .7, 5, w); for (let k = this.many(6, w); k > 0; k--) this.p(SPARK, x, y, z + swing(-.4, .4), dx * swing(9, 15), dy * swing(9, 15), swing(3, 7), .3, .05, .02, 6, 1, this.packed[side], 1.6, 6); return }
      case DEFLECTED: this.p(STAR, x, y, z, 0, 0, 0, .18, 1.1, .2, 0, 0, this.packed[side], 2.6); this.p(HOOP, x, y, z, 0, 0, 0, .22, .2, 1, 0, 0, WHITE, 1.3); this.sparks(x, y, z, 6, 9, WHITE, w); return
      case WAVE: if (arm < 0) { traces.mark(FAN, x, y, size, this.hue(side, this.stuffOf(side).light, .4), .5, 1.2, 1, dx, dy); traces.mark(FAN, x, y, size * .8, this.hue(side, [1.3, 1.3, 1.3], .3), .4, .8, .8, dx, dy, .08); for (let k = this.many(8, w); k > 0; k--) { const b = Math.atan2(dy, dx) + swing(-.7, .7), v = size * swing(1.4, 3); this.p(DUST, x, y, .2, Math.cos(b) * v, Math.sin(b) * v, swing(.3, 1.4), swing(.5, .9), .3, 1, 0, 3, this.dirt, .6) } s.jolt(.08, x, y) } return
      case HOOKED: if (a > 2) { this.sparks(x, y, z, 7, 6, VIOLET, w); this.p(HOOP, x, y, z, 0, 0, 0, .25, .5, 1.1, 0, 0, VIOLET, 1.2); return } if (a > 1) { traces.beam(ARC_, x, z, y, dx, 1.2, dy, HACK, .16, .2, .8, .5); return } if (a) { for (let k = 0; k < 3; k++) traces.beam(ARC_, x, z, y, dx, 1.2, dy, HACK, .24, .7, 1.4, .7); traces.beam(LASER, x, z, y, dx, 1.2, dy, HACK, .1, .6, .7) } else { traces.beam(ROPE, x, z, y, dx, 1, dy, this.tones[side], .13, .55); this.p(STAR, dx, dy, 1, 0, 0, 0, .15, .7, .2, 0, 0, WHITE, 1.6) } return
      case VORTEX: { const v = this.stuffOf(side); this.p(STAR, x, y, 1.4, 0, 0, 0, .22, size * 1.4, size * .4, 0, 0, v.hot, 3); traces.mark(SHOCK, x, y, size * 1.5, v.light, .5, 1.2); traces.mark(SHOCK, x, y, size * 2, v.light, .7, .7, 1, 0, 0, .1); for (let k = this.many(26, w); k > 0; k--) { const b = rnd() * TAU, f = swing(6, 15); this.p(SHARD, x, y, 1, Math.cos(b) * f, Math.sin(b) * f, swing(2, 9), swing(.5, 1.1), .17, .05, 11, .8, v.mid, 2.2) } this.dust(x, y, size, 14, w); s.light.flare(s.light.time, x, 2, y, size * 3, .4, [3, .8, 1.6]); s.jolt(.4, x, y); return }
      case RICOCHET: this.p(STAR, x, y, z, 0, 0, 0, .12, .6, .1, 0, 0, WHITE, 1.8); this.sparks(x, y, z, 5, 8, (style?.stuff ?? STUFF.steel).hot, w); return
      case SWUNG: this.sweep(x, y, z, dx, dy, size, side, arm, type, a); return
      case DOME_HIT: { const dome = this.battle.fields.domes.find(d => d.id === a); if (dome) this.hits.set(a, { x: x - dome.x, y: y - dome.y, z, at: s.light.time }); if (w > 0) { this.p(HOOP, x, y, z, 0, 0, 0, .35, .3, 1 + size * .7, 0, 0, BLUE, 1.4); this.p(GLOW, x, y, z, 0, 0, 0, .2, .5 + size * .4, 1, 0, 0, WHITE, 1.4); this.sparks(x, y, z, 2 + size * 2, 7, BLUE, w) } return }
      case DOME_BREAK: {
        this.p(STAR, x, y, size * .6, 0, 0, 0, .3, size * 1.5, size, 0, 0, WHITE, 2); traces.mark(SHOCK, x, y, size * 1.5, this.hue(side, [1, 1.3, 1.8], .5), .7, 1.3); s.jolt(.3, x, y)
        for (let k = this.many(90, w); k > 0; k--) { const b = rnd() * TAU, u = rnd(), h = Math.sqrt(1 - u * u), nx = Math.cos(b) * h, ny = Math.sin(b) * h, v = swing(1, 5); this.p(SHARD, x + nx * size, y + ny * size, u * size, nx * v, ny * v, u * v + swing(-1, 2), swing(.7, 1.8), .3, .08, 8, .7, this.packed[side], 1.9) }
        return
      }
      case OVER_BRINK: this.dust(x, y, .6, 4, w); this.chips(x, y, .1, 5, 3, .12, this.dirt, w); return
      case GUARD_BREAK: this.p(STAR, x, y, z, 0, 0, 0, .18, 1.2, .3, 0, 0, WHITE, 2.2); this.chips(x, y, z, 9, 5.5, .16, type >= 0 ? SKIN[UNITS[type].race].bits : STEEL, w, 1, 1.3); this.sparks(x, y, z, 8, 9, GOLD, w, dx * .5, dy * .5); return
      case HEAL: if (rnd() < w) this.p(PLUS, x + swing(-.3, .3), y + swing(-.3, .3), z + .6, 0, 0, swing(1, 1.8), .8, .13, .18, 0, 0, GREEN, 1.6); return
      case CRASH: this.burst(x, y, .4, 1 + size * 1.6, type >= 0 ? { ...STUFF.fire, bits: SKIN[UNITS[type].race].bits } : STUFF.fire, w, true); this.chips(x, y, .5, 8, 7, .2, type >= 0 ? SKIN[UNITS[type].race].bits : STEEL, w); s.scar(GOUGE, x, y, 1.6 + size * 1.6, .8, Math.atan2(dy, dx), .4); return
      case SPAWNED: if (w > .5 && rnd() < .5) this.p(GLOW, x, y, .8, 0, 0, 0, .3, .5, .2, 0, 0, this.packed[side], .7); return
      case FIZZLE: if (a) this.burst(x, y, z, .7, style?.stuff ?? STUFF.fire, w, false); else this.p(GLOW, x, y, z, 0, 0, 0, .12, .25, .1, 0, 0, (style?.stuff ?? STUFF.steel).mid, 1); return
      case REBOUND: this.p(STAR, x, y, z, 0, 0, 0, .12, .5 + size * .3, .2, 0, 0, a ? this.packed[side] : WHITE, 1.8); if (a) this.p(HOOP, x, y, z, 0, 0, 0, .25, .3, 1.3, 0, 0, this.packed[side], 1.6); this.sparks(x, y, z, 3 + size * 2, 7, WHITE, w, dx * .6, dy * .6); return
      case DIVED: { for (let k = this.many(9, w); k > 0; k--) { const b = rnd() * TAU, d = size * swing(.2, .8); this.p(CHIP, x + Math.cos(b) * d, y + Math.sin(b) * d, .1, Math.cos(b) * 2, Math.sin(b) * 2, swing(3, 6), swing(.8, 1.5), .13, .1, 15, .3, this.dirt) } this.dust(x, y, size, 6, w); s.scar(CRATER, x, y, size * 1.2, .8); return }
      case SURFACED: this.quake(x, y, size, side, type, w); this.chips(x, y, .3, 16, 8, .18, this.dirt, w); s.scar(CRATER, x, y, 1.4 + size * .5, 1); for (let k = this.many(8, w); k > 0; k--) this.p(SMOKE, x + swing(-.6, .6), y + swing(-.6, .6), .3, swing(-1, 1), swing(-1, 1), swing(3, 7), swing(.7, 1.2), .4, 1.2, 4, 1.6, this.dirt, .7); return
      case MENDED: {
        if (size > 1) { traces.beam(SUNBEAM, dx, 16, dy, dx, .2, dy, HEALING, .8, 1.1, 1.4); traces.mark(RUNE, dx, dy, 1.6, HEALING, 1.4, 1); for (let k = this.many(8, w); k > 0; k--) this.p(PETAL, dx + swing(-.8, .8), dy + swing(-.8, .8), swing(.2, 2), 0, 0, swing(.6, 2), 1.2, .12, .06, 0, 1, GREEN, 1.6) }
        else { const foe = a, ex = foe >= 0 ? crowd.x[foe] : dx, ey = foe >= 0 ? crowd.y[foe] : dy, ez = foe >= 0 ? crowd.z[foe] + HEIGHT[crowd.type[foe]] * .6 : 1; if (id >= 0 && s.troops.muzzle(id, 0, at)) traces.beam(MEND, at[0], at[1], at[2], ex, ez, ey, HEALING, .13, .5, 1.2); else traces.beam(MEND, x, z, y, ex, ez, ey, HEALING, .13, .5, 1.2); if (rnd() < w) this.p(PLUS, ex + swing(-.3, .3), ey + swing(-.3, .3), ez, 0, 0, 1.4, .8, .13, .2, 0, 0, GREEN, 1.8) }
        return
      }
      case REVIVED: traces.mark(AURA, x, y, 2, HEALING, .8, 1.4, 1.02); for (let k = this.many(10, w); k > 0; k--) { const b = rnd() * TAU; this.p(PETAL, x + Math.cos(b) * .6, y + Math.sin(b) * .6, .2, Math.cos(b) * 1.4, Math.sin(b) * 1.4, swing(1.5, 4), 1.1, .13, .05, 2, 1.4, GOLD, 2) } return
      case SPLIT: this.burst(x, y, z, .8 + size * .6, SKIN[type >= 0 ? UNITS[type].race : 'neutral'], w, false, .7); this.chips(x, y, z, 10, 6, .2, SKIN[type >= 0 ? UNITS[type].race : 'neutral'].bits, w); return
      case HACKED: for (let k = 0; k < 4; k++) this.p(CRACKLE, x + swing(-.4, .4), y + swing(-.4, .4), z + swing(-.5, .6), 0, 0, .4, swing(.2, .5), .5 + size * .4, .7, 0, 0, VIOLET, 2, 0, k * .08); this.p(HOOP, x, y, z, 0, 0, 0, .5, .3, 1.8, 0, 0, VIOLET, 1.8); traces.mark(RUNE, x, y, 1 + size, HACK, .9); return
      case CLOAKED: for (let k = this.many(5, w); k > 0; k--) this.p(GLOW, x + swing(-.5, .5), y + swing(-.5, .5), swing(.2, 1.6), 0, 0, .8, .5, .3, .1, 0, 0, this.packed[side], .7); return
      case REVEALED: this.p(HOOP, x, y, 1, 0, 0, 0, .4, 1.6, .5, 0, 0, this.packed[1 - side] ?? WHITE, 1.6); this.p(CRACKLE, x, y, 1, 0, 0, 0, .3, .9, 1.1, 0, 0, WHITE, 1.4); return
      case STASIS: traces.mark(STILL, x, y, size, COLD, a, 1.2); traces.beam(LASER, dx, 1.8, dy, x, .3, y, COLD, .3, .5, 1.5); traces.mark(SHOCK, x, y, size * 1.2, COLD, .5, 1); this.p(GLOW, x, y, 1, 0, 0, 0, .5, size, size * 1.4, 0, 0, VIOLET, 1.2); for (let k = this.many(size * 5, w); k > 0; k--) { const b = rnd() * TAU, d = Math.sqrt(rnd()) * size; this.p(SHARD, x + Math.cos(b) * d, y + Math.sin(b) * d, swing(.1, 2.4), 0, 0, swing(.02, .2), a * swing(.6, 1), .07, .07, 0, 0, VIOLET, 1.3) } return
      case PILLAR: this.dust(x, y, 1.2, 7, w); this.chips(x, y, .3, 9, 6, .17, this.dirt, w); traces.mark(CRACKS, x, y, 2.4, [1.7, .7, .2], 2.4, .8); s.jolt(.1, x, y); return
      case BEAM: this.beam(style!, arm, x, y, z, dx, dy, size, side, a, w); return
      case ARC: { const c = this.hue(side, style!.hue, style!.tint); for (let k = 0; k < 2; k++) traces.beam(ARC_, x, z, y, dx, size, dy, c, .2, .22 + k * .06, 1.6, 1); this.p(STAR, dx, dy, size, 0, 0, 0, .14, .8, .2, 0, 0, WHITE, 1.6); return }
      case BREATH: this.breathe(style!, x, y, z, dx, dy, size, side, a, id, w); return
      case WITHERED: this.drops(x, y, .4, 5, 2, .08, STUFF.acid.dark, w); this.p(SMOKE, x, y, .4, 0, 0, .6, .8, .2, .7, 0, 1, STUFF.acid.dark, .5); return
      case PRICKED: if (a) { traces.mark(SHOCK, x, y, size, this.hue(side, STUFF.stone.light, .3), .35, .9); for (let k = this.many(16, w); k > 0; k--) { const b = rnd() * TAU, v = swing(9, 15); this.p(SPARK, x, y, 1, Math.cos(b) * v, Math.sin(b) * v, swing(0, 4), .3, .07, .04, 9, .5, STUFF.stone.hot, 2.2, 4) } } else this.sparks(x, y, z, 4, 8, STUFF.stone.hot, w, dx, dy, .4); return
      case SET_UP: this.dust(x, y, .6 + size * .4, 5, w); this.sparks(x, y, .3, 5, 4, GOLD, w); return
    }
  }

  // ---- single deeds ----------------------------------------------------------------------------------------
  private flash({ way, hot, mid, light, smoke }: Stuff, arm: number, x: number, y: number, z: number, dx: number, dy: number, size: number, second: number, id: number, w: number) {
    const { s } = this, weapon = ARMS[arm], crowd = this.battle.crowd
    if (id >= 0 && s.troops.muzzle(id, second, at, crowd.turn[id])) { x = at[0]; z = at[1]; y = at[2] }
    const heavy = Math.min(2.6, (weapon.damage / 22) ** .5 * (weapon.splash ? 1.3 : 1)), fast = weapon.look === 'gatling' || weapon.look === 'tracer'
    this.p(STAR, x, y, z, 0, 0, 0, .06 + heavy * .02, .28 + heavy * .3, .1, 0, 0, hot, 2.2); this.p(GLOW, x + dx * .2, y + dy * .2, z, 0, 0, 0, .09, .26 + heavy * .22, .12, 0, 0, mid, 1.8)
    if (w > .3) { this.sparks(x, y, z, fast ? 1.4 : 2 + heavy, 8 + heavy * 2, hot, w, dx * 1.2, dy * 1.2, .35); if (fast && rnd() < w * .55) this.p(CASING, x - dx * .3, y - dy * .3, z, dy * swing(1.4, 3), -dx * swing(1.4, 3), swing(2, 3.6), swing(1, 1.8), .055, .055, 15, .2, GOLD) }
    if (heavy > 1.2) {
      s.light.flare(s.light.time, x, z, y, 2.4 + heavy * 1.6, .1, [light[0] * .5, light[1] * .5, light[2] * .5])
      if (way !== 'light') for (let k = this.many(1 + heavy, w); k > 0; k--) this.p(SMOKE, x + dx * .3, y + dy * .3, z, dx * swing(1, 5), dy * swing(1, 5), swing(.2, 1.2), swing(.5, 1), .18, .4 + heavy * .25, 0, 2.6, smoke, .5)
      if (size > .7) this.dust(x - dx * .5, y - dy * .5, .6, 3, w)
    }
  }
  private sweep(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, arm: number, type: number, hand: number) {
    const { traces } = this.s, weapon = ARMS[arm], style = styleOf(arm), a = Math.atan2(dy, dx), arc = Math.max(.5, (weapon.arc ?? 1.4) * .62), c = this.hue(side, style.hue, .45), reach = Math.max(.9, size * 1.02), r = type >= 0 ? RADIUS[type] : .4, bx = x - dx * r, by = y - dy * r, power = Math.min(1.7, .75 + (type >= 0 ? MASS[type] : 1) * .05)
    const way = weapon.way ?? 'slash', turn = hand & 1 ? -1 : 1
    if (way === 'slash') { traces.slash(bx, z, by, a, reach, arc, c, .2, turn * .34, turn, power); if (weapon.look === 'saw' || weapon.look === 'blade') traces.slash(bx, z - .15, by, a, reach * .86, arc, [1.4, 1.4, 1.4], .15, turn * .3, turn, power * .5) }
    else if (way === 'smash') traces.slash(bx, z * .5, by, a, reach * 1.05, 1.15, c, .22, Math.PI / 2, -1, power * 1.1)
    else if (way === 'scoop') traces.slash(bx, z * .7, by, a, reach, 1.05, c, .22, Math.PI / 2 - turn * .3, 1, power)
    else if (way === 'thrust') { traces.beam(LASER, bx, z, by, bx + dx * reach * 1.2, z, by + dy * reach * 1.2, c, .13 + r * .1, .16, power * 1.2); this.p(STAR, bx + dx * reach * 1.1, by + dy * reach * 1.1, z, 0, 0, 0, .12, .6, .1, 0, 0, WHITE, 1.4) }
    else { traces.slash(bx, z * .8, by, a, reach * .95, .85, c, .2, .1, turn, power * .8); traces.mark(FAN, bx, by, reach * 1.25, c, .26, .7, arc * .8, dx, dy) }
  }
  private beam(style: ReturnType<typeof styleOf>, arm: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, side: number, by: number, w: number) {
    const { s } = this, { traces } = s, weapon = ARMS[arm], c = this.hue(side, style.hue, style.tint), heavy = Math.min(2.4, (weapon.damage / 20) ** .5)
    if (by >= 0 && s.troops.muzzle(by, 0, at, 0)) { x = at[0]; z = at[1]; y = at[2] }
    const life = style.beam === ARC_ ? .26 : style.beam === PRISM ? .34 : style.beam === SUNBEAM ? .3 : .18 + heavy * .04
    traces.beam(style.beam, x, z, y, ex, ez, ey, c, style.thick * (.7 + heavy * .4), life, style.power, 1); if (style.beam === ARC_) traces.beam(ARC_, x, z, y, ex, ez, ey, c, style.thick * .6, life * 1.3, style.power * .7, 1.7)
    this.p(GLOW, x, y, z, 0, 0, 0, .14, .3 + heavy * .25, .1, 0, 0, style.stuff.hot, 1.6); this.p(STAR, ex, ey, ez, 0, 0, 0, .15, .5 + heavy * .4, .2, 0, 0, style.stuff.hot, 2); this.sparks(ex, ey, ez, 2 + heavy * 2, 7, style.stuff.mid, w)
    if (heavy > 1.4) s.light.flare(s.light.time, ex, ez, ey, 3 + heavy * 2, .14, c)
  }
  private breathe(style: ReturnType<typeof styleOf>, x: number, y: number, z: number, dx: number, dy: number, far: number, side: number, arc: number, by: number, w: number) {
    if (by >= 0 && this.s.troops.muzzle(by, 0, at, 0)) { x = at[0]; z = at[1]; y = at[2] }
    const { stuff } = style, a0 = Math.atan2(dy, dx), life = .5
    for (let k = this.many(9, w); k > 0; k--) { const a = a0 + swing(-.5, .5) * arc * .9, v = far / life * swing(1, 1.75); this.p(FIRE, x, y, z, Math.cos(a) * v, Math.sin(a) * v, swing(-.6, .5), life * swing(.7, 1.15), .14, swing(.55, 1.05), -1.5, 1.9, stuff.mid, 1.1, 0, rnd() * .14) }
    this.sparks(x + dx, y + dy, z, 3, 9, stuff.hot, w, dx * 1.5, dy * 1.5, .5); if (rnd() < .4) this.s.scar(SCALD, x + dx * far * .6, y + dy * far * .6, far * .28, .35); this.s.light.flare(this.s.light.time, x + dx * far * .4, z + .4, y + dy * far * .4, far * 1.1, .2, [stuff.light[0] * .5, stuff.light[1] * .5, stuff.light[2] * .5]); void side
  }
  private quake(x: number, y: number, r: number, side: number, type: number, w: number) {
    const { s } = this, stuff = side < 2 ? this.stuffOf(side) : STUFF.stone, c = this.hue(side, stuff.light, .25, .8)
    s.traces.mark(CRACKS, x, y, r, c, 4.5, 1.1); s.traces.mark(SHOCK, x, y, r * 1.15, c, .5, 1.1); s.traces.mark(SHOCK, x, y, r * .8, [1.5, 1.4, 1.3], .35, .6)
    this.dust(x, y, r * .8, 7 + r * 3, w); this.chips(x, y, .2, 6 + r * 4, 5 + r * .8, .13, this.dirt, w, 1.2); s.scar(CRATER, x, y, r * .6, .6); s.jolt(.06 * r + (type >= 0 ? MASS[type] * .006 : 0), x, y); s.light.flare(s.light.time, x, 1, y, r * 2, .25, c)
  }
  /** How somebody leaves: people are beamed out, bugs melt away, stones crumble, light rises, machines fall apart. */
  private leave(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, type: number, w: number) {
    const race = UNITS[type].race, tone = this.packed[side], h = HEIGHT[type], { traces } = this.s
    if (race === 'human' || race === 'neutral') { traces.beam(LASER, x, .1, y, x, 9 + h * 3, y, this.tones[side], .1 + size * .3, .7, 1); for (let k = this.many(4 + size * 4, w); k > 0; k--) this.p(GLOW, x + swing(-1, 1) * size, y + swing(-1, 1) * size, z + rnd() * h, 0, 0, swing(3, 9), swing(.4, .9), .12, .05, 0, 0, tone, 1.4, 2) }
    else if (race === 'swarm') { this.drops(x, y, z + h * .4, 6 + size * 7, 3.5 + size * 2, .12 + size * .06, STUFF.acid.mid, w, dx * .1, dy * .1); for (let k = this.many(3 + size * 3, w); k > 0; k--) this.p(BUBBLE, x + swing(-1, 1) * size, y + swing(-1, 1) * size, .2, 0, 0, swing(.4, 1.4), swing(.5, 1.1), .06, .16 + size * .12, 0, 0, STUFF.acid.hot, 1, 0, rnd() * .6); if (size > .5) this.s.scar(SLIME, x, y, size * 1.3, .55) }
    else if (race === 'meteor') { this.chips(x, y, z + h * .4, 6 + size * 9, 4 + size * 1.5, .13 + size * .09, STUFF.stone.bits, w); this.p(GLOW, x, y, z + h * .5, 0, 0, 0, .4, size * 1.8, size * 2.6, 0, 0, STUFF.stone.mid, 1.4); this.sparks(x, y, z + h * .4, 4 + size * 4, 6, STUFF.stone.hot, w) }
    else if (race === 'radiant') { for (let k = this.many(6 + size * 7, w); k > 0; k--) this.p(PETAL, x + swing(-1, 1) * size, y + swing(-1, 1) * size, z + rnd() * h, swing(-1, 1), swing(-1, 1), swing(1, 3.4), swing(.9, 1.9), .11 + size * .05, .04, -.4, .8, STUFF.light.mid, 1.9); this.p(GLOW, x, y, z + h * .5, 0, 0, 1.6, .7, size * 1.7, size * .8, 0, 0, STUFF.light.hot, 1.2) }
    else { this.chips(x, y, z + h * .4, 5 + size * 7, 5 + size, .1 + size * .08, STUFF.void.bits, w); this.sparks(x, y, z + h * .4, 5 + size * 4, 8, STUFF.void.mid, w); this.p(CRACKLE, x, y, z + h * .4, 0, 0, 0, .3, size * 1.5, size * 2, 0, 0, STUFF.void.hot, 1.6) }
    if (UNITS[type].giant) { this.burst(x, y, z + h * .4, 2.6, SKIN[race], w, true, 1.1); this.after(.35, () => this.burst(x + swing(-1, 1), y + swing(-1, 1), h * .6, 1.6, SKIN[race], w, false)); this.after(.7, () => { this.burst(x, y, .5, 3.2, SKIN[race], w, true, 1.2); this.s.jolt(.4, x, y) }) }
  }

  // ---- what the whole battle hears about -----------------------------------------------------------------------
  private act(e: Fx) {
    const { s } = this, { traces, works } = s, { x, y, side, a, b, id, n } = e, w = Math.max(.35, s.near(x, y)), tone = this.tones[side] ?? this.tones[2], packed = this.packed[side] ?? WHITE, stuff = side < 2 ? this.stuffOf(side) : STUFF.steel
    const column = (seconds: number, wide: number, c: Rgb = tone) => traces.beam(SUNBEAM, x, 26, y, x, .1, y, c, wide, seconds, 1.3)
    switch (e.k) {
      case 'raze': {
        const core = id === 'core', r = Math.max(1.4, a), blow = { ...stuff, way: stuff.way === 'acid' ? 'fire' as const : stuff.way }
        this.burst(x, y, 1, r * 1.5, blow, 1, true, 1.3); s.jolt(core ? 2.4 : .55, x, y)
        for (let k = 1; k < (core ? 14 : 4); k++) this.after(k * (core ? .17 : .22) + rnd() * .1, () => { const d = rnd() * r; const c = rnd() * TAU; this.burst(x + Math.cos(c) * d, y + Math.sin(c) * d, swing(.4, core ? 5 : 2.6), r * swing(.5, 1), k % 2 ? blow : stuff, 1, false); if (core) s.jolt(.5, x, y) })
        for (let k = 0; k < (core ? 26 : 9); k++) { const c = rnd() * TAU, v = swing(1, 4) * r * .5; this.p(SMOKE, x, y, 1, Math.cos(c) * v, Math.sin(c) * v, swing(1, 4), swing(2, 4.5), r * .4, r * swing(.8, 1.5), -.4, 1.4, stuff.smoke, .7, 0, rnd()) }
        traces.mark(SHOCK, x, y, r * (core ? 9 : 4), stuff.light, core ? 1.4 : .7, 1.4); s.scar(CRATER, x, y, r * 1.5, 1)
        if (core) { s.linger(1.6); for (let k = 0; k < 4; k++) this.after(k * .4, () => traces.mark(SHOCK, x, y, 14 + k * 9, tone, 1.2, 1.5)); this.after(1.5, () => { this.burst(x, y, 2, r * 3.2, blow, 1, true, 2); traces.beam(SUNBEAM, x, 90, y, x, 0, y, tone, 4, 2.4, 2) }) }
        return
      }
      case 'build': case 'upgrade': { const r = e.k === 'build' ? a : b; traces.mark(RUNE, x, y, r * 1.5 + 1, tone, 1.7, 1); traces.mark(SHOCK, x, y, r * 2.2, tone, .7, .8); column(1.2, r * .55); this.dust(x, y, r, 12, w); for (let k = 0; k < (e.k === 'upgrade' ? 26 : 14); k++) { const c = rnd() * TAU; this.p(k % 3 ? SPARK : PLUS, x + Math.cos(c) * r, y + Math.sin(c) * r, rnd() * 1.4, 0, 0, swing(3, 8), swing(.5, 1.3), .06, .03, 0, .6, packed, 1.8, k % 3 ? 3 : 0, rnd() * .9) } return }
      case 'sell': this.dust(x, y, a, 12, w); traces.mark(SHOCK, x, y, a * 2, AMBER, .5); return
      case 'learn': column(1.8, 1.6, AMBER); traces.mark(AURA, x, y, 9, AMBER, 1.6, 1, 2.02); return
      case 'squad': works.kick(n); this.dust(x, y, 1.6, 4, w); this.p(GLOW, x, y, 1.6, 0, 0, 0, .5, 2, 3, 0, 0, packed, .8); return
      case 'gold': if (side === 0) for (let k = this.many(Math.min(8, 2 + a * .06), w); k > 0; k--) this.p(SHARD, x + swing(-1, 1), y + swing(-1, 1), 1, swing(-2, 2), swing(-2, 2), swing(4, 7), 1.1, .13, .1, 11, .3, GOLD, 2.2); return
      case 'cast': traces.mark(RUNE, x, y, Math.max(4, a * 1.15), stuff.light, 1.5, 1.3); return
      case 'volley': traces.mark(AURA, x, y, 14, tone, 1, .8, 1.02); return
      case 'hatch': this.burst(x, y, .6, 2, STUFF.acid, w, true, .7); return
      case 'chest': for (let k = 0; k < 60; k++) this.p(SHARD, x, y, 5, swing(-6, 6), swing(-6, 6), swing(6, 14), 1.8, .16, .12, 12, .3, GOLD, 2.4, 0, rnd() * .5); return
      case 'strike': this.land(x, y, a, side, id, w); return
      case 'retool': traces.mark(RUNE, x, y, a * 1.4 + .8, AMBER, 7, .8); this.sparks(x, y, 1.4, 12, 6, GOLD, w); return
      case 'sweep': traces.mark(SWEEP, x, y, 58, tone, 2.6, .8); traces.mark(SWEEP, x, y, 30, tone, 1.6, .6); traces.beam(LASER, x, 4, y, x, 40, y, tone, .5, .8, 1.2); return
      case 'march': case 'gate': traces.mark(AURA, x, y, 6, tone, .9, 1, 1.02); if (e.k === 'gate') { works.kickPlace(n); this.p(GLOW, x, y, 2, 0, 0, 0, .5, 3, 4, 0, 0, packed, 1) } return
      case 'capture': column(2.2, 2.4); traces.mark(SHOCK, x, y, 13, tone, .9, 1.4); traces.mark(RUNE, x, y, 7.4, tone, 2, 1.2); works.kickPlace(n); for (let k = 0; k < 34; k++) { const c = rnd() * TAU; this.p(SPARK, x + Math.cos(c) * 5, y + Math.sin(c) * 5, .3, 0, 0, swing(4, 11), swing(.6, 1.4), .07, .03, 0, .6, packed, 2, 4, rnd() * .5) } return
      case 'siteup': column(1.6, 1.8, AMBER); traces.mark(RUNE, x, y, 7, AMBER, 1.8, 1); works.kickPlace(n); return
      case 'sally': traces.mark(AURA, x, y, 9, tone, .8, 1, 1.02); return
      case 'gift':
        works.kickPlace(n)
        if (id === 'pulsar') { column(1.4, 1.2, [.6, 1.4, 2.2]); for (let k = 0; k < 3; k++) traces.mark(SHOCK, x, y, 26 + k * 12, [.5, 1.1, 2], 1.4, .8, 1, 0, 0, k * .22) }
        else if (id === 'nano') { for (let k = 0; k < 40; k++) this.p(GLOW, x, y, 4, swing(-9, 9), swing(-9, 9), swing(-1, 2), swing(1, 2.2), .3, .1, 0, .5, GREEN, 1.3); traces.mark(AURA, x, y, 30, HEALING, 1.6, .8, 1.02) }
        else if (id === 'skygun') { if (works.barrel(n, at)) { this.p(STAR, at[0], at[2], at[1], 0, 0, 0, .25, 5, 1, 0, 0, GOLD, 3); s.light.flare(s.light.time, at[0], at[1], at[2], 22, .3, [4, 3, 1.4]); for (let k = 0; k < 10; k++) this.p(SMOKE, at[0], at[2], at[1], swing(-3, 3), swing(-3, 3), swing(0, 3), swing(1, 2), .8, 2.4, 0, 1.6, STUFF.fire.smoke, .6); s.jolt(.5, x, y) } }
        return
      case 'omen': this.omen(e, w); return
      case 'lit': {
        // The gate opens: a pillar of light that reaches out of the picture, and rings that run over the whole field.
        const c: Rgb = [1.1, 1.5, 2.2]
        s.linger(2.2); s.jolt(1.1, x, y); traces.beam(SUNBEAM, x, 130, y, x, 0, y, c, 7.5, 3.4, 1.5); traces.beam(SUNBEAM, x, 130, y, x, 0, y, [2, 2, 2], 2.4, 3.2, 1.6)
        for (let k = 0; k < 5; k++) traces.mark(SHOCK, x, y, 26 + k * 17, c, 1.8, 1.4, 1, 0, 0, k * .3)
        for (let k = this.many(90, 1); k > 0; k--) { const b = rnd() * TAU, d = swing(1, 9); this.p(k % 3 ? GLOW : PLUS, x + Math.cos(b) * d, y + Math.sin(b) * d, .3, 0, 0, swing(5, 15), swing(1.2, 2.8), .16, .05, 0, .2, WHITE, 2, 0, rnd() * 1.4) }
        return
      }
      case 'crate': this.burst(x, y, 1, 1.6, STUFF.light, w, false, .8); for (let k = 0; k < 24; k++) this.p(SHARD, x, y, 1.4, swing(-5, 5), swing(-5, 5), swing(5, 11), 1.5, .15, .1, 12, .3, GOLD, 2.2); return
      case 'beaten': case 'raid': case 'hunt': case 'tower': return
    }
  }
  /** What a tactic does when it comes down. The blast itself has been told already. */
  private land(x: number, y: number, r: number, side: number, id: string, w: number) {
    const { s } = this, stuff = side < 2 ? this.stuffOf(side) : STUFF.stone
    s.jolt(.18 + r * .05, x, y); this.burst(x, y, .6, Math.max(1.6, r * .8), stuff, w, true, 1.2)
    if (stuff.way === 'light') s.traces.beam(SUNBEAM, x, 60, y, x, 0, y, stuff.light, r * .5, .6, 2)
    if (id === 'erupt') { this.quake(x, y, r, side, -1, w); this.chips(x, y, .4, 40, 11, .24, this.dirt, w) }
  }
  private omen({ x, y, a, b, id }: Fx, w: number) {
    const { traces } = this.s
    if (id === 'belt') { traces.mark(WARN, x, y, a, [1.9, .7, .2], b, 1); return }
    if (id === 'bolt') { for (let k = 0; k < 3; k++) traces.beam(ARC_, x + swing(-5, 5), 44, y + swing(-5, 5), x, 1, y, [1.1, 1.2, 2.4], .5, .25 + k * .1, 2, .8); this.burst(x, y, 2.6, 2, STUFF.void, w, false, 1.2); this.s.light.flare(this.s.light.time, x, 6, y, 34, .3, [2.4, 2.6, 4]) }
  }

  // ---- every frame ------------------------------------------------------------------------------------------------
  /** `share` runs from 0 to 1 between the last two steps, `dt` is the time that has passed on the field. */
  frame(dt: number, share: number) {
    const { battle, s, later } = this, { sparks, traces, bodies, solids } = s, now = sparks.now, time = battle.time - (1 - share) / 30
    for (let k = later.length - 1; k >= 0; k--) if (later[k].at <= now) later.splice(k, 1)[0].run()
    this.shots(dt, share); this.fall(dt, time)
    const { fields } = battle
    // ---- ground that burns or bubbles
    for (const { x, y, r, side, look, born, until } of fields.pools) {
      const age = time - born, left = until - time, grow = Math.min(1, age * 4), power = Math.min(1, Math.max(0, left) * 1.4), w = s.near(x, y); if (!w) continue
      const c: Rgb = look === 'acid' ? [.5, 1.5, .16] : look === 'fire' ? [1.9, .75, .18] : [.5, .6, .4]; traces.ring(look === 'acid' ? ACID : look === 'fire' ? BLAZE : CLOUD, x, y, r * grow * 1.08, c, power, 0, 0, born % 1); void side
      if (look === 'fire') { if (rnd() < dt * r * 6 * w) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .8; this.p(FIRE, x + Math.cos(a) * d, y + Math.sin(a) * d, .1, 0, 0, swing(.8, 2), swing(.5, .9), .16, .5, -1.6, 1, STUFF.fire.mid, 1) } if (rnd() < dt * r * 1.5) this.p(EMBER, x + swing(-r, r) * .7, y + swing(-r, r) * .7, .2, swing(-.4, .4), swing(-.4, .4), swing(1, 3), 1.4, .07, .02, 0, .3, STUFF.fire.hot, 2) }
      else if (look === 'acid' && rnd() < dt * r * 3 * w) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .8; this.p(BUBBLE, x + Math.cos(a) * d, y + Math.sin(a) * d, .1, 0, 0, swing(.2, .9), swing(.5, 1.1), .05, swing(.1, .22), 0, 0, STUFF.acid.hot, 1) }
      else if (look === 'cloud' && rnd() < dt * r * 2.4 * w) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .7; this.p(SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, .4, 0, 0, .3, 1.6, .5, 1.4, 0, .5, STUFF.acid.smoke, .4) }
    }
    // ---- holes in space
    for (const { x, y, r, side, born, until } of fields.holes) {
      const age = time - born, grow = Math.min(1, age * 3) * Math.min(1, Math.max(0, until - time) * 4), v = this.stuffOf(side), pulse = 1 + .06 * Math.sin(now * 17)
      traces.ring(WHIRL, x, y, r * 1.15 * grow, v.light, grow); bodies.put('void', x, 1.5, y, r * .5 * grow * pulse, 1, 0, 0, now * 5, side, 0, 1); this.p(GLOW, x, y, 1.5, 0, 0, 0, .06, r * .7, r * .7, 0, 0, v.mid, .5)
      for (let k = this.many(dt * 90 * grow, 1); k > 0; k--) { const a = rnd() * TAU, d = r * swing(.7, 1.3), f = swing(1.7, 2.6); this.p(k % 3 ? SPARK : CHIP, x + Math.cos(a) * d, y + Math.sin(a) * d, swing(.1, 2.4), -Math.cos(a) * d * f - Math.sin(a) * d * 1.3, -Math.sin(a) * d * f + Math.cos(a) * d * 1.3, swing(-.4, 1), .42, .08, .03, 0, 0, k % 3 ? v.mid : this.dirt, 1.8, k % 3 ? 3 : 0) }
      if (rnd() < dt * 14) traces.beam(ARC_, x + swing(-r, r) * .8, swing(.1, 1), y + swing(-r, r) * .8, x, 1.5, y, v.light, .16, .16, 1.3)
    }
    // ---- fronts that roll over the field
    for (const f of fields.waves) {
      const x = f.x - f.dx * f.speed * (1 - share) / 30, y = f.y - f.dy * f.speed * (1 - share) / 30, fade = Math.min(1, f.left * 1.4) * Math.min(1, (f.far - f.left) * 1.5 + .25), sun = f.look === 'sun', v = this.stuffOf(f.side)
      if (f.look === 'quake') {
        traces.fronts.push(x, y, 0, 1.7, f.dx, f.dy, f.half, 0, ...this.earth, fade, 0, 0, 0, 0)
        for (let k = this.many(dt * f.half * 26, s.near(x, y)); k > 0; k--) { const o = swing(-1, 1) * f.half, px = x - f.dy * o, py = y + f.dx * o; this.p(CHIP, px, py, .1, f.dx * swing(1, 5), f.dy * swing(1, 5), swing(3, 7.5), swing(.6, 1.3), swing(.1, .26), .1, 16, .2, this.dirt) }
        if (rnd() < dt * 9) { const o = swing(-.8, .8) * f.half; traces.mark(CRACKS, x - f.dy * o, y + f.dx * o, swing(1, 2.2), [1.8, .75, .22], 2.6, .9) } s.jolt(.03, x, y)
      } else {
        const c: Rgb = sun ? [2.6, 1.7, .5] : this.hue(f.side, v.light, .2); traces.fronts.push(x, y, 0, sun ? 4.5 : 2.1, f.dx, f.dy, f.half, sun ? 2 : 1, c[0], c[1], c[2], fade, 0, 0, 0, 0)
        if (sun) {
          for (let k = -1; k <= 1; k++) traces.beam(SUNBEAM, x - f.dx * 9 - f.dy * k * f.half * .6, 24, y - f.dy * 9 + f.dx * k * f.half * .6, x - f.dy * k * f.half * .6, .1, y + f.dx * k * f.half * .6, c, .7, .1, .5)
          if (rnd() < dt * 16) { traces.mark(FURROW, x, y, f.half * 1.1, c, 3.4, 1, .55, -f.dy, f.dx); s.scar(SCALD, x, y, f.half * .9, .7) } this.sparks(x + swing(-1, 1) * f.half, y + swing(-1, 1) * f.half, .2, dt * 70, 8, v.hot, 1); s.light.flare(s.light.time, x, 2, y, 11, .12, [c[0] * .8, c[1] * .8, c[2] * .8]); s.jolt(.05, x, y)
        }
        if (rnd() < dt * f.half * 12) { const o = swing(-1, 1) * f.half; this.p(PETAL, x - f.dy * o, y + f.dx * o, swing(.2, 1.6), f.dx * 4, f.dy * 4, swing(.5, 2), .8, .13, .05, 1, 1, v.mid, 1.8) }
      }
    }
    // ---- pillars of rock
    for (const { x, y, r, h, born, until, id } of fields.pillars) {
      const up = Math.min(1, (time - born) * 5), down = Math.min(1, Math.max(0, until - time) * 2.5), k = up * (2 - up) * down
      for (let i = 0; i < 3; i++) { const a = id * 2.4 + i * 2.1, d = i ? r * .55 : 0; solids.put('ridge', 9, stand({ x: x + Math.cos(a) * d, z: y + Math.sin(a) * d, y: (k - 1) * h * 1.25, size: r * (i ? .75 : 1.05), turn: a, side: 2 })) }
    }
    // ---- domes
    for (const d of fields.domes) {
      if (d.back >= 0 || d.hp <= 0) continue
      const hit = this.hits.get(d.id), [r, g, b] = this.tones[d.side] ?? this.tones[2]
      traces.domes.push(d.x, 0, d.y, d.r, r, g, b, d.hp / d.max, hit?.x ?? 0, hit?.z ?? 1, hit?.y ?? 0, hit ? s.light.time - hit.at : 9, time - d.born, 0, 1, .82)
    }
    if (this.hits.size > 60) for (const id of this.hits.keys()) if (!fields.domes.some(d => d.id === id)) this.hits.delete(id)
    this.people(dt, time, share)
  }
  private get earth(): [number, number, number] { const v = this.dirt; return [((v >> 16) / 255) ** 2.2, ((v >> 8 & 255) / 255) ** 2.2, ((v & 255) / 255) ** 2.2] }

  /** Everything that is in the air. */
  private shots(dt: number, share: number) {
    const { battle: { shots, time }, s: { traces, bodies, near } } = this, { bolts } = traces
    let smoky = 0
    for (let n = 0; n < shots.top; n++) if (shots.alive[n] && styleOf(shots.arm[n]).trail) smoky++
    // Where everything smokes, everybody smokes a little less.
    const thick = Math.min(1, 170 / Math.max(1, smoky))
    for (let n = 0; n < shots.top; n++) {
      if (!shots.alive[n]) continue
      const st = styleOf(shots.arm[n]), x = shots.px[n] + (shots.x[n] - shots.px[n]) * share, y = shots.py[n] + (shots.y[n] - shots.py[n]) * share, z = shots.pz[n] + (shots.z[n] - shots.pz[n]) * share, vx = shots.vx[n], vy = shots.vy[n], vz = shots.vz[n], v = hyp3(vx, vy, vz) || 1, wx = vx / v, wy = vy / v, wz = vz / v, side = shots.side[n]
      const age = time - shots.born[n], w = this.s.near(x, y); if (!w) continue
      const grade = 1 + shots.grade[n] * .12, t = this.tones[side] ?? this.tones[2], c = st.hue, k = st.tint, long = Math.min(st.long * grade, v * Math.max(.02, age))
      bolts.push(x, z, y, long, wx, wz, wy, st.wide * grade, c[0] + (t[0] * 1.6 - c[0]) * k, c[1] + (t[1] * 1.6 - c[1]) * k, c[2] + (t[2] * 1.6 - c[2]) * k, st.streak, st.core, n * .137 % 1, age, st.power)
      if (st.body) bodies.put(st.body, x, z, y, st.size * grade, wx, wz, wy, age * st.spin + n, side, st.mode, n % 64)
      if (st.trail && dt) this.trail(st.trail, x, y, z, vx, vy, vz, dt, w * thick, st)
    }
  }
  private trail(kind: NonNullable<ReturnType<typeof styleOf>['trail']>, x: number, y: number, z: number, vx: number, vy: number, vz: number, dt: number, w: number, { stuff }: ReturnType<typeof styleOf>) {
    const back = rnd() * dt, px = x - vx * back, py = y - vy * back, pz = z - vz * back
    if (kind === 'smoke') { if (rnd() < dt * 46 * w) this.p(SMOKE, px, py, pz, swing(-.3, .3), swing(-.3, .3), swing(0, .5), swing(.5, 1.1), .12, .42, 0, .5, stuff.smoke, .5); if (rnd() < dt * 40 * w) this.p(GLOW, px, py, pz, 0, 0, 0, .16, .24, .06, 0, 0, stuff.mid, 1.6) }
    else if (kind === 'fire') { if (rnd() < dt * 40 * w) this.p(FIRE, px, py, pz, swing(-.4, .4), swing(-.4, .4), swing(0, .8), swing(.3, .6), .2, .4, -1, 1, stuff.mid, 1); if (rnd() < dt * 22 * w) this.p(EMBER, px, py, pz, swing(-1, 1), swing(-1, 1), swing(0, 1), .6, .07, .02, 4, .5, stuff.hot, 1.8) }
    else if (kind === 'acid') { if (rnd() < dt * 30 * w) this.p(DROP, px, py, pz, swing(-.6, .6), swing(-.6, .6), 0, .5, .09, .04, 9, .3, stuff.mid, 1.1, .8) }
    else if (kind === 'dust') { if (rnd() < dt * 26 * w) this.p(SMOKE, px, py, pz, 0, 0, .2, swing(.4, .8), .14, .45, 0, .5, stuff.smoke, .4) }
    else if (kind === 'light') { if (rnd() < dt * 30 * w) this.p(GLOW, px, py, pz, swing(-.4, .4), swing(-.4, .4), swing(-.2, .4), swing(.25, .6), .16, .03, 0, .5, stuff.mid, 1.2) }
    else if (kind === 'void') { if (rnd() < dt * 26 * w) this.p(SMOKE, px, py, pz, 0, 0, .1, swing(.3, .7), .16, .36, 0, .5, stuff.dark, .5); if (rnd() < dt * 12 * w) this.p(CRACKLE, px, py, pz, 0, 0, 0, .12, .34, .4, 0, 0, stuff.mid, 1.3) }
    else if (rnd() < dt * 60 * w) this.p(EMBER, px, py, pz, swing(-.8, .8), swing(-.8, .8), swing(-.4, .8), swing(.3, .8), .1, .02, 1, .6, stuff.hot, 1.9)
  }
  /** Shells from orbit, pods, meteors: they can be seen coming. */
  private fall(dt: number, time: number) {
    const { s, battle } = this
    for (const f of battle.falling) {
      const left = f.at - time; if (left > 1.3) continue
      const belt = f.id === 'belt', stuff = f.side === 2 ? STUFF.stone : this.stuffOf(f.side), k = Math.max(0, left), high = k * 46, x = f.x - k * 13, y = f.y - k * 7, big = f.troops ? 2 : Math.max(1, Math.min(2.6, f.r * .55))
      if (!belt) s.traces.ring(WARN, f.x, f.y, f.r, this.hue(f.side, stuff.light, .5, .9), 1, 0, 0, .5)
      if (high > 60) continue
      const l = hyp3(13, 46, 7), wx = 13 / l, wz = -46 / l, wy = 7 / l
      if (stuff.way !== 'light' || f.troops) s.bodies.put(f.troops ? stuff.way === 'stone' ? 'boulder' : stuff.way === 'light' ? 'dawn' : 'shell' : stuff.way === 'stone' ? 'boulder' : stuff.way === 'acid' ? 'magma' : stuff.way === 'void' ? 'nail' : 'shell', x, high + .5, y, big * (stuff.way === 'void' ? 2.4 : 1.2), wx, wz, wy, time * 5, f.side, stuff.way === 'stone' ? 1 : 0, f.at % 7)
      const c = this.hue(f.side, stuff.light, .15); s.traces.bolts.push(x, high + .5, y, 7 * big, wx, wz, wy, .7 * big, c[0], c[1], c[2], 2, .8, f.at % 1, 1, 1.5)
      if (dt) for (let n = this.many(dt * 60, s.near(f.x, f.y)); n > 0; n--) { this.p(stuff.way === 'acid' ? DROP : FIRE, x + swing(-.3, .3), y + swing(-.3, .3), high + 1, swing(-1, 1), swing(-1, 1), swing(0, 5), swing(.4, .8), .4 * big, .8 * big, 0, 1, stuff.mid, 1); if (n % 2) this.p(SMOKE, x, y, high + 1.5, swing(-1, 1), swing(-1, 1), 3, 1.2, .5 * big, 1.3 * big, 0, 1, stuff.smoke, .5) }
    }
  }
  /** What goes on around soldiers: flames, venom, frozen time, dizzy stars, trails of those who rush. */
  private people(dt: number, time: number, share: number) {
    const { battle: { crowd, sides }, s } = this, { skins } = s.traces, wild = sides.map(o => time < o.frenzyUntil || time < o.pulseUntil)
    this.alight.fill(0)
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING) continue
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share, w = s.near(x, y); if (!w) continue
      const type = crowd.type[i], z = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share, h = HEIGHT[type], r = RADIUS[type], side = crowd.side[i], act = crowd.act[i], t = this.tones[side]
      // The skin of light shows where it has been struck.
      const hit = time - crowd.haloAt[i]; if (crowd.haloMax[i] && hit < .45 && crowd.halo[i] > 0) skins.push(x, z + h * .5, y, Math.max(r * 1.35, h * .62), t[0], t[1], t[2], crowd.halo[i] / crowd.haloMax[i], -crowd.joltX[i], .25, -crowd.joltY[i], hit, 9, 1, 1.1, 1)
      if (crowd.frozen[i] > time) skins.push(x, z + h * .5, y, Math.max(r * 1.5, h * .7), .75, .6, 1.9, 1, 0, 1, 0, .25, 9, 1, .9, 1)
      if (!dt) continue
      if (crowd.burnUntil[i] > time && rnd() < dt * 9 * w) this.p(FIRE, x + swing(-r, r) * .7, y + swing(-r, r) * .7, z + rnd() * h * .8, 0, 0, swing(.8, 2), swing(.35, .7), .16 + r * .1, .3 + r * .3, -1.5, .6, STUFF.fire.mid, 1)
      if (crowd.venom[i] && rnd() < dt * 3.5 * w) this.p(BUBBLE, x + swing(-r, r), y + swing(-r, r), z + rnd() * h, 0, 0, swing(.4, 1), swing(.5, .9), .04, .11, 0, 0, STUFF.acid.hot, 1)
      if (act === STUN) { const a = now2(s) * 5 + i; for (let k = 0; k < 2; k++) if (rnd() < dt * 14 * w) this.p(STAR, x + Math.cos(a + k * Math.PI) * (r + .12), y + Math.sin(a + k * Math.PI) * (r + .12), z + h + .18, 0, 0, 0, .22, .13, .05, 0, 0, GOLD, 1.8) }
      else if (act === RUSH && rnd() < dt * 26 * w) { this.p(DUST, x, y, .1, -crowd.vx[i] * .2, -crowd.vy[i] * .2, swing(.3, 1), swing(.4, .8), .2 + r * .2, .6 + r * .5, 0, 2, this.dirt, .55); if (rnd() < .5) this.p(SPARK, x + swing(-r, r), y + swing(-r, r), swing(.2, h), -crowd.vx[i] * .6, -crowd.vy[i] * .6, 0, .2, .04, .02, 0, 0, this.packed[side], 1.1, 6) }
      else if (act === FLY && hyp(crowd.kx[i], crowd.ky[i]) > 5 && rnd() < dt * 16 * w) this.p(SMOKE, x, y, z + h * .4, 0, 0, 0, swing(.3, .5), .14, .34, 0, 0, this.dirt, .35)
      else if (act === DIG) { if (rnd() < dt * 30 * w) this.p(CHIP, x + swing(-r, r), y + swing(-r, r), .1, swing(-1, 1), swing(-1, 1), swing(1.6, 4), .8, .12, .1, 14, .2, this.dirt); if (rnd() < dt * 20 * w) this.p(DUST, x, y, .1, 0, 0, .5, .7, .35, .9, 0, 1, this.dirt, .6) }
      if (side < 2 && wild[side] && rnd() < dt * 1.6 * w) this.p(EMBER, x + swing(-r, r), y + swing(-r, r), z + rnd() * h, 0, 0, swing(1, 2.4), .7, .07, .02, 0, 0, this.stuffOf(side).hot, 2)
      if (crowd.slowUntil[i] > time && rnd() < dt * 2.4 * w) this.p(GLOW, x + swing(-r, r), y + swing(-r, r), swing(0, h), 0, 0, -.3, .7, .1, .04, 0, 0, BLUE, 1)
      if (crowd.turnedUntil[i] > time && rnd() < dt * 5 * w) this.p(CRACKLE, x + swing(-r, r), y + swing(-r, r), z + rnd() * h, 0, 0, 0, .16, .3, .36, 0, 0, VIOLET, 1.4)
    }
  }
  /** Smoke and flames from buildings that are about to fall. */
  ail(dt: number) {
    for (const [o, { stand: { wear, gone }, tall }] of this.s.works.ailing()) {
      const w = this.s.near(o.x, o.y), hot = gone > 0 ? Math.max(0, 1 - gone / 9) : (wear - .3) / .7, stuff = o.side < 2 ? this.stuffOf(o.side) : STUFF.fire; if (!w) continue
      if (rnd() < dt * (1.5 + hot * 6) * w) this.p(SMOKE, o.x + swing(-1, 1) * o.r * .6, o.y + swing(-1, 1) * o.r * .6, gone > 0 ? .4 : tall * swing(.3, .8), .5, .3, swing(1.2, 2.6), swing(1.4, 2.8), .4, swing(1, 1.9), -.3, .5, stuff.way === 'light' ? STUFF.fire.smoke : stuff.smoke, .5)
      if (hot > .35 && rnd() < dt * hot * 9 * w) this.p(FIRE, o.x + swing(-1, 1) * o.r * .7, o.y + swing(-1, 1) * o.r * .7, gone > 0 ? .2 : tall * swing(.1, .6), 0, 0, swing(1, 2.6), swing(.5, 1), .25, .7, -1.4, .7, stuff.way === 'acid' ? STUFF.fire.mid : stuff.mid, 1)
      if (hot > .5 && rnd() < dt * 5 * w) this.p(EMBER, o.x + swing(-1, 1) * o.r, o.y + swing(-1, 1) * o.r, swing(.3, tall * .8), swing(-.6, .6), swing(-.6, .6), swing(1.4, 3.6), swing(1, 2), .08, .02, 0, .2, STUFF.fire.hot, 2)
    }
  }
}
const now2 = (s: Stage) => s.sparks.now
export type { Side }
