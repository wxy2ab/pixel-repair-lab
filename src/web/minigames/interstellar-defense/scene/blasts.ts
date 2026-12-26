// What blows up, and how. Every matter has an explosion of its own: fire turns to smoke, slime splashes up in a crown, rock flies apart over glowing cracks, light
// opens in rings, shadow falls in on itself first. Small ones are a crack and a puff; great ones throw smoking pieces and leave a column that drifts away.
import type { Stage } from './arms'
import { BUBBLE, CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, FLAME, GLOW, HOOP, pack, PETAL, RIPPLE, SHARD, SMOKE, SPARK, SPLINT, STAR, WISP } from './sparks'
import type { Stuff } from './stuff'
import { CRACKS, HEAT, PUDDLE, RIPPLES, ROSETTE, SHADE, SHOCK, SUNBEAM } from './traces'

export const CRATER = 1, SOOT = 0, SLIME = 2, GOUGE = 3, SCALD = 4
export const DUSTY = pack([.62, .57, .52]), WHITE = pack([1, .98, .94])
export const rnd = Math.random, TAU = Math.PI * 2, swing = (from: number, to: number) => from + (to - from) * rnd()
/** Every next one goes this much further round, so that a handful of them never clump. */
const GOLDEN = 2.399
/** Dust in the air is paler than the ground it comes from, or nobody would see it above that ground. */
const paler = (tone: number) => { const mix = (v: number, light: number) => Math.round(v + (light - v) * .5); return mix(tone >> 16 & 255, 206) * 65536 + mix(tone >> 8 & 255, 196) * 256 + mix(tone & 255, 184) }

export class Blasts {
  private soil = DUSTY; protected pale = paler(DUSTY)
  /** For whoever cannot bear flashes: there are none, and what glows in their place glows less. */
  calm = false
  /** What the land is dusted with. */
  get dirt() { return this.soil }
  set dirt(tone: number) { this.soil = tone; this.pale = paler(tone) }
  protected later: { at: number; run: () => void }[] = []
  constructor(protected readonly s: Stage) {}

  // ---- small tools: x and y on the field, z up ----------------------------------------------------------
  protected p(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, g: number, drag: number, tone: number, power = 1, stretch = 0, late = 0) { if (this.calm) { if (shape === STAR && life < .25) return; if (shape === FIRE || shape === GLOW || shape === RIPPLE) power *= .6 } this.s.sparks.add(shape, x, z, y, vx, vz, vy, life, from, to, g, drag, tone, power, stretch, late) }
  protected after(seconds: number, run: () => void) { this.later.push({ at: this.s.sparks.now + seconds, run }) }
  protected many(n: number, w: number) { return this.s.sparks.some(n * w) }
  /** Does something as if it mattered so much, from 0 to 1. */
  protected weighing(weight: number, run: () => void) { const { sparks } = this.s, before = sparks.weight; sparks.weight = weight; run(); sparks.weight = before }
  /** Dust that spreads over the ground, close to it. */
  dust(x: number, y: number, r: number, n: number, w: number, tone = this.pale, life = .9, late = 0) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = r * swing(1.8, 3.2); this.p(DUST, x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3, .12, Math.cos(a) * v, Math.sin(a) * v, swing(.1, .7), life * swing(.7, 1.3), r * .12 + .12, r * swing(.3, .5) + .3, 0, 3.4, tone, .62, 0, late) }
  }
  chips(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, up = 1, glow = 1) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, s = v * swing(.3, 1); this.p(CHIP, x, y, z, Math.cos(a) * s, Math.sin(a) * s, v * swing(.4, 1.3) * up, swing(1.1, 2.4), size * swing(.5, 1.3), size * .7, 17, .3, tone, glow) }
  }
  /** Long splinters of whatever breaks: ice, crystal, horn, plates. */
  splints(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, dx = 0, dy = 0, glow = 1) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, s = v * swing(.35, 1); this.p(SPLINT, x, y, z, Math.cos(a) * s + dx * v, Math.sin(a) * s + dy * v, v * swing(.4, 1.2), swing(1, 2.2), size * swing(.6, 1.4), size * .6, 16, .3, tone, glow) }
  }
  sparks(x: number, y: number, z: number, n: number, v: number, tone: number, w: number, dx = 0, dy = 0, wide = 1, long = 3) {
    for (let k = this.many(n * (this.calm ? .6 : 1), w); k > 0; k--) { const a = rnd() * TAU, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u), f = v * swing(.35, 1); this.p(SPARK, x, y, z, (Math.cos(a) * s * wide + dx) * f, (Math.sin(a) * s * wide + dy) * f, (Math.abs(u) * wide + .25) * f, swing(.16, .5), .042, .016, 13, 1.6, tone, 2.1, long) }
  }
  drops(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, dx = 0, dy = 0) {
    for (let k = this.many(n, w); k > 0; k--) { const a = rnd() * TAU, s = v * swing(.2, 1); this.p(DROP, x, y, z, Math.cos(a) * s + dx * v * .6, Math.sin(a) * s + dy * v * .6, v * swing(.4, 1.2), swing(.35, .8), size * swing(.5, 1.2), size * .3, 14, .4, tone, 1, .8) }
  }
  /** Flakes of light that rise and sink. */
  motes(x: number, y: number, z: number, n: number, v: number, tone: number, w: number, up = 1, life = 1) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, s = v * swing(.3, 1); this.p(PETAL, x, y, z, Math.cos(a) * s, Math.sin(a) * s, up * swing(.5, 2.4), life * swing(.7, 1.4), .1, .04, 1.6, 2, tone, 1.25) }
  }
  /** Shards of energy that fly out. */
  shards(x: number, y: number, z: number, n: number, v: number, size: number, tone: number, w: number, dx = 0, dy = 0) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, s = v * swing(.4, 1); this.p(SHARD, x, y, z, Math.cos(a) * s + dx * v, Math.sin(a) * s + dy * v, v * swing(.1, .8), swing(.3, .8), size * swing(.6, 1.2), size * .4, 10, 1.1, tone, 1.5) }
  }
  /** A cloud that hangs over a spot. */
  mist(x: number, y: number, z: number, r: number, n: number, tone: number, w: number, power = .4, life = 1, up = .4) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = r * swing(.5, 1.5); this.p(SMOKE, x + Math.cos(a) * r * .2, y + Math.sin(a) * r * .2, z, Math.cos(a) * v, Math.sin(a) * v, up * swing(.5, 1.6), life * swing(.7, 1.3), r * .2, r * swing(.42, .66), 0, 2.2, tone, power) }
  }
  /** A piece of a trail: from here back along the way for so many seconds. */
  protected wisp(x: number, y: number, z: number, vx: number, vy: number, vz: number, seconds: number, life: number, from: number, to: number, tone: number, power: number, heat = 0, late = 0) { const h = seconds / 2; this.p(WISP, x - vx * h, y - vy * h, z - vz * h, vx * h, vy * h, vz * h, life, from, to, 0, 0, tone, power, heat, late) }
  /** Smoke that goes on rising from one spot for some seconds. The wind takes it along. */
  column(x: number, y: number, r: number, tone: number, seconds: number, share: number, heat = .8) {
    const n = Math.round((3 + r * 1.3) * Math.max(1, seconds / 1.5) * Math.min(1.2, this.s.sparks.rich))
    for (let k = 0; k < n; k++) this.p(SMOKE, x + swing(-.14, .14) * r, y + swing(-.14, .14) * r, .3, swing(-.25, .25), swing(-.25, .25), swing(1.7, 2.5) * (1 - k / n * .4), swing(2, 3.1) * (.7 + Math.sqrt(r) * .22), r * .14, r * swing(.26, .38) * share, -.1, .3, tone, .66, k < 3 ? heat : 0, .12 + k * seconds / n)
  }
  /** Pieces that fly in a high arc and draw a thread of smoke behind them. Where they will be is known beforehand, so the thread is written down at once. */
  private fragments(x: number, y: number, r: number, n: number, { bits, smoke, mid }: Stuff, w: number, thread: boolean) {
    for (let k = this.many(n, w), a0 = rnd() * TAU; k > 0; k--) {
      const a = a0 + k * GOLDEN, out = swing(2.6, 4.6) + r * .9, up = swing(4.5, 7) + r * .7, vx = Math.cos(a) * out, vy = Math.sin(a) * out, flight = up / 6, size = .1 + r * .025
      this.p(CHIP, x, y, .4, vx, vy, up, flight + swing(.7, 1.4), size, size * .8, 12, 0, bits, 1.6); this.p(EMBER, x, y, .4, vx, vy, up, flight * .9, size * .9, size * .3, 12, 0, mid, 1.5)
      if (thread) for (let j = 1; j < 8; j++) { const step = flight / 8.5, t = step * j; this.wisp(x + vx * t, y + vy * t, .4 + up * t - 6 * t * t, vx, vy, up - 12 * (t - step / 2), step, swing(.7, 1.1), .05 + r * .012, .14 + r * .04, smoke, .8 * (1 - j / 10), j < 4 ? .9 : 0, t) }
    }
  }
  /** Light that is there for an instant: on the ground, on whoever stands near, and as a small burst in the middle. */
  protected flash(x: number, y: number, z: number, r: number, { hot, mid, light }: Stuff, share: number, power = 1) {
    const { s } = this, f = (this.calm ? .3 : .5) * power
    s.light.flare(s.light.time, x, Math.max(1, z + .5), y, 3 + r * 3, .12 + r * .035, [light[0] * f, light[1] * f, light[2] * f])
    if (!share) return
    this.p(STAR, x, y, z + .2, 0, 0, 0, .07 + r * .01, r * .62 * share, r * .3 * share, 0, 0, hot, 1.9 * power)
    this.p(GLOW, x, y, z + .2, 0, 0, 0, .14 + r * .02, r * .8 * share, r * .45 * share, 0, 0, mid, .85 * power)
  }

  /** An explosion, `r` metres to its edge. */
  burst(x: number, y: number, z: number, r: number, stuff: Stuff, w: number, grounded = z < r * .8, power = 1, weight = Math.min(1, .28 + r * .17)) {
    const { s } = this, { sparks, traces } = s, { way, light, bits } = stuff, before = sparks.weight, wide = way === 'fire' ? .52 : way === 'stone' ? .42 : way === 'acid' || way === 'void' ? .26 : .34
    // It asks for its light and its smoke as a whole: whoever comes into a thick fight late gets a smaller flame, and the smoke goes first.
    sparks.weight = weight; const share = sparks.shines(x, z, y, r * wide, .3 + r * .05, weight), veil = sparks.veil(x, z, y, r * .72, .7 + r * .22, weight); sparks.paid = true
    this.flash(x, y, z, r, stuff, way === 'acid' ? share * .55 : way === 'void' ? 0 : share, power)
    if (way === 'fire') this.fireball(x, y, z, r, stuff, w, grounded, share, veil)
    else if (way === 'stone') this.rubble(x, y, z, r, stuff, w, grounded, share, veil)
    else if (way === 'acid') this.splash(x, y, z, r, stuff, w, grounded, veil)
    else if (way === 'void') this.collapse(x, y, z, r, stuff, w, grounded, veil)
    else if (way === 'steel') this.shatter(x, y, z, r, stuff, w, grounded, share, veil)
    else this.dawn(x, y, z, r, stuff, w, grounded, share)
    if (grounded) {
      if (way !== 'acid') { traces.mark(SHOCK, x, y, r * 1.7, [light[0] * .5, light[1] * .5, light[2] * .5], .3 + r * .055, power * .85); this.dust(x, y, r, 3 + r * 3, w, this.pale, .8 + r * .1) }
      if (r > .7) s.scar(way === 'acid' ? SLIME : way === 'light' || way === 'relic' ? SCALD : r > 1.6 ? CRATER : SOOT, x, y, r * swing(.8, 1.05), way === 'light' || way === 'relic' ? .5 : way === 'acid' ? .7 : .8)
      if (way !== 'light' && way !== 'relic') this.chips(x, y, .3, 1.5 + r * 2, 4 + r * 1.7, .08 + r * .022, way === 'steel' ? bits : this.dirt, w)
    }
    sparks.paid = false; sparks.weight = before
    s.jolt(.05 * r * r * power, x, y)
  }
  /** Fire: a ball that is torn open and turns to smoke. */
  private fireball(x: number, y: number, z: number, r: number, stuff: Stuff, w: number, grounded: boolean, share: number, veil: number) {
    const { s: { traces } } = this, { mid, hot, smoke, light } = stuff, big = Math.sqrt(r), q = r * share
    if (q) for (let k = this.many(3 + r * 3, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, u = k * .618 % 1, v = q * swing(1, 3.4); this.p(FIRE, x + Math.cos(a) * q * .12, y + Math.sin(a) * q * .12, z + .15 + u * q * .2, Math.cos(a) * v * (1 - u * .45), Math.sin(a) * v * (1 - u * .45), v * u * .95, swing(.28, .55) * (.7 + big * .2), q * .18, q * swing(.32, .52), -1.4, 3.8, mid, 1) }
    if (veil) for (let k = this.many(1.5 + r * 1.5, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = r * swing(.5, 1.6); this.p(SMOKE, x, y, z + r * .2, Math.cos(a) * v, Math.sin(a) * v, r * swing(.4, 1.3), swing(.8, 1.5) * (.75 + big * .22), r * .22, r * swing(.48, .8) * veil, -.4, 2.1, smoke, .46, .9, swing(.04, .16)) }
    this.sparks(x, y, z + .2, 3 + r * 3, 6 + r * 3.4, hot, w)
    if (r > 1.6) { this.fragments(x, y, r, .6 + r * .9, stuff, w, r > 2.2 && veil > .5); for (let k = this.many(r * 2.2, w); k > 0; k--) this.p(EMBER, x + swing(-.5, .5) * r, y + swing(-.5, .5) * r, .3, swing(-.7, .7), swing(-.7, .7), swing(1, 3.6), swing(.8, 2), .055, .02, 0, .5, hot, 1.5, 0, swing(.1, .5)) }
    if (grounded && r > 1.2) traces.mark(HEAT, x, y, r * .8, [light[0] * .8, light[1] * .8, light[2] * .8], 2 + r * .7, .9)
    if (grounded && r > 2.4) { if (veil > .4) this.column(x, y, r, smoke, 1 + r * .3, veil); this.dust(x, y, r * 1.5, 3 + r * 2, w, this.pale, 1.3, .12) }
  }
  /** Stone: more rock than flame. Lumps fly, dust stands, and the cracks glow for a while. */
  private rubble(x: number, y: number, z: number, r: number, stuff: Stuff, w: number, grounded: boolean, share: number, veil: number) {
    const { s: { traces } } = this, { mid, hot, smoke, bits, light } = stuff, q = r * share
    if (q) for (let k = this.many(2 + r * 1.5, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = q * swing(.8, 2.6); this.p(FIRE, x, y, z + .15, Math.cos(a) * v, Math.sin(a) * v, q * swing(.3, 1.6), swing(.26, .5) * (.75 + Math.sqrt(r) * .15), q * .16, q * swing(.24, .4), -1, 3.6, mid, .95) }
    if (veil) for (let k = this.many(2 + r * 1.6, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = r * swing(.8, 2.2); this.p(SMOKE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, r * swing(.2, 1), swing(.8, 1.5) * (.75 + Math.sqrt(r) * .2), r * .2, r * swing(.42, .7) * veil, .3, 2.4, smoke, .5, .5, swing(0, .08)) }
    this.chips(x, y, z + .3, 3 + r * 3, 4.4 + r * 1.8, .1 + r * .04, bits, w, 1.1, 1.2); this.sparks(x, y, z + .2, 2 + r * 2, 6 + r * 3, hot, w)
    if (r > 1.6) { this.fragments(x, y, r, .8 + r, stuff, w, r > 2.6 && veil > .5); if (grounded) { traces.mark(CRACKS, x, y, r * 1.15, [light[0] * .7, light[1] * .7, light[2] * .7], 3.6, .9); traces.mark(HEAT, x, y, r * .85, light, 2.6 + r * .7, .9) } }
    if (grounded && r > 2.8) { if (veil > .4) this.column(x, y, r * .9, smoke, 1.2, veil, .4); this.dust(x, y, r * 1.6, 3 + r * 2, w, this.pale, 1.4, .1) }
  }
  /** Slime: a crown of drops, a low mist and a puddle that dries. It hardly shines. */
  private splash(x: number, y: number, z: number, r: number, { mid, hot, smoke, light }: Stuff, w: number, grounded: boolean, veil: number) {
    const n = this.many(8 + r * 6, w), a0 = rnd() * TAU, out = 1.8 + r * 1.35, up = 3.2 + r * 1.1
    for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU + swing(-.1, .1), f = swing(.8, 1.12), size = (.05 + r * .012) * swing(.5, 1.3); this.p(DROP, x + Math.cos(a) * r * .22, y + Math.sin(a) * r * .22, z + .1, Math.cos(a) * out * f, Math.sin(a) * out * f, up * f, swing(.5, .9), size, size * .5, 13, .2, k % 4 ? mid : hot, 1, 1.8) }
    this.drops(x, y, z + .2, 4 + r * 3.5, 2.4 + r, .045 + r * .01, mid, w)
    if (veil) for (let k = this.many(1.5 + r * 1.2, w), a1 = rnd() * TAU; k > 0; k--) { const a = a1 + k * GOLDEN, v = r * swing(.7, 1.9); this.p(SMOKE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(.2, .9), swing(.6, 1.1), r * .16, r * swing(.38, .56) * veil, 0, 2.6, smoke, .3) }
    if (!grounded) return
    this.s.traces.mark(PUDDLE, x, y, r * 1.15, light, 5 + r, 1); this.s.traces.mark(RIPPLES, x, y, r * 1.3, [light[0] * .5, light[1] * .5, light[2] * .5], .5, .6)
    for (let k = this.many(3 + r * 2, w); k > 0; k--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .75; this.p(BUBBLE, x + Math.cos(a) * d, y + Math.sin(a) * d, .06, 0, 0, swing(.05, .4), swing(.4, 1), .04, swing(.08, .2), 0, 0, mid, 1, 0, swing(.1, 1.5)) }
  }
  /** Shadow: everything is sucked in, and only then thrown out. */
  private collapse(x: number, y: number, z: number, r: number, { mid, hot, dark, smoke, light }: Stuff, w: number, grounded: boolean, veil: number) {
    const { s: { traces } } = this
    const up = Math.min(1.7, r * .8); this.p(HOOP, x, y, Math.max(z, up), 0, 0, 0, .2, up * 1.1, up * .1, 0, 0, mid, 1.5); if (grounded && r > 1.6) this.ripple(x, y, .06, 0, 0, 1, r * 1.2, mid, .9, .3)
    for (let k = this.many(5 + r * 4, w); k > 0; k--) { const a = rnd() * TAU, d = r * swing(.8, 1.4), t = swing(.14, .22); this.p(SPARK, x + Math.cos(a) * d, y + Math.sin(a) * d, z + swing(0, .8) * r, -Math.cos(a) * d / t, -Math.sin(a) * d / t, 0, t, .035, .02, 0, 0, hot, 1.4, 3) }
    if (veil) for (let k = this.many(3 + r * 2, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, v = r * swing(1.2, 3); this.p(SMOKE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, r * swing(0, .7), swing(.45, .9) * (.8 + r * .06), r * .24, r * swing(.36, .6) * veil, 0, 3, smoke, .72, 0, .15) }
    this.shards(x, y, z + .3, 3 + r * 3, 5 + r * 1.6, .12, mid, w)
    for (let k = this.many(.6 + r * .4, w); k > 0; k--) this.p(CRACKLE, x + swing(-.3, .3) * r, y + swing(-.3, .3) * r, z + swing(.2, .5) * r, 0, 0, 0, .32, r * .34, r * .42, 0, 0, hot, 1.2, 0, swing(.12, .2))
    if (grounded) { traces.mark(SHADE, x, y, r * 1.05, light, 1.5 + r * .15, 0, .1); if (r > 1.6) traces.mark(CRACKS, x, y, r, [light[0] * .5, light[1] * .5, light[2] * .5], 3, .8) } void dark
  }
  /** Steel: a hard crack, sparks in all directions, a thin ring of smoke. */
  private shatter(x: number, y: number, z: number, r: number, { hot, mid, bits, smoke }: Stuff, w: number, grounded: boolean, share: number, veil: number) {
    this.sparks(x, y, z + .2, 6 + r * 4.5, 8 + r * 3.4, hot, w, 0, 0, 1, 4); this.splints(x, y, z + .3, 2 + r * 2, 4 + r * 1.6, .13 + r * .03, bits, w, 0, 0, 1.3)
    if (share) for (let k = this.many(1 + r * .9, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(.6, 2); this.p(FIRE, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, r * swing(.2, 1), swing(.18, .34), r * .14, r * swing(.2, .34) * share, -1, 3.4, mid, .9) }
    if (veil) this.mist(x, y, z + .2, r, 1 + r * 1.2, smoke, w, .4, .9, .6 + r * .2)
    if (grounded && r > 1.6) this.fragments(x, y, r, r * .8, { bits, smoke, mid } as Stuff, w, r > 2.6 && veil > .5)
  }
  /** Light: rings open on the ground and flakes of it rise. What the old ones built breaks in the same way, in their colour and with splinters. */
  private dawn(x: number, y: number, z: number, r: number, { way, hot, mid, light, bits }: Stuff, w: number, grounded: boolean, share: number) {
    const up = Math.min(1.7, r * .8); this.p(HOOP, x, y, Math.max(z, up), 0, 0, 0, .3, up * .3, up * 1.15, 0, 0, mid, 1.2)
    this.motes(x, y, z + .2, 5 + r * 3.4, r * 2.4, mid, w, 1.6, .9); this.sparks(x, y, z + .2, 2 + r * 2, 5 + r * 3, hot, w)
    if (way === 'relic') this.splints(x, y, z + .3, 2 + r * 1.6, 4 + r, .14, bits, w)
    if (share) for (let k = this.many(1 + r * 1.2, w); k > 0; k--) { const a = rnd() * TAU, v = r * swing(1, 2.6); this.p(GLOW, x, y, z + .2, Math.cos(a) * v, Math.sin(a) * v, swing(.3, 1.8), swing(.2, .42), r * .22 * share, r * .06, 0, 3, hot, 1) }
    if (grounded) this.s.traces.mark(RIPPLES, x, y, r * 1.5, [light[0] * .8, light[1] * .8, light[2] * .8], .7 + r * .08, .9)
    // The great ones are a small sunrise: a shaft of light, a flower that opens on the ground, and a wreath of flakes that hangs in the air for a while.
    if (grounded && r > 2.4) {
      this.s.traces.beam(SUNBEAM, x, 10 + r * 3, y, x, 0, y, light, r * .13, .4, this.calm ? .45 : .9); this.s.traces.mark(ROSETTE, x, y, r * .95, [light[0] * .75, light[1] * .75, light[2] * .75], 1.3 + r * .12, .8, .16)
      for (let k = this.many(6 + r * 3, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * GOLDEN, d = r * swing(.45, .75); this.p(PETAL, x + Math.cos(a) * d, y + Math.sin(a) * d, .2, 0, 0, swing(1.6, 3), swing(1.4, 2.6), .13, .05, .9, .6, mid, 1.3, 0, swing(0, .25)) }
    }
  }
  /** Tongues of fire on something that burns. */
  flames(x: number, y: number, z: number, r: number, n: number, size: number, tone: number, w: number) { for (let k = this.many(n, w); k > 0; k--) this.p(FLAME, x + swing(-r, r), y + swing(-r, r), z, 0, 0, .25, swing(.4, .8), size * swing(.6, 1), size * swing(.8, 1.25), 0, 0, tone, .95) }
  /** Rings that run over a surface from where it has been struck; it faces the way (dx, dy, dz). */
  ripple(x: number, y: number, z: number, dx: number, dy: number, dz: number, r: number, tone: number, power = 1.1, life = .34) { this.p(RIPPLE, x, y, z, dx, dy, dz, life, r, r, 0, 0, tone, power) }
}
