// The vocabulary of the battle: blasts, slashes, lightning, frost, fire, dust. Everything that happens is told in these words, so that
// a mage's fire and a dragon's fire are made of the same stuff and only differ in how much of it there is.
import type { Scene } from '@babylonjs/core/scene'
import { BLAST, BLAZE, Domes, FENCE, FIREBALL, FROSTED, GLOBE, HALO, HUSH, PILLAR, SPIN, TWISTER, WAVE } from './domes'
import type { Daylight } from './light'
import { CIRCLE, CRACKS, FLAMES, FROST, HEX, Marks, POOL, RIPPLE, ROOTS, SCORCH, SHOCK, SPIRAL, SPLAT, SUNBURST, VENOM, VOID } from './marks'
import { ASH, BONE, BUBBLE, CHIP, COIN, CRACKLE, DROP, DUST, EMBER, FIRE, FLAKE, GLOW, HOOP, LEAFLET, Motes, NOTE, PETAL, PLUME, PLUS, RISE, RUNE, SHARD, SINK, SKULL, SMOKE, SPARK, SPLINT, STAR, STONE, WISP } from './motes'
import { ARCANE, BEAM, BURNING, EDGE, LIGHTLINE, type Rgb, SMOKY, Strands, TETHER, Track, WINDY } from './strands'

/** A colour in both forms the shaders ask for: `l` as light, `p` as three bytes. */
export interface Ink { readonly l: Rgb; readonly p: number }
export type Paint = string | number
const INKS = new Map<Paint, Ink>()
export function ink(c: Paint): Ink {
  let made = INKS.get(c); if (made) return made
  const n = typeof c === 'number' ? c : calm(parseInt(c.length === 4 ? c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c.slice(1, 7), 16)), f = (k: number) => ((n >> k & 255) / 255) ** 2.2
  INKS.set(c, made = { l: [f(16), f(8), f(0)], p: n }); return made
}
/** The rules name their colours for another picture. Shrill greens and pinks are taken back here: green goes towards moss and straw, pink
 *  towards old rose. */
function calm(n: number) {
  const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; if (d < 40) return n
  const h = (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360, green = Math.max(0, 1 - Math.abs(h - 112) / 52), pink = Math.max(0, 1 - Math.abs(h - 322) / 34), much = Math.min(1, green * 1.7 + pink * 1.5); if (much <= 0) return n
  const grey = r * .3 + g * .59 + b * .11, to = green > pink ? [grey * 1.02 + 14, grey * 1.04, grey * .5] : [grey * 1.25, grey * .82, grey * .92], mix = (v: number, k: number) => Math.max(0, Math.min(255, Math.round(v + (to[k] - v) * much * .72)))
  return mix(r, 0) << 16 | mix(g, 1) << 8 | mix(b, 2)
}
/** A shade between two colours. */
export function between(a: Paint, b: Paint, t: number): number { const p = ink(a).p, q = ink(b).p, f = (k: number) => Math.round((p >> k & 255) + ((q >> k & 255) - (p >> k & 255)) * t) << k; return f(16) | f(8) | f(0) }

/** What a spell or a blow is made of. */
export type School = 'fire' | 'frost' | 'storm' | 'arcane' | 'nature' | 'holy' | 'shadow' | 'venom' | 'earth' | 'wind' | 'blood' | 'gold' | 'steel' | 'song'
export const SCHOOLS: Record<School, readonly [main: number, light: number, deep: number]> = {
  fire: [0xff8430, 0xffd68a, 0x8a2410], frost: [0x9fd4f2, 0xe8f7ff, 0x3a78a8], storm: [0x8cc4ff, 0xe4f2ff, 0x3a62b8], arcane: [0xa888f0, 0xe2d6ff, 0x54389c], nature: [0xa9c46a, 0xeaf2b8, 0x55702e], holy: [0xffdc8c, 0xfff6dc, 0xb8862c], shadow: [0x8468b4, 0xc4b0e4, 0x2a1c44],
  venom: [0x9aa83c, 0xd6dc84, 0x4a5418], earth: [0xb59468, 0xe0ccaa, 0x5e4a34], wind: [0xbcd8d2, 0xf0faf6, 0x6c908c], blood: [0xa83a32, 0xe08a70, 0x4a1412], gold: [0xf2b840, 0xffe9a8, 0x8a5c14], steel: [0xffd890, 0xfff4dc, 0x9a7440], song: [0xe8c87a, 0xfff2cc, 0x8a6a34],
}
const { random, PI, sin, cos, min, max, hypot, floor } = Math
const some = (s: number) => (random() - .5) * s
export interface Spray { size?: number; end?: number; life?: number; gravity?: number; drag?: number; /** How much of the speed goes up, and in which direction besides. */ up?: number; dir?: readonly [number, number, number]; flat?: boolean; stretch?: number; power?: number; late?: number; from?: number }

export class Fx {
  readonly marks: Marks; readonly strands: Strands; readonly domes: Domes; readonly motes: Motes
  now = 0
  /** For people who do not want to be shaken about: nothing flashes or trembles. */
  reduced = false
  /** How much the ground trembles, 0 to 1. The camera takes it up. */
  trauma = 0
  /** Far away little things are drawn a little larger, or nobody would see them. */
  private fat = 1
  private load = 0
  private readonly timers: { at: number; run: () => void }[] = []
  private readonly runs: { from: number; long: number; draw: (k: number, fx: Fx) => void }[] = []
  constructor(scene: Scene, private readonly light: Daylight) { this.marks = new Marks(scene, light); this.strands = new Strands(scene, light); this.domes = new Domes(scene, light); this.motes = new Motes(scene, light); this.motes.rich = [.45, .7, 1, 1][light.quality] }

  // ---- time --------------------------------------------------------------------------------------------
  begin(now: number, dt: number, eye: { x: number; y: number; z: number }) {
    this.now = this.motes.now = now; this.motes.still = dt <= 0; this.load *= Math.exp(-dt * 1.6); this.trauma = max(0, this.trauma - dt * 1.6)
    this.marks.begin(); this.strands.begin(eye); this.domes.begin(); this.fat = max(1, min(1.6, eye.y / 17))
    for (let k = this.timers.length - 1; k >= 0; k--) if (this.timers[k].at <= now) { const [t] = this.timers.splice(k, 1); t.run() }
    // In a pause their lines and marks are drawn on, but they throw off nothing new.
    this.motes.mute = dt <= 0; for (let k = this.runs.length - 1; k >= 0; k--) { const r = this.runs[k], u = (now - r.from) / r.long; if (u >= 1) this.runs.splice(k, 1); else if (u >= 0) r.draw(u, this) } this.motes.mute = false
  }
  /** `scale`: pixels of a metre at a distance of one metre. */
  end(width: number, height: number, scale: number, ratio: number) { this.marks.end(this.now); this.strands.end(); this.domes.end(this.now, width, height, scale, ratio); this.motes.flush() }
  /** Nothing that was under way goes on. */
  halt() { this.timers.length = this.runs.length = 0; this.trauma = 0 }
  after(seconds: number, run: () => void) { if (seconds <= 0) run(); else this.timers.push({ at: this.now + seconds, run }) }
  /** Something that is laid out anew in every frame for a while, told how far it is from 0 to 1. */
  run(seconds: number, draw: (k: number, fx: Fx) => void, late = 0) { if (this.runs.length < 260) this.runs.push({ from: this.now + late, long: seconds, draw }) }
  shake(much: number) { if (!this.reduced) this.trauma = min(1, max(this.trauma, much) + much * .25) }
  /** How many of `n` there are to be: fewer when a lot is going on already, and chance decides about the last one. */
  some(n: number) { const v = n * this.motes.rich / (1 + this.load * .045); return floor(v) + Number(random() < v % 1) }
  private busy(much: number) { this.load += much }

  // ---- small things --------------------------------------------------------------------------------------
  add(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: Paint, power = 1, stretch = 0, late = 0) { this.motes.add(shape, x, y, z, vx, vy, vz, life, from, to, gravity, drag, ink(tone).p, power, stretch, late) }
  /** A handful of something flying apart. */
  spray(shape: number, x: number, y: number, z: number, tone: Paint, n: number, speed: number, { size = .14, end, life = .6, gravity = 0, drag = 1.4, up = .5, dir, flat = false, stretch = 0, power = 1, late = 0, from = 0 }: Spray = {}) {
    const p = ink(tone).p
    for (let k = this.some(n); k > 0; k--) {
      const a = random() * PI * 2, v = speed * (.45 + random() * .75), h = flat ? up * random() : up + (random() - .35) * .9, out = Math.sqrt(max(.05, 1 - min(.95, h * h))), s = size * (.65 + random() * .7) * (size < .16 ? this.fat : 1); let vx = cos(a) * out * v, vy = h * v, vz = sin(a) * out * v
      if (dir) { vx = vx * .38 + dir[0] * v; vy = vy * .38 + dir[1] * v; vz = vz * .38 + dir[2] * v }
      this.motes.add(shape, x + cos(a) * from, y, z + sin(a) * from, vx, vy, vz, life * (.65 + random() * .7), s, end === undefined ? s * .25 : end * (size < .16 ? this.fat : 1), gravity, drag, p, power, stretch, late + random() * .03)
    }
  }
  glow(x: number, y: number, z: number, r: number, tone: Paint, seconds = .22, power = 1, late = 0) { this.motes.add(GLOW, x, y, z, 0, 0, 0, seconds, r, r * 1.25, 0, 0, ink(tone).p, power, 0, late) }
  /** A glare that lights up what is around it. */
  flash(x: number, y: number, z: number, r: number, tone: Paint, seconds = .28, power = 1) { const c = ink(tone).l, p = (this.reduced ? .35 : 1) * power * 2; this.light.flare(this.now, x, y, z, r, seconds, [c[0] * p, c[1] * p, c[2] * p]) }
  star(x: number, y: number, z: number, size: number, tone: Paint, seconds = .3, late = 0) { this.motes.add(STAR, x, y, z, 0, 0, 0, seconds, size, size * .35, 0, 0, ink(tone).p, 1.4, 0, late) }

  // ---- on the ground ---------------------------------------------------------------------------------------
  /** Dust driven out all around, low over the ground. */
  skirt(x: number, z: number, r: number, n = 14, tone: Paint = 0xcbb692, much = .5) {
    const p = ink(tone).p
    for (let k = this.some(n); k > 0; k--) { const a = random() * PI * 2, v = r * (1.5 + random() * 1.3), s = .16 + r * .09 * (.6 + random()); this.motes.add(DUST, x + cos(a) * r * .22, .12 + random() * .14, z + sin(a) * r * .22, cos(a) * v, .3 + random() * .5, sin(a) * v, .55 + random() * .6, s, s * 2.7, -.12, 3.2, p, much, 0, random() * .05) }
  }
  /** A ring that runs over the ground from one size to another. */
  ring(x: number, z: number, r0: number, r1: number, tone: Paint, seconds = .5, power = 1, late = 0) {
    const c = ink(tone).l; if (r1 > r0) { this.marks.keep(this.now, seconds, SHOCK, x, z, r1 * 1.05, c, 1.5 * power, {}, late); return }
    this.run(seconds, (k, f) => { const r = r0 + (r1 - r0) * k * k; f.marks.put(RIPPLE, x, z, r / .82, c, 1.5 * power * min(1, k * 5), { share: .82 }) }, late)
  }
  /** A circle of signs that turns under somebody. */
  rune(x: number, z: number, r: number, tone: Paint, seconds = .9, { sides = 5, spin = .8, power = .9, late = 0 }: { sides?: number; spin?: number; power?: number; late?: number } = {}) { this.marks.keep(this.now, seconds, CIRCLE, x, z, r, ink(tone).l, power, { own: sides, own2: spin, turn: 0 }, late) }
  scar(x: number, z: number, r: number, seconds = 9, much = .8) { this.marks.keep(this.now, seconds, SCORCH, x, z, r, [.05, .04, .04], much) }
  cracks(x: number, z: number, r: number, seconds = 8, tone: Paint = 0x6a3a18) { this.marks.keep(this.now, seconds, CRACKS, x, z, r, ink(tone).l, .95) }

  // ---- blows ------------------------------------------------------------------------------------------------
  /** Sparks where steel meets something, flying on in the direction of the blow. */
  strike(x: number, y: number, z: number, dx: number, dz: number, n = 6, tone: Paint = 0xffd890, size = 1) {
    this.busy(.15); this.glow(x, y, z, .34 * size, tone, .1, 1.3); this.star(x, y, z, .42 * size, tone, .13)
    this.spray(SPARK, x, y, z, tone, n, 4.6 * size, { size: .048 * size, end: .014, life: .3, gravity: 9, drag: 1.5, dir: [dx * .8, .25, dz * .8], stretch: 5, power: 1.9 })
  }
  /** A crescent of light through the air: the way of a blade nobody holds. `yaw` is its middle, `arc` how far it goes round and which way. */
  slash(x: number, y: number, z: number, r: number, yaw: number, arc: number, tone: Paint, { tilt = .3, seconds = .24, inner = .5, power = 1.2, kind = EDGE, late = 0, rise = 0, long = 1 }: { tilt?: number; seconds?: number; inner?: number; power?: number; kind?: number; late?: number; rise?: number; long?: number } = {}) {
    const c = ink(tone).l, steps = 15, pairs = new Float32Array(steps * 6), seed = random(), lean = tilt * (random() < .5 ? 1 : .8), side = Math.sign(arc) || 1, sparks = power >= 1 && kind === EDGE ? this.some(3 + r * 2) : 0; let shed = 0
    this.run(seconds, (k, f) => {
      const head = min(1, 1 - (1 - min(1, k * 1.7)) ** 2.2), tail = max(0, head - .75 * long) + max(0, k - .45) * .9, fade = k < .5 ? 1 : 1 - (k - .5) * 2; if (tail >= head) return
      // Something flies off the tip where it is fastest.
      while (shed < sparks && head * sparks > shed + .4) { shed++; const a = yaw - arc / 2 + arc * head, v = 1.6 + r * 1.9 + random(), cx = cos(a), cz = sin(a); this.motes.add(SPARK, x + cx * r, y + sin(a - yaw) * lean * r * side, z + cz * r, -cz * side * v + cx * 1.2, .5 + random() * .9, cx * side * v + cz * 1.2, .2 + random() * .16, .045 * this.fat, .012, 6, 1.6, ink(tone).p, 1.7, 5) }
      for (let s = 0; s < steps; s++) {
        const u = tail + (head - tail) * s / (steps - 1), a = yaw - arc / 2 + arc * u, thick = sin(min(1, .12 + s / (steps - 1)) * PI * .62), q = s * 6, ro = r * (.96 + .08 * u), ri = ro * (1 - (1 - inner) * thick), h = (rr: number) => y + rise * u * rr / r + sin(a - yaw) * lean * rr * side
        pairs[q] = x + cos(a) * ri; pairs[q + 1] = h(ri); pairs[q + 2] = z + sin(a) * ri; pairs[q + 3] = x + cos(a) * ro; pairs[q + 4] = h(ro); pairs[q + 5] = z + sin(a) * ro
      }
      f.strands.sweep(pairs, steps, c, power * fade, kind, seed)
      // A wider breath of air behind the edge.
      if (r > .7 && k > .08) { for (let s = 0; s < steps; s++) { const q = s * 6; for (let i = 0; i < 6; i++) { const m = i % 3 === 0 ? x : i % 3 === 1 ? y : z; pairs[q + i] = m + (pairs[q + i] - m) * (i < 3 ? .9 : 1.13) } } f.strands.sweep(pairs, steps, c, power * fade * .22, WINDY, seed + .4) }
    }, late)
  }

  // ---- fire, thunder, frost ----------------------------------------------------------------------------------
  /** An explosion. `r` is how far it reaches; `tone` colours the fire, `smoke` how much of it stays in the air. */
  blast(x: number, y: number, z: number, r: number, { big = false, tone = 0xff8a34, smoke = 1, debris = 1, scar = true, dust = 0xc2a982 }: { big?: boolean; tone?: Paint; smoke?: number; debris?: number; scar?: boolean; dust?: Paint } = {}) {
    this.busy(1 + r * .5); const c = ink(tone), s = .55 + r * .34, low = y < .6, h = max(y, .25)
    this.flash(x, h + .5, z, r * 2.6 + 1.5, between(tone, 0xffe0a0, .4), big ? .5 : .34, 1.1)
    this.glow(x, h + .2, z, s * 2.3, between(tone, 0xffd890, .5), .16, 1.5)
    this.domes.keepBall(this.now, big ? .42 : .32, FIREBALL, x, h * .6, z, s * 1.05, c.l, 1, .85)
    // A ball of fire that rolls up into itself, tongues that shoot out of it, and the smoke they turn into.
    for (let k = this.some(big ? 15 : 9); k > 0; k--) { const a = random() * PI * 2, v = s * (1.1 + random() * 1.7), up = 1.1 + random() * (big ? 3.2 : 2.1), q = s * (.34 + random() * .32); this.motes.add(FIRE, x + cos(a) * s * .2, h + random() * .25, z + sin(a) * s * .2, cos(a) * v, up, sin(a) * v, .42 + random() * .42, q * .6, q * 1.9, -1.2, 2.4, c.p, 1.25) }
    for (let k = this.some((big ? 9 : 5) * smoke); k > 0; k--) { const a = random() * PI * 2, q = s * (.34 + random() * .3); this.motes.add(SMOKE, x + cos(a) * s * .35, h + .35 + random() * .5, z + sin(a) * s * .35, cos(a) * .5 + .3, 1 + random() * 1.3, sin(a) * .5 + .15, 1.2 + random() * 1.1, q, q * 3, -.3, 1.1, random() < .5 ? 0x5a5048 : 0x857a6e, .62, 0, .1 + random() * .16) }
    this.spray(SPARK, x, h, z, between(tone, 0xffe6a8, .5), big ? 30 : 17, 5.5 + r * 1.6, { size: .045, end: .015, life: .55, gravity: 9, drag: 1.2, up: .75, stretch: 6, power: 2 })
    this.spray(EMBER, x, h, z, tone, big ? 14 : 7, 2.4 + r * .5, { size: .06, end: .02, life: 1.3, gravity: 1.6, drag: 1.4, up: .9, power: 1.6 })
    if (low) {
      this.spray(CHIP, x, .2, z, dust, (big ? 17 : 9) * debris, 4 + r, { size: .1 + r * .02, end: .06, life: 1.5, gravity: 13, drag: .5, up: 1.05 }); this.spray(STONE, x, .2, z, between(dust, 0x5a5048, .4), (big ? 9 : 4) * debris, 3.4 + r * .8, { size: .13 + r * .02, end: .11, life: 1.7, gravity: 13, drag: .4, up: 1.2 })
      this.skirt(x, z, r, big ? 20 : 12, dust); this.ring(x, z, .2, r * 1.25, between(tone, 0xffe2b0, .5), .36, .8); if (scar) this.scar(x, z, r * .82, big ? 14 : 8, big ? .9 : .7)
    }
    if (big) { this.domes.keepBall(this.now, .34, BLAST, x, h, z, r * 1.15, ink(between(tone, 0xfff0d0, .5)).l, .26, .8); const from = random() * 6.3, many = this.reduced ? 0 : max(2, this.some(6)); for (let k = 0; k < many; k++) { const a = from + (k + random() * .7) / many * PI * 2, v = 2.4 + random() * 3.6; this.streamer(x, h + .2, z, cos(a) * v, 4.6 + random() * 3.2, sin(a) * v, .1 + r * .02, tone) } }
  }
  /** A burning chunk that is flung out of an explosion and draws an arc of smoke behind it. */
  private streamer(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, tone: Paint) {
    const g = 10, step = .042, p = ink(tone).p; this.motes.add(STONE, x, y, z, vx, vy, vz, 1.3, size * 1.1, size * .8, g, 0, 0x4a3a30, 1)
    for (let t = .03, k = 0; t < 1.1; t += step, k++) {
      const py = y + vy * t - g * t * t / 2, fade = 1 - t / 1.25; if (py < .1) { this.after(t, () => this.spray(CHIP, x + vx * t, .1, z + vz * t, 0x8a7660, 4, 1.6, { size: .07, end: .05, life: .7, gravity: 10, up: 1 })); break }
      const px = x + vx * t, pz = z + vz * t; if (t < .5) this.motes.add(FIRE, px, py, pz, vx * .12, vy * .1, vz * .12, .2 + random() * .14, size * 1.5 * fade, size * .7, -.4, 1, p, 1.1, 0, t)
      this.motes.add(SMOKE, px, py, pz, vx * .06 + some(.12), .22, vz * .06 + some(.12), .75 + random() * .7, size * .9 * fade, size * (3.4 + random()) * fade, -.12, .8, k % 3 ? 0x6e645a : 0x8d8274, .5 * fade, 0, t)
    }
  }
  /** What comes out of a barrel: a tongue of fire, a ring of smoke, sparks. The direction has to be of length one. */
  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, size = 1, tone: Paint = 0xffa040) {
    this.busy(.5); this.flash(x + dx * .4, y, z + dz * .4, 2.6 * size, tone, .16); this.glow(x + dx * .2, y + dy * .2, z + dz * .2, .75 * size, between(tone, 0xfff0c0, .5), .1, 1.7); this.star(x + dx * .15, y + dy * .15, z + dz * .15, .8 * size, 0xffe6b0, .11)
    const p = ink(tone).p
    for (let k = this.some(6); k > 0; k--) { const v = (2.4 + random() * 5) * size, s = .17 * size * (.7 + random() * .6); this.motes.add(FIRE, x, y, z, dx * v + some(.9), dy * v + some(.9) + .2, dz * v + some(.9), .17 + random() * .17, s, s * 2.4, -.4, 5, p, 1.5) }
    for (let k = this.some(7); k > 0; k--) { const v = (1.4 + random() * 3) * size, s = .17 * size * (.7 + random() * .7); this.motes.add(SMOKE, x, y, z, dx * v + some(.7), dy * v + some(.5) + .4, dz * v + some(.7), .7 + random() * .8, s, s * 3.4, -.35, 2.8, 0xcfc8bc, .5, 0, .03) }
    this.spray(SPARK, x, y, z, 0xffdc90, 8 * size, 7 * size, { size: .035, end: .01, life: .28, gravity: 7, dir: [dx, dy, dz], stretch: 6, power: 1.8 })
  }
  /** A stream of flames from here to there, to be kept going shot after shot. */
  jet(x: number, y: number, z: number, tx: number, ty: number, tz: number, n = 9, tone: Paint = 0xff8a30, wide = 1) {
    this.busy(.35); const d = hypot(tx - x, ty - y, tz - z) || 1, dx = (tx - x) / d, dy = (ty - y) / d, dz = (tz - z) / d, p = ink(tone).p, v0 = d * 3.3 + 1; this.flash((x + tx) / 2, (y + ty) / 2 + .4, (z + tz) / 2, 3.4, tone, .2, .42)
    for (let k = this.some(n); k > 0; k--) { const v = v0 * (.72 + random() * .42), life = .3 + random() * .16, s = .1 * wide, w = 1.1 * wide; this.motes.add(FIRE, x, y, z, dx * v + some(w), dy * v + some(w) + .15, dz * v + some(w), life, s, s * (4.6 + random() * 2.4), -1.6, 2.1, p, 1.35, 0, random() * .13) }
    this.spray(EMBER, x, y, z, tone, n * .4, v0 * .8, { size: .05, end: .02, life: .55, gravity: -.6, drag: 1.7, dir: [dx, dy + .06, dz], power: 1.7 }); if (random() < .5) this.motes.add(SMOKE, tx + some(.4), ty + .3, tz + some(.4), some(.4), 1.2, some(.4), 1.1, .22, .9, -.2, 1, 0x4c443e, .42, 0, .22)
  }
  /** Lightning from spot to spot. */
  bolt(points: readonly { x: number; y: number; z: number }[], tone: Paint, wide = .16, seconds = .24, { jag = 1, forks = 1, hits = true }: { jag?: number; forks?: number; hits?: boolean } = {}) {
    const c = ink(tone).l, seed = random(), list = points.map(p => ({ x: p.x, y: p.y, z: p.z })); this.busy(.4)
    this.run(seconds, (k, f) => { const fade = (1 - k) ** .7, reach = min(list.length - 1, floor(k * 9) + 1); for (let i = 0; i < reach; i++) { const a = list[i], b = list[i + 1]; f.strands.bolt(a.x, a.y, a.z, b.x, b.y, b.z, wide * (1 - i * .07) * (.55 + .45 * fade), c, 1.5 * fade, f.now, seed + i * .137, jag, forks) } })
    if (hits) for (let i = 1; i < min(7, list.length); i++) { const { x, y, z } = list[i], late = i * .035; this.motes.add(CRACKLE, x, y, z, 0, 0, 0, .3, .55, .8, 0, 0, ink(tone).p, 1.3, 0, late); this.glow(x, y, z, .8, tone, .2, 1.2, late); if (i < 4) this.after(late, () => this.spray(SPARK, x, y, z, between(tone, 0xffffff, .5), 6, 4.5, { size: .035, end: .01, life: .35, gravity: 7, stretch: 5, power: 1.9 })) }
    const last = list[list.length - 1]; this.flash(last.x, last.y + .4, last.z, 3, tone, seconds, .9)
  }
  /** Something straight and bright that stands for a moment. */
  beam(x: number, y: number, z: number, tx: number, ty: number, tz: number, tone: Paint, wide = .14, seconds = .22, kind = BEAM) { const c = ink(tone).l, seed = random(); this.run(seconds, (k, f) => f.strands.span(x, y, z, tx, ty, tz, wide * (1 - k * .6), c, 1.4 * (1 - k), kind, 0, seed)) }
  /** Flies along a way and leaves a tail behind. `path` puts the spot at a share of the way into `out`. */
  streak(tone: Paint, wide: number, seconds: number, path: (k: number, out: { x: number; y: number; z: number }) => void, { kind = ARCANE, tail = .22, late = 0, head = true, power = 1.2, land }: { kind?: number; tail?: number; late?: number; head?: boolean; power?: number; land?: (at: { x: number; y: number; z: number }) => void } = {}) {
    const c = ink(tone), track = new Track(3, 16), at = { x: 0, y: 0, z: 0 }, seed = random(), all = seconds + tail; let done = false
    this.run(all, (k, f) => {
      const u = min(1, k * all / seconds); if (u < 1 || !done) { path(u, at); track.add(f.now, at.x, at.y, at.z); if (head && u < 1) { f.motes.add(GLOW, at.x, at.y, at.z, 0, 0, 0, .07, wide * 2.6, wide * 2, 0, 0, c.p, 1.2); if (random() < .35 * f.motes.rich) f.motes.add(EMBER, at.x, at.y, at.z, some(.7), some(.7), some(.7), .5, .05, .02, 1, 1, c.p, 1.4) } }
      if (u >= 1 && !done) { done = true; land?.(at) }
      const [points, steps] = track.recent(f.now, tail); f.strands.line(points, steps, .01, wide, c.l, power * (u < 1 ? 1 : max(0, 1 - (k * all - seconds) / tail)), kind, seed)
    }, late)
  }
  /** Two ribbons that wind up around something. */
  coil(x: number, z: number, r: number, high: number, tone: Paint, other: Paint = tone, seconds = .8, turns = 1.5, wide = .13, y = .1) {
    const a0 = random() * 6.28, steps = 22, points = new Float32Array(steps * 3), c = [ink(tone).l, ink(other).l], seed = random()
    this.run(seconds, (k, f) => {
      const head = min(1, k * 1.35) , tail = max(0, k * 1.5 - .5), fade = k > .7 ? (1 - k) / .3 : 1; if (tail >= head) return
      for (let side = 0; side < 2; side++) { for (let s = 0; s < steps; s++) { const u = tail + (head - tail) * s / (steps - 1), a = a0 + side * PI + u * turns * PI * 2, q = r * (1.05 - u * .3); points[s * 3] = x + cos(a) * q; points[s * 3 + 1] = y + u * high; points[s * 3 + 2] = z + sin(a) * q } f.strands.line(points, steps, wide * .2, wide, c[side], 1.15 * fade, side ? LIGHTLINE : ARCANE, seed) }
      if (random() < .6 * f.motes.rich) { const a = a0 + head * turns * PI * 2 + (random() < .5 ? PI : 0); f.motes.add(STAR, x + cos(a) * r, y + head * high, z + sin(a) * r, some(.4), .5, some(.4), .45, .13, .04, 0, 1, ink(tone).p, 1.3) }
    })
  }
  /** Light from above. */
  pillar(x: number, z: number, r: number, high: number, tone: Paint, seconds = .9, power = .34, late = 0) { const c = ink(tone).l; this.domes.keepTube(this.now, seconds, PILLAR, x, 0, z, r, high, c, power, late); this.domes.keepTube(this.now, seconds * .8, PILLAR, x, 0, z, r * .45, high * 1.1, c, power * .55, late); this.marks.keep(this.now, seconds, SUNBURST, x, z, r * 1.7, c, .8 * power + .2, {}, late); this.after(late, () => this.flash(x, 1.4, z, r * 3 + 1.5, tone, seconds * .7, .7)) }
  /** Lights that go up all around something. */
  rise(x: number, z: number, r: number, tone: Paint, n = 12, from = 0, high = 1, shape = EMBER) { const p = ink(tone).p; for (let k = this.some(n); k > 0; k--) { const a = random() * PI * 2, d = from + (r - from) * Math.sqrt(random()), v = (.9 + random() * 1.3) * high, s = shape === EMBER ? .075 : .15; this.motes.add(shape, x + cos(a) * d, .08 + random() * .3, z + sin(a) * d, some(.2), v, some(.2), .8 + random() * .7, s, s * .4, -.25, .4, p, 1.35, 0, random() * .3) } }
  /** What is left of somebody goes up to heaven, or elsewhere. */
  soul(x: number, y: number, z: number, tone: Paint = 0xcfe0f2, size = .3, late = 0) { this.motes.add(WISP, x, y, z, 0, .95, 0, 1.5, size * .6, size, -.25, .5, ink(tone).p, .62, 0, late) }
  coins(x: number, y: number, z: number, n = 7) { this.busy(.2); for (let k = this.some(n); k > 0; k--) { const a = random() * PI * 2, v = .8 + random() * 1.6; this.motes.add(COIN, x, y, z, cos(a) * v, 3 + random() * 2.2, sin(a) * v, 1 + random() * .5, .085, .08, 10, .3, 0xf2be48, 1.5, 0, random() * .1) } }

  // ---- by what they are made of ----------------------------------------------------------------------------
  /** Something lands: a bolt, a spell, a thrown flask. */
  hit(school: School, x: number, y: number, z: number, size = 1, ground = y < 1.2) {
    const [main, pale, deep] = SCHOOLS[school]; this.busy(.45 * size); this.glow(x, y, z, .62 * size, main, .16, this.dimmed(x, z, 1))
    if (school !== 'steel' && school !== 'earth' && school !== 'blood') this.flash(x, y + .3, z, 2.2 * size + .6, main, .22, .7)
    switch (school) {
      case 'fire':
        for (let k = this.some(6 * size); k > 0; k--) { const a = random() * 6.28, v = 1.1 * size; this.motes.add(FIRE, x, y, z, cos(a) * v, .9 + random() * 1.2, sin(a) * v, .3 + random() * .3, .15 * size, .5 * size, -1.4, 2.4, main, 1.3) }
        this.spray(EMBER, x, y, z, pale, 9 * size, 3, { size: .06, life: .8, gravity: 1, power: 1.7 }); if (ground) this.scar(x, z, .55 * size, 5, .55); break
      case 'frost':
        this.spray(SHARD, x, y, z, pale, 9 * size, 3.4, { size: .1 * size, end: .05, life: .7, gravity: 8, up: .7, power: .9 }); this.spray(FLAKE, x, y, z, 0xffffff, 6 * size, 1.4, { size: .09, end: .05, life: 1.3, gravity: .5, drag: 1.6 }); for (let k = this.some(3 * size); k > 0; k--) this.motes.add(DUST, x + some(.4), y, z + some(.4), some(1), .4, some(1), .8, .25 * size, .75 * size, -.1, 2, 0xe6f2fa, .4)
        if (ground) this.marks.keep(this.now, 3.5, FROST, x, z, .8 * size, [.8, .95, 1.1], .8); break
      case 'storm':
        this.motes.add(CRACKLE, x, y, z, 0, 0, 0, .28, .6 * size, .9 * size, 0, 0, main, 1.4); this.spray(SPARK, x, y, z, pale, 13 * size, 5.8, { size: .055, end: .015, life: .4, gravity: 7, stretch: 6, power: 2 }); for (let k = 0; k < 2; k++) { const a = random() * 6.28, d = .7 * size; this.beamBolt(x, y, z, x + cos(a) * d, max(.05, y - random() * .7), z + sin(a) * d, main, .05) } break
      case 'arcane':
        this.motes.add(HOOP, x, y, z, 0, 0, 0, .34, .2 * size, .95 * size, 0, 0, main, 1.1); this.star(x, y, z, .7 * size, pale, .24); this.spray(RUNE, x, y, z, pale, 4 * size, 1.5, { size: .13, end: .06, life: .8, gravity: -.6, drag: 1.4 }); this.spray(EMBER, x, y, z, main, 8 * size, 2.6, { size: .06, life: .7, drag: 2, power: 1.5 }); break
      case 'nature':
        this.spray(LEAFLET, x, y, z, 0x7d9850, 9 * size, 2.6, { size: .15, end: .11, life: 1.5, gravity: 1.2, drag: 1.4 }); this.spray(EMBER, x, y, z, pale, 6 * size, 1.6, { size: .055, life: 1, gravity: -.4, power: 1.3 }); if (ground) this.marks.keep(this.now, 2.4, ROOTS, x, z, .8 * size, [.1, .08, .03], .8); break
      case 'holy':
        this.star(x, y, z, 1.05 * size, pale, .34); this.spray(PLUS, x, y, z, main, 4 * size, 1.1, { size: .12, end: .08, life: .9, gravity: -.9 }); this.spray(EMBER, x, y, z, pale, 9 * size, 2.2, { size: .06, life: .9, gravity: -.6, power: 1.5 }); if (ground) this.marks.keep(this.now, .5, SUNBURST, x, z, .95 * size, ink(main).l, .8); break
      case 'shadow':
        for (let k = this.some(5 * size); k > 0; k--) this.motes.add(SMOKE, x + some(.3), y + some(.2), z + some(.3), some(1.3), .5 + random(), some(1.3), .8 + random() * .4, .16 * size, .6 * size, -.4, 1.6, 0x35274e, .62); this.spray(WISP, x, y, z, main, 3 * size, 1.5, { size: .2, end: .08, life: .8, gravity: -.7, power: .8 }); if (ground) this.marks.keep(this.now, .7, VOID, x, z, .8 * size, ink(main).l, .75); break
      case 'venom':
        this.spray(DROP, x, y, z, main, 10 * size, 3, { size: .075, end: .04, life: .8, gravity: 9, up: .8 }); this.spray(BUBBLE, x, y, z, pale, 4 * size, .8, { size: .08, end: .13, life: .9, gravity: -.6 }); if (ground) this.marks.keep(this.now, 3, SPLAT, x, z, .7 * size, ink(deep).l, .8); break
      case 'earth':
        this.spray(CHIP, x, y, z, main, 9 * size, 3.6, { size: .1, end: .07, life: 1.2, gravity: 12, up: .9 }); this.spray(STONE, x, y, z, 0x8c7c68, 4 * size, 3, { size: .13, end: .11, life: 1.4, gravity: 12, up: 1 }); this.skirt(x, z, .9 * size, 7); if (ground) this.cracks(x, z, .9 * size, 5); break
      case 'wind':
        for (let k = 0; k < 2; k++) this.slash(x, y, z, .75 * size, random() * 6.28, 4.6, pale, { seconds: .28, power: .7, kind: WINDY, inner: .3 }); this.spray(LEAFLET, x, y, z, 0x9aa468, 4 * size, 2.2, { size: .13, life: 1.1, gravity: .8 }); for (let k = this.some(3 * size); k > 0; k--) this.motes.add(DUST, x, y, z, some(3), .4, some(3), .6, .2 * size, .7 * size, 0, 2, 0xdfe4dc, .34); break
      case 'blood': this.spray(DROP, x, y, z, 0x7a2a22, 9 * size, 2.9, { size: .08, end: .045, life: .6, gravity: 10, up: .6 }); this.motes.add(DUST, x, y, z, 0, .2, 0, .34, .16 * size, .42 * size, 0, 1, 0x7a3a30, .4); break
      case 'gold': this.star(x, y, z, .9 * size, pale, .3); this.coins(x, y, z, 5 * size); break
      case 'song': this.spray(NOTE, x, y, z, main, 4 * size, 1.3, { size: .15, end: .12, life: 1.1, gravity: -.9, drag: 1.2 }); this.motes.add(HOOP, x, y, z, 0, 0, 0, .4, .2, 1 * size, 0, 0, main, .8); break
      default: this.strike(x, y, z, some(1), some(1), 9 * size, main, size)
    }
  }
  private beamBolt(x: number, y: number, z: number, tx: number, ty: number, tz: number, tone: Paint, wide: number) { const c = ink(tone).l, seed = random(); this.run(.2, (k, f) => f.strands.bolt(x, y, z, tx, ty, tz, wide, c, 1.2 * (1 - k), f.now, seed, 1.4, 0)) }
  /** Many hits on one spot must not add up to a white ball that hides the fight: each further one is fainter. */
  private lit: { x: number; z: number; until: number }[] = []
  private dimmed(x: number, z: number, power: number) {
    const { now } = this; this.lit = this.lit.filter(l => l.until > now); let near = 0; for (const l of this.lit) if ((l.x - x) ** 2 + (l.z - z) ** 2 < 1.4) near++
    this.lit.push({ x, z, until: now + .16 }); return power / (1 + near * .9)
  }
  /** It reaches out all around over the ground. */
  wave(school: School, x: number, z: number, r: number, size = 1) {
    const [main, pale] = SCHOOLS[school], c = ink(main).l; this.busy(1.2); this.ring(x, z, .3, r, main, .55, 1); this.ring(x, z, .2, r * .72, pale, .42, .7, .06); this.flash(x, 1, z, r * 1.6 + 1, main, .4, .8)
    const round = (n: number, act: (cx: number, cz: number, a: number) => void) => { for (let k = this.some(n); k > 0; k--) { const a = random() * 6.28; act(cos(a), sin(a), a) } }
    switch (school) {
      case 'fire': this.marks.keep(this.now, 1.5, FLAMES, x, z, r, c, .9); round(r * 7, (cx, cz) => { const v = r * (1.9 + random()); this.motes.add(FIRE, x + cx * .3, .2, z + cz * .3, cx * v, .5 + random(), cz * v, .45 + random() * .3, .16 * size, .62 * size, -1.3, 2.1, main, 1.3) }); this.scar(x, z, r * .9, 7, .5); break
      case 'frost': this.marks.keep(this.now, 4.5, FROST, x, z, r, [.8, .95, 1.1], .95); round(r * 6, (cx, cz) => { const d = r * (.3 + random() * .65); this.motes.add(SHARD, x + cx * d, .1, z + cz * d, cx * .6, 2.4 + random() * 2, cz * .6, .8, .13 * size, .07, 8, .5, pale, .9, 0, d / r * .25) }); round(r * 4, (cx, cz) => { const v = r * 2.2; this.motes.add(DUST, x, .2, z, cx * v, .3, cz * v, .9, .3, 1, -.05, 2.8, 0xe8f3fb, .42) }); break
      case 'storm': for (let k = 0; k < min(9, 3 + r * 1.5); k++) { const a = k / min(9, 3 + r * 1.5) * 6.28 + some(.4); this.beamBolt(x, .5, z, x + cos(a) * r * .95, .1, z + sin(a) * r * .95, main, .11 * size) } this.marks.keep(this.now, .5, HEX, x, z, r, c, .7); break
      case 'arcane': this.rune(x, z, r, main, .9, { sides: 6, spin: 1.4 }); round(r * 4, (cx, cz) => { const d = r * Math.sqrt(random()); this.motes.add(RUNE, x + cx * d, .15, z + cz * d, 0, 1 + random(), 0, .9, .15 * size, .08, -.4, .8, pale, 1, 0, random() * .25) }); break
      case 'nature': this.marks.keep(this.now, 2.6, ROOTS, x, z, r, [.1, .08, .03], .9); round(r * 6, (cx, cz) => { const v = r * 1.8; this.motes.add(LEAFLET, x + cx * .3, .3, z + cz * .3, cx * v, 1.5 + random() * 1.5, cz * v, 1.6, .13 * size, .11, 1.4, 2.2, random() < .3 ? 0xb8a458 : 0x7d9850) }); break
      case 'holy': this.marks.keep(this.now, 1.1, SUNBURST, x, z, r, c, .8); this.rise(x, z, r, pale, r * 6); this.domes.keepBall(this.now, .5, WAVE, x, .1, z, r, c, .55, .5); break
      case 'shadow': this.marks.keep(this.now, 1.3, VOID, x, z, r, c, .85); round(r * 5, (cx, cz) => { const v = r * 1.9; this.motes.add(SMOKE, x + cx * .3, .25, z + cz * .3, cx * v, .35 + random() * .5, cz * v, 1 + random() * .4, .26 * size, .95 * size, -.2, 2.4, 0x35274e, .62) }); break
      case 'venom': this.marks.keep(this.now, 3.4, VENOM, x, z, r, ink(main).l, .8); round(r * 6, (cx, cz) => { const v = r * 1.4; this.motes.add(DROP, x, .4, z, cx * v, 2.4 + random() * 1.6, cz * v, .9, .09 * size, .05, 9, .6, main) }); break
      case 'earth': this.quake(x, z, r); break
      case 'wind': this.domes.keepTube(this.now, .7, TWISTER, x, 0, z, r * .7, 2.4 * size, [.75, .85, .82], .8); for (let k = 0; k < 3; k++) this.slash(x, .4 + k * .4, z, r * (.95 - k * .15), k * 2.1, 5.6, pale, { seconds: .42, power: .65, kind: WINDY, inner: .55, tilt: .1 }); this.skirt(x, z, r, 14); break
      case 'blood': this.marks.keep(this.now, 1.4, SPIRAL, x, z, r, c, .9); round(r * 5, (cx, cz) => { const d = r * random(); this.motes.add(DROP, x + cx * d, .2, z + cz * d, -cx * d, 1.6, -cz * d, .8, .07, .03, 2, .4, 0x8a2e26) }); break
      case 'gold': this.marks.keep(this.now, .8, SUNBURST, x, z, r, c, .9); this.coins(x, .6, z, r * 4); break
      case 'song': for (let k = 0; k < 3; k++) this.ring(x, z, .3, r * (1 - k * .12), main, .7, .7, k * .13); round(r * 3, (cx, cz) => { const d = r * random(); this.motes.add(NOTE, x + cx * d, .7, z + cz * d, some(.4), 1.1, some(.4), 1.2, .16, .12, -.2, .8, pale) }); break
      default: this.spray(SPARK, x, .5, z, pale, 16, r * 3, { size: .04, end: .01, life: .4, gravity: 6, stretch: 6, power: 1.8 }); this.skirt(x, z, r, 10)
    }
  }
  /** Strength is drawn together before a spell: lights fly in from all sides. */
  gather(school: School, x: number, y: number, z: number, size = 1, seconds = .5) { const [main, pale] = SCHOOLS[school]; for (let k = this.some(10 * size); k > 0; k--) { const a = random() * 6.28, h = some(1.6), d = (.9 + random() * .7) * size, life = seconds * (.55 + random() * .45), late = random() * seconds * .5; this.motes.add(school === 'shadow' ? WISP : EMBER, x + cos(a) * d, y + h * size, z + sin(a) * d, -cos(a) * d / life, -h * size / life, -sin(a) * d / life, life, .08 * size, .035 * size, 0, 0, random() < .5 ? main : pale, 1.3, 0, late) } this.motes.add(HOOP, x, y, z, 0, 0, 0, seconds, .95 * size, .1, 0, 0, main, .3) }
  /** A few of them where something of this kind stays: to be called in every frame, `much` a second. */
  linger(school: School, x: number, y: number, z: number, r: number, dt: number, much = 6) {
    const v = much * dt * this.motes.rich; if (random() > v) return
    const [main, pale] = SCHOOLS[school], a = random() * 6.28, d = r * Math.sqrt(random()), px = x + cos(a) * d, pz = z + sin(a) * d
    switch (school) {
      case 'fire': this.motes.add(FIRE, px, y, pz, some(.3), .9 + random(), some(.3), .45 + random() * .3, .11, .3, -.9, .8, main, 1.2); if (random() < .4) this.motes.add(EMBER, px, y, pz, some(.6), 1.6, some(.6), .9, .05, .02, -.4, .8, pale, 1.6); break
      case 'frost': this.motes.add(random() < .6 ? FLAKE : GLOW, px, y + random() * .8, pz, some(.3), -.25, some(.3), 1.2, .075, .05, 0, .4, pale, .7); break
      case 'storm': this.motes.add(CRACKLE, px, y + random() * .8, pz, 0, 0, 0, .16, .22 + random() * .25, .3, 0, 0, main, 1.2); break
      case 'nature': this.motes.add(LEAFLET, px, y + .4, pz, some(.8), .5, some(.8), 1.4, .09, .08, .7, .8, 0x7d9850); break
      case 'venom': this.motes.add(BUBBLE, px, y, pz, some(.15), .45 + random() * .4, some(.15), .9, .045, .1, -.2, .3, main); break
      case 'shadow': this.motes.add(SMOKE, px, y, pz, some(.3), .6, some(.3), .9, .13, .42, -.2, .8, 0x35274e, .5); break
      case 'song': this.motes.add(NOTE, px, y + .5, pz, some(.4), .8, some(.4), 1.1, .13, .1, -.2, .6, main); break
      case 'wind': this.motes.add(DUST, px, y, pz, some(1.4), .3, some(1.4), .7, .12, .4, 0, 1, 0xdfe4dc, .3); break
      case 'earth': this.motes.add(DUST, px, y, pz, some(.5), .4, some(.5), .8, .14, .45, 0, 1, 0xbfa680, .4); break
      case 'blood': this.motes.add(EMBER, px, y, pz, some(.2), .8, some(.2), .8, .07, .02, -.3, .4, main, 1.2); break
      case 'gold': this.motes.add(STAR, px, y + random(), pz, 0, .2, 0, .5, .13, .03, 0, 0, pale, 1.2); break
      case 'holy': this.motes.add(EMBER, px, y, pz, some(.15), .8 + random() * .4, some(.15), 1.1, .065, .02, -.2, .3, pale, 1.3); break
      default: this.motes.add(EMBER, px, y, pz, some(.3), .9, some(.3), .8, .06, .02, -.2, .5, main, 1.3)
    }
  }

  // ---- larger things -------------------------------------------------------------------------------------------
  /** The ground bursts open and everything on it jumps. */
  quake(x: number, z: number, r: number, size = 1) {
    this.busy(1); this.cracks(x, z, r, 7); this.ring(x, z, .3, r * 1.05, 0xe0c49a, .5, .9); this.ring(x, z, .2, r * .7, 0xfff0d6, .36, .6); this.skirt(x, z, r, 20, 0xc2a982, .55)
    for (let k = this.some(r * 6); k > 0; k--) { const a = random() * 6.28, d = r * (.15 + random() * .8), late = d / r * .16; this.motes.add(random() < .55 ? STONE : CHIP, x + cos(a) * d, .06, z + sin(a) * d, cos(a) * .9, 2.8 + random() * 2.6, sin(a) * .9, 1.4, (.08 + random() * .11) * size, .08, 12, .3, random() < .5 ? 0x94806a : 0x7a6a58, 1, 0, late) }
    // A few slabs that are heavier than the rest, and the earth that comes up with them.
    for (let k = this.some(2 + r * 1.6); k > 0; k--) { const a = random() * 6.28, d = r * (.2 + random() * .55), late = d / r * .16; this.motes.add(STONE, x + cos(a) * d, .1, z + sin(a) * d, cos(a) * 1.3, 3.4 + random() * 1.8, sin(a) * 1.3, 1.7, (.2 + random() * .12) * size, .17 * size, 11, .2, random() < .5 ? 0x8a7862 : 0x6c5e4e, 1, 0, late); this.motes.add(DUST, x + cos(a) * d, .2, z + sin(a) * d, cos(a) * .7, 1.7 + random(), sin(a) * .7, 1.1 + random() * .5, .3 * size, 1.15 * size, -.05, 1.6, 0xb49a78, .52, 0, late) }
  }
  /** Ice bursts. */
  shatter(x: number, y: number, z: number, size = 1) { this.busy(.6); this.spray(SHARD, x, y, z, 0xdff2ff, 18 * size, 4.2, { size: .15 * size, end: .08, life: 1, gravity: 9, up: .8, power: 1 }); this.spray(FLAKE, x, y, z, 0xffffff, 8 * size, 1.8, { size: .1, life: 1.4, gravity: .6 }); this.spray(CHIP, x, y, z, 0xbfe0f4, 10 * size, 3.6, { size: .13 * size, end: .1, life: 1.4, gravity: 11, up: .9, power: 1.3 }); for (let k = this.some(4); k > 0; k--) this.motes.add(DUST, x + some(.5), y, z + some(.5), some(1.6), .5, some(1.6), .8, .3 * size, 1 * size, 0, 2, 0xeaf5fc, .45); this.star(x, y, z, 1.1 * size, 0xe8f7ff, .22) }
  /** Splinters of wood, straw, armour: whatever a thing was made of. */
  wreck(x: number, y: number, z: number, tone: Paint, n = 12, size = 1) { this.spray(SPLINT, x, y, z, tone, n, 3.6 * size, { size: .2 * size, end: .16, life: 1.5, gravity: 10, up: .9 }); this.spray(CHIP, x, y, z, between(tone, 0x3a2c20, .4), n * .6, 3, { size: .09 * size, end: .06, life: 1.3, gravity: 11, up: .8 }) }
  bones(x: number, y: number, z: number, n = 7) { this.spray(BONE, x, y, z, 0xe2d9c0, n, 2.8, { size: .15, end: .13, life: 1.6, gravity: 10, up: .9 }) }
  feathers(x: number, y: number, z: number, tone: Paint, n = 8, speed = 2) { this.spray(PLUME, x, y, z, tone, n, speed, { size: .17, end: .15, life: 2.2, gravity: 1, drag: 1.8 }) }
  petals(x: number, y: number, z: number, tone: Paint, n = 8) { this.spray(PETAL, x, y, z, tone, n, 1.8, { size: .1, end: .08, life: 1.8, gravity: .9, drag: 1.6 }) }
  ashes(x: number, y: number, z: number, n = 9) { this.spray(ASH, x, y, z, 0x5a524c, n, 1.2, { size: .11, end: .06, life: 1.7, gravity: -.35, drag: 1.1, power: 1.4 }) }
  skull(x: number, y: number, z: number, tone: Paint = 0xb9a4e0, size = .3) { this.motes.add(SKULL, x, y, z, 0, .7, 0, 1.1, size * .6, size, 0, .6, ink(tone).p, .9) }
  /** Little signs that somebody has been made stronger, or weaker. */
  lift(x: number, y: number, z: number, tone: Paint, n = 4, r = .4) { for (let k = this.some(n); k > 0; k--) this.motes.add(RISE, x + some(r * 2), y + random() * .6, z + some(r * 2), 0, .9, 0, .75, .12, .15, 0, .4, ink(tone).p, 1.1, 0, random() * .3) }
  sap(x: number, y: number, z: number, tone: Paint, n = 4, r = .4) { for (let k = this.some(n); k > 0; k--) this.motes.add(SINK, x + some(r * 2), y + .5 + random() * .6, z + some(r * 2), 0, -.8, 0, .75, .12, .13, 0, .4, ink(tone).p, 1, 0, random() * .3) }
  heal(x: number, y: number, z: number, size = 1, n = 6) { for (let k = this.some(n); k > 0; k--) this.motes.add(PLUS, x + some(.9 * size), y + random() * .5, z + some(.9 * size), 0, .8 + random() * .5, 0, 1, .11, .15, -.1, .3, 0xb8d890, 1.1, 0, random() * .3) }
  /** Shells of light around somebody. */
  shell(x: number, y: number, z: number, r: number, tone: Paint, seconds = .5, high = 1, kind: 'blast' | 'globe' | 'frost' | 'hush' | 'wave' = 'blast', power = .6) { this.domes.keepBall(this.now, seconds, { blast: BLAST, globe: GLOBE, frost: FROSTED, hush: HUSH, wave: WAVE }[kind], x, y, z, r, ink(tone).l, power, high) }
  wall(x: number, z: number, r: number, high: number, tone: Paint, seconds = .6, kind: 'fence' | 'halo' | 'spin' | 'blaze' | 'twister' = 'fence', power = .6) { this.domes.keepTube(this.now, seconds, { fence: FENCE, halo: HALO, spin: SPIN, blaze: BLAZE, twister: TWISTER }[kind], x, 0, z, r, high, ink(tone).l, power) }
  /** Many arrows out of the sky, one after the other, in a circle. `hit` hears where each of them goes in. */
  volley(x: number, z: number, r: number, n: number, seconds: number, tone: Paint = 0xf0dcae, hit?: (x: number, z: number) => void) {
    for (let k = 0; k < n; k++) { const a = random() * 6.28, d = r * Math.sqrt(random()), tx = x + cos(a) * d, tz = z + sin(a) * d, late = k / n * seconds; this.streak(tone, .035, .22, (u, o) => { o.x = tx - 1.6 * (1 - u); o.y = .1 + 7 * (1 - u); o.z = tz + .5 * (1 - u) }, { kind: LIGHTLINE, tail: .1, late, head: false, power: 1, land: () => { hit?.(tx, tz); if (random() < .6) this.spray(DUST, tx, .1, tz, 0xcbb692, 2, .8, { size: .12, end: .35, life: .5, power: .5 }) } }) }
  }
  /** Something that holds two together for a while. */
  tie(from: () => { x: number; y: number; z: number } | null, to: () => { x: number; y: number; z: number } | null, tone: Paint, wide: number, seconds: number, kind = TETHER, sag = 0) { const c = ink(tone).l, seed = random(); this.run(seconds, (k, f) => { const a = from(), b = to(); if (a && b) f.strands.span(a.x, a.y, a.z, b.x, b.y, b.z, wide, c, 1.1 * min(1, k * 8, (1 - k) * 5), kind, sag, seed) }) }
  /** The trail of something burning, smoking or magical that keeps moving. */
  tail(track: Track, tone: Paint, wide: number, long: number, kind: 'fire' | 'smoke' | 'magic' | 'light' | 'wind', power = 1, seed = .3) { const [points, steps] = track.recent(this.now, long); this.strands.line(points, steps, kind === 'smoke' ? wide * 2.2 : wide * .1, wide, ink(tone).l, power, { fire: BURNING, smoke: SMOKY, magic: ARCANE, light: LIGHTLINE, wind: WINDY }[kind], seed) }
  pool(x: number, z: number, r: number, tone: Paint, a = 1) { this.marks.put(POOL, x, z, r, ink(tone).l, a) }
  dispose() { this.marks.dispose(); this.strands.dispose(); this.domes.dispose(); this.motes.dispose(); this.timers.length = this.runs.length = 0 }
}
