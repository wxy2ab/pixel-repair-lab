// The sounds of the battlefield, worked out sample by sample. No recording is loaded, so they are there without a network too.
// Nothing in this file knows about browsers: it fills arrays, and din.ts plays them.
import { Rng, clamp } from './rng'

/** Samples a second. Browsers play this on any device, and it is enough for everything up to the tinkle of ice. */
export const RATE = 24000
const TAU = Math.PI * 2

// ---- the workbench ---------------------------------------------------------------------------------------------------------

interface Shape {
  /** Seconds until it is at its loudest. */
  attack?: number
  /** How fast it dies away: 1 is slow, 9 almost at once. */
  fall?: number
  /** How fast it gets from the first pitch to the second. */
  slide?: number
}
/** Things that ring when they are struck: pitch, loudness and life of each part of the sound, beside the lowest. */
const BODIES = {
  wood: [[1, 1, 1], [1.83, .55, .6], [2.92, .3, .4]],
  metal: [[1, 1, 1], [1.47, .8, .9], [2.09, .7, .75], [2.56, .5, .6], [3.39, .45, .5], [4.23, .3, .4]],
  bell: [[1, 1, 1], [2, .5, .75], [2.76, .4, .55], [5.4, .22, .3]],
} as const

/** A filter whose pitch can be moved while it runs. */
class Sieve {
  private a = 0
  private b = 0
  private g = 0
  private k: number
  private norm = 1
  constructor(private kind: 'low' | 'band' | 'high', q = .8) { this.k = 1 / q }
  tune(f: number) { this.g = Math.tan(Math.PI * clamp(f, 20, RATE * .45) / RATE); this.norm = 1 / (1 + this.g * (this.g + this.k)) }
  run(x: number) {
    const v3 = x - this.b, v1 = this.norm * (this.a + this.g * v3), v2 = this.b + this.g * v1
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b
    return this.kind === 'low' ? v2 : this.kind === 'band' ? v1 * this.k : x - this.k * v1 - v2
  }
}

class Tape {
  d: Float32Array<ArrayBuffer>
  constructor(seconds: number, readonly rng: Rng) { this.d = new Float32Array(Math.ceil(seconds * RATE)) }
  private white() { return this.rng.next() * 2 - 1 }
  /** Adds something to a stretch of the tape: `run` is told how far along it is, from 0 to 1, and which sample this is. */
  private lay(at: number, seconds: number, gain: number, { attack = .002, fall = 5 }: Shape, run: (u: number, i: number) => number) {
    const { d } = this, from = Math.round(at * RATE), long = Math.round(seconds * RATE), n = Math.min(long, d.length - from), rise = Math.max(1, attack * RATE), fade = Math.exp(-fall / long)
    for (let i = 0, g = gain; i < n; i++, g *= fade) { const u = i / long; d[from + i] += run(u, i) * g * (i < rise ? i / rise : 1) * (1 - u) }
  }
  /** A tone that slides from one pitch to another. `wobble` shakes its pitch: how often a second, and by what share. */
  tone(at: number, seconds: number, f0: number, f1: number, gain: number, o: Shape & { wave?: 'sine' | 'saw' | 'tri'; wobble?: readonly [number, number] } = {}) {
    const { slide = 5, wave = 'sine', wobble } = o, near = Math.exp(-slide / (seconds * RATE))
    let p = 0, off = f0 - f1
    this.lay(at, seconds, gain, o, (_, i) => {
      p += (f1 + off) * (wobble ? 1 + wobble[1] * Math.sin(i / RATE * wobble[0] * TAU) : 1) / RATE
      off *= near
      return wave === 'sine' ? Math.sin(p * TAU) : wave === 'saw' ? 2 * (p % 1) - 1 : 1 - 4 * Math.abs(p % 1 - .5)
    })
  }
  /** Noise through a filter that moves from one pitch to another. `spit` tears it to pieces, so many times a second, as a spark does. */
  hiss(at: number, seconds: number, f0: number, f1: number, gain: number, o: Shape & { kind?: 'low' | 'band' | 'high'; q?: number; spit?: number } = {}) {
    const { slide = 4, kind = 'low', q = .8, spit } = o, sieve = new Sieve(kind, q)
    let level = 1, open = 1, goal = 1
    this.lay(at, seconds, gain, o, (u, i) => {
      if ((i & 15) === 0) {
        const f = f1 + (f0 - f1) * Math.exp(-slide * u)
        sieve.tune(f)
        // A narrow filter lets little through; what is left of a blast should still be heard.
        level = kind === 'high' ? 1 : Math.min(5, Math.sqrt(5000 / f))
        if (spit && this.rng.next() < spit * 16 / RATE * 2) goal = this.rng.next() < .5 ? .06 : .4 + this.rng.next() * .6
      }
      if (spit) open += (goal - open) * .06
      return sieve.run(this.white()) * level * open
    })
  }
  /** Little knocks strewn over a stretch of time, more of them at its beginning: crackling fire, falling stones, splinters of ice. */
  strew(at: number, seconds: number, n: number, f0: number, f1: number, short: number, long: number, gain: number, dirt = 0, lean = 1.7) {
    const { d, rng } = this
    for (let k = 0; k < n; k++) {
      const u = rng.next() ** lean, f = f0 * (f1 / f0) ** rng.next(), life = (short + (long - short) * rng.next()) * RATE, from = Math.round((at + u * seconds) * RATE), end = Math.min(d.length, from + Math.ceil(life * 5)), turn = 2 * Math.cos(f / RATE * TAU), fade = Math.exp(-1 / life)
      // Each sample of a sine follows from the two before it.
      for (let i = from, g = gain * (.2 + .8 * rng.next() ** 2) * (1 - .6 * u), v = 0, last = -Math.sin(f / RATE * TAU); i < end; i++, g *= fade) {
        d[i] += (v + (dirt ? this.white() * dirt : 0)) * g * (i < from + 6 ? (i - from) / 6 : 1)
        const next = turn * v - last
        last = v; v = next
      }
    }
  }
  /** Something is struck and rings. */
  struck(at: number, seconds: number, f: number, body: keyof typeof BODIES, gain: number, fall = 5) {
    for (const [ratio, share, life] of BODIES[body]) if (f * ratio < RATE * .45) this.tone(at, seconds * life, f * ratio * (1 + (this.rng.next() - .5) * .012), f * ratio, gain * share, { fall, attack: .0015 })
  }
  /** A string is let go. */
  pluck(at: number, seconds: number, f: number, gain: number, fall = 4) {
    const n = Math.round(RATE / f), string = Float32Array.from({ length: n }, () => this.white())
    this.lay(at, seconds, gain, { fall }, (_, i) => { const k = i % n, v = string[k]; string[k] = (v + string[(k + 1) % n]) * .497; return v })
  }
  /** `n` throats at once, each with a pitch of its own. `vowel` are the pitches at which the mouth lets the voice through. */
  throat(at: number, seconds: number, n: number, f0: number, f1: number, gain: number, vowel: readonly number[], o: Shape & { rasp?: number; wobble?: readonly [number, number] } = {}) {
    const { rasp = .3, wobble = [5, .03], slide = 2 } = o, { rng } = this
    const all = Array.from({ length: n }, () => ({ p: rng.next(), f: 0, k: n > 1 ? .72 + rng.next() * .62 : 1, w: wobble[0] * (.7 + rng.next() * .6), s: rng.next() * TAU })), mouth = vowel.map(f => { const s = new Sieve('band', 4.5); s.tune(f); return s }), share = 1 / Math.sqrt(n)
    this.lay(at, seconds, gain, o, (u, i) => {
      if ((i & 31) === 0) { const f = (f1 + (f0 - f1) * Math.exp(-slide * u)) / RATE; for (const a of all) a.f = f * a.k * (1 + wobble[1] * Math.sin(i / RATE * a.w * TAU + a.s)) }
      let v = this.white() * rasp
      for (const a of all) { a.p += a.f; if (a.p >= 1) a.p--; v += (2 * a.p - 1) * share }
      let s = v * .12
      for (let k = 0; k < mouth.length; k++) s += mouth[k].run(v) * (1 - k * .22)
      return s
    })
  }
  /** Overdrives everything so far, which makes a blast sound big on small loudspeakers as well. */
  drive(k: number) {
    const { d } = this
    let top = 0
    for (const v of d) top = Math.max(top, Math.abs(v))
    if (top) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / top * k)
  }
  /** The echo of the valley, which makes things large. */
  room(wet: number, long = .72) {
    const { d } = this, all = new Float32Array(d.length), door = new Float32Array(Math.round(.0053 * RATE))
    for (const s of [.0297, .0371, .0411, .0437]) {
      const wall = new Float32Array(Math.round(s * RATE))
      for (let i = 0, k = 0, low = 0; i < d.length; i++) { const v = wall[k]; low = v * .55 + low * .45; wall[k] = d[i] + low * long; if (++k === wall.length) k = 0; all[i] += v }
    }
    for (let i = 0, k = 0; i < d.length; i++) { const old = door[k], v = all[i] * .25 + old * .5; door[k] = v; if (++k === door.length) k = 0; d[i] += (old - v * .5) * wet }
  }
  /** Takes out what no loudspeaker can play, ends in silence, and is exactly as loud as asked for, in decibels. */
  finish(db: number) {
    const { d } = this, end = Math.round(.02 * RATE)
    let x0 = 0, y0 = 0
    for (let i = 0; i < d.length; i++) { const x = d[i]; y0 = x - x0 + .994 * y0; x0 = x; d[i] = y0 * Math.min(1, (d.length - i) / end) }
    let top = 0
    for (const v of d) top = Math.max(top, Math.abs(v))
    const k = Math.min(10 ** ((db - loudness(d)) / 20), .97 / (top || 1))
    for (let i = 0; i < d.length; i++) d[i] *= k
    return d
  }
}
/** How loud something seems, in decibels: its loudest tenth of a second, without the deep notes that ears hardly notice. */
export function loudness(d: Float32Array) {
  const n = Math.round(.1 * RATE), k = Math.exp(-TAU * 180 / RATE)
  let x1 = 0, y1 = 0, x2 = 0, y2 = 0, sum = 0, best = 0
  const past = new Float32Array(n)
  for (let i = 0; i < d.length; i++) {
    y1 = k * (y1 + d[i] - x1); x1 = d[i]
    y2 = k * (y2 + y1 - x2); x2 = y1
    const p = y2 * y2, j = i % n
    sum += p - past[j]; past[j] = p
    if (sum > best) best = sum
  }
  return 10 * Math.log10(best / n + 1e-12)
}

// ---- the sounds --------------------------------------------------------------------------------------------------------------

/** Sounds of a cast share a number of voices, so that a hundred arrows never drown out a giant. */
export type Cast = 'crowd' | 'shot' | 'blast' | 'beast' | 'call'
export interface Sound {
  /** Seconds, and how many versions of it there are. */
  long: number; many: number
  /** Loudness in decibels, see `loudness`. The clicks of the buttons in this app have about -27. */
  db: number
  cast: Cast
  /** Shortest pause between two of them, in seconds. */
  rest: number
  make: (t: Tape, r: Rng) => void
}
const sound = (long: number, many: number, db: number, cast: Cast, rest: number, make: Sound['make']): Sound => ({ long, many, db, cast, rest, make })
/** Fire that crackles. */
const crackle = (t: Tape, at: number, seconds: number, n: number, gain: number, lean = 1.4) => t.strew(at, seconds, n, 700, 3400, .0008, .003, gain, .6, lean)
/** Stones that tumble down. */
const stones = (t: Tape, at: number, seconds: number, n: number, gain: number, f = 1) => t.strew(at, seconds, n, 170 * f, 900 * f, .006, .022, gain, .5)
/** Shards of glass or ice. */
const shards = (t: Tape, at: number, seconds: number, n: number, gain: number, f = 1) => t.strew(at, seconds, n, 2100 * f, 7600 * f, .012, .075, gain)
/** The heart of every blast: a crack, a roar that sinks, and a push in the chest. */
const blast = (t: Tape, k: number) => {
  t.hiss(0, .012, 7000, 3000, .9, { kind: 'high', fall: 3 })
  t.hiss(0, .42 * k, 3400 / k, 90, 1, { slide: 7, fall: 4.5 })
  t.tone(0, .4 * k, 190 / k ** .7, 46 / k ** .5, 1, { slide: 9, fall: 3.6 })
}
const chime = (t: Tape, notes: readonly number[], gap: number, long: number, gain: number) => notes.forEach((f, i) => t.struck(i * gap, long, f, 'bell', gain * (1 - i * .06), 4.5))

export const SOUNDS = {
  // Many of these at once.
  clash: sound(.17, 5, -31.5, 'crowd', .075, (t, r) => { t.hiss(0, .03, 4200, 1700, .5, { kind: 'band' }); t.struck(0, .13, 820 + r.next() * 900, 'metal', .22, 6); t.tone(0, .06, 300, 130, .6) }),
  // Man against man: one blade sliding off another, a blow that lands on leather and mail, a shield that takes it, and somebody going down.
  scrape: sound(.4, 4, -33, 'crowd', .14, (t, r) => { const f = 1500 + r.next() * 700; t.hiss(0, .16, 3200, 6200, .5, { kind: 'band', attack: .012, slide: 3, fall: 3, q: 2.2 }); t.tone(0, .3, f, f * 1.28, .16, { slide: 3, attack: .01, fall: 4 }); t.struck(0, .34, f * .74, 'metal', .16, 5) }),
  thwack: sound(.18, 5, -34.5, 'crowd', .07, (t, r) => { t.tone(0, .1, 210 + r.next() * 60, 74, .9, { slide: 9, fall: 5 }); t.hiss(0, .045, 2300, 700, .6, { kind: 'band', fall: 5 }); t.struck(0, .05, 330 + r.next() * 120, 'wood', .3, 7) }),
  shield: sound(.26, 4, -31.5, 'crowd', .1, (t, r) => { t.struck(0, .14, 230 + r.next() * 60, 'wood', .8, 6); t.struck(0, .24, 640 + r.next() * 200, 'metal', .15, 6); t.hiss(0, .02, 3000, 1500, .5, { kind: 'band' }) }),
  tumble: sound(.42, 4, -33, 'crowd', .11, (t, r) => { t.tone(0, .16, 130, 48, .9, { slide: 9 }); t.hiss(0, .1, 900, 240, .5); for (let k = 0; k < 3; k++) t.struck(.03 + r.next() * .2, .12, 500 + r.next() * 900, 'metal', .06, 6) }),
  // The blow that everybody has been waiting for: the swing, the hit, and the ring it leaves in the air.
  smash: sound(.72, 4, -24.5, 'blast', .13, (t, r) => { t.hiss(0, .07, 900, 3600, .4, { kind: 'band', attack: .04, slide: 3, fall: 2 }); t.tone(.055, .24, 185, 44, 1.1, { slide: 10, fall: 4 }); t.hiss(.055, .11, 3600, 420, .8, { fall: 5 }); t.drive(2.1); t.struck(.055, .55, 900 + r.next() * 380, 'metal', .17, 4.5); t.room(.28) }),
  sizzle: sound(.34, 3, -39, 'crowd', .16, t => { t.hiss(0, .3, 5200, 2600, .22, { kind: 'high', attack: .02, fall: 3 }); crackle(t, 0, .28, 16, .6) }),
  clang: sound(.32, 4, -35, 'crowd', .11, (t, r) => { t.hiss(0, .014, 5000, 3000, .6, { kind: 'band' }); t.struck(0, .3, 560 + r.next() * 240, 'metal', .32, 6) }),
  ping: sound(.36, 3, -35, 'crowd', .13, (t, r) => { t.struck(0, .34, 1080 + r.next() * 320, 'bell', .4, 5); t.tone(0, .2, 420, 260, .3, { wobble: [46, .3] }) }),
  wood: sound(.15, 4, -32, 'crowd', .12, (t, r) => { t.struck(0, .13, 300 + r.next() * 130, 'wood', .8, 6); t.hiss(0, .018, 2600, 1300, .5, { kind: 'band' }); t.strew(.01, .06, 3, 500, 1500, .002, .006, .3) }),
  stone: sound(.2, 4, -32, 'crowd', .12, (t, r) => { t.hiss(0, .035, 3400, 1400, .7, { kind: 'band' }); t.tone(0, .06, 330 + r.next() * 90, 160, .7); stones(t, .01, .13, 6, .4, 1.6) }),
  iron: sound(.36, 4, -32, 'crowd', .13, (t, r) => { t.hiss(0, .012, 5200, 3600, .6, { kind: 'band' }); t.struck(0, .34, 400 + r.next() * 130, 'metal', .4, 5); t.tone(0, .06, 200, 110, .5) }),
  mithril: sound(.6, 3, -33, 'crowd', .14, (t, r) => { t.struck(0, .58, 930 + r.next() * 200, 'bell', .5, 4.5); t.hiss(0, .012, 7000, 5000, .4, { kind: 'high' }); t.tone(0, .06, 220, 120, .4) }),

  // What the towers and the hero shoot.
  arrow: sound(.24, 4, -35, 'shot', .085, (t, r) => { t.pluck(0, .12, 150 + r.next() * 70, .55, 5); t.hiss(.005, .2, 4200, 1300, .3, { kind: 'band', attack: .03, fall: 3, q: 1.2 }) }),
  bow: sound(.45, 3, -30, 'shot', .12, (t, r) => { t.pluck(0, .4, 72 + r.next() * 16, .9); t.struck(0, .09, 240, 'wood', .6, 6); t.hiss(.01, .26, 2400, 600, .3, { kind: 'band', attack: .03, fall: 3 }) }),
  pew: sound(.2, 4, -36, 'shot', .12, (t, r) => { const f = .9 + r.next() * .25; t.tone(0, .16, 1700 * f, 480 * f, .5, { slide: 3 }); t.tone(0, .12, 850 * f, 240 * f, .3, { slide: 3, wave: 'tri' }); t.hiss(0, .05, 7000, 5000, .12, { kind: 'high' }) }),
  gun: sound(.75, 3, -26, 'shot', .08, t => { blast(t, .72); t.drive(2.4); t.room(.35) }),
  grape: sound(.8, 2, -24.5, 'shot', .12, t => { blast(t, .8); t.strew(.015, .2, 30, 1500, 4600, .001, .004, .5, .4, 1); t.drive(2.2); t.room(.35) }),
  mortar: sound(.65, 2, -27, 'shot', .1, t => { t.tone(0, .26, 260, 64, 1, { slide: 6, fall: 4 }); t.hiss(0, .2, 640, 300, .55, { kind: 'band', q: 2.4 }); t.hiss(0, .012, 3000, 2000, .4, { kind: 'band' }); t.drive(1.8); t.room(.45) }),
  toss: sound(.42, 3, -31, 'shot', .12, t => { t.hiss(0, .38, 500, 1800, .5, { kind: 'band', attack: .08, fall: 3, slide: 3 }); t.tone(0, .1, 180, 90, .5); crackle(t, .03, .3, 14, .5) }),
  zap: sound(.42, 3, -28, 'shot', .1, (t, r) => { t.hiss(0, .012, 6000, 4000, .9, { kind: 'high' }); t.hiss(0, .34, 5600, 1700, .7, { kind: 'band', q: .6, fall: 3.2, spit: 130 }); t.tone(0, .3, 118 + r.next() * 30, 84, .4, { wave: 'saw', wobble: [61, .4], fall: 3 }) }),
  surge: sound(.7, 2, -26, 'shot', .2, t => { t.struck(0, .6, 620, 'bell', .34, 4); t.tone(0, .4, 1240, 310, .3, { wave: 'saw', slide: 3, wobble: [37, .06] }); t.hiss(0, .4, 4400, 900, .5, { kind: 'band', fall: 3, spit: 90 }); t.tone(0, .22, 170, 60, .7) }),
  beam: sound(.7, 2, -29, 'shot', .14, (t, r) => { const f = 523 * (r.next() < .5 ? 1 : 1.125); for (const [k, g] of [[1, .4], [1.5, .3], [2, .3], [3, .16]]) t.tone(0, .6, f * k * 1.012, f * k, g, { attack: .012, fall: 3.4 }); t.hiss(0, .3, 7000, 5200, .1, { kind: 'high', attack: .02, fall: 3 }) }),
  bless: sound(1.1, 2, -28, 'shot', .3, t => { chime(t, [784, 988, 1175, 1568], .055, .7, .4); t.hiss(0, .7, 6500, 4200, .06, { kind: 'high', attack: .1, fall: 3 }); t.room(.3) }),
  frost: sound(.8, 2, -29, 'shot', .2, t => { t.hiss(0, .5, 7000, 2300, .3, { kind: 'band', attack: .02, fall: 3, q: .7 }); shards(t, 0, .45, 34, .3); t.tone(0, .16, 1500, 620, .14) }),
  thunder: sound(1.7, 2, -22, 'blast', .1, (t, r) => {
    for (const at of [0, .03 + r.next() * .02, .085 + r.next() * .03]) t.hiss(at, .06, 9000, 1500, .9, { fall: 4 })
    t.hiss(.02, 1.5, 1100, 80, .75, { slide: 4, fall: 2.6, spit: 16 }); t.tone(.01, .7, 96, 34, .7, { fall: 3 }); t.drive(2.2); t.room(.5)
  }),

  // What bursts, breaks and falls down.
  pop: sound(.2, 4, -31, 'blast', .06, (t, r) => { t.tone(0, .09, 520 + r.next() * 160, 120, .9, { slide: 6 }); t.hiss(0, .07, 4200, 700, .6) }),
  burst: sound(.75, 3, -25, 'blast', .07, t => { blast(t, .85); t.drive(2.2); stones(t, .05, .4, 9, .12); t.room(.3) }),
  boom: sound(1.3, 3, -21, 'blast', .08, t => { blast(t, 1.6); t.hiss(.02, 1.1, 260, 110, .4, { fall: 3 }); t.drive(2.8); stones(t, .1, .8, 20, .1); t.room(.4) }),
  quake: sound(2.1, 2, -18.5, 'blast', .14, t => { blast(t, 2.4); t.hiss(.03, 1.9, 200, 80, .6, { fall: 2.6 }); t.drive(3.2); stones(t, .12, 1.4, 44, .11); t.room(.5) }),
  fireball: sound(1, 2, -24, 'blast', .1, t => { t.hiss(0, .36, 500, 2100, .6, { kind: 'band', attack: .05, slide: 5, fall: 3 }); t.hiss(.02, .85, 1700, 190, .8, { attack: .03, fall: 3.4 }); t.tone(0, .3, 130, 50, .8); t.drive(1.8); crackle(t, .05, .8, 44, .32) }),
  freeze: sound(1.4, 2, -21, 'blast', .2, t => { blast(t, .9); t.drive(1.8); t.hiss(0, .7, 7600, 2000, .3, { kind: 'band', fall: 3, q: .7 }); shards(t, .02, .8, 70, .3, .8); t.room(.35) }),
  rock: sound(1, 2, -22, 'blast', .1, t => { t.tone(0, .4, 150, 42, 1, { slide: 8 }); t.hiss(0, .28, 1900, 170, .8); t.drive(2); stones(t, .02, .7, 22, .34); t.room(.3) }),
  crack: sound(.6, 3, -26, 'blast', .16, (t, r) => { for (const at of [0, .04 + r.next() * .03]) { t.hiss(at, .03, 3600, 1300, .8, { kind: 'band' }); t.struck(at, .08, 250 + r.next() * 120, 'wood', .6) } stones(t, .03, .4, 12, .36); t.room(.2) }),
  splinter: sound(.8, 2, -25, 'blast', .14, (t, r) => { for (let k = 0; k < 9; k++) { const at = r.next() ** 1.5 * .4, f = 260 + r.next() * 420; t.struck(at, .1, f, 'wood', .5 * (1 - at), 6); t.hiss(at, .035, 3600, 1500, .4 * (1 - at), { kind: 'band' }) } t.tone(0, .16, 150, 62, .7); t.room(.2) }),
  crumble: sound(1, 2, -25, 'blast', .14, (t, r) => { stones(t, 0, .7, 34, .5); for (let k = 0; k < 4; k++) t.tone(.03 + k * .11 + r.next() * .05, .12, 170, 66, .7 - k * .12); t.hiss(0, .7, 1100, 260, .3, { fall: 3 }); t.room(.2) }),
  crash: sound(1.1, 2, -23, 'blast', .2, (t, r) => { for (let k = 0; k < 11; k++) { const at = r.next() ** 1.6 * .5; t.struck(at, .4, 330 + r.next() * 900, 'metal', .3 * (1 - at), 5) } t.hiss(0, .05, 6000, 2600, .6, { kind: 'band' }); t.tone(0, .2, 160, 60, .8); t.room(.25) }),
  glass: sound(1.5, 2, -21.5, 'blast', .3, t => { t.hiss(0, .05, 7000, 3600, .8, { kind: 'high' }); shards(t, 0, 1, 95, .36, .85); t.struck(0, .7, 740, 'bell', .3, 5); t.tone(0, .2, 180, 60, .6); t.room(.35) }),
  ruin: sound(2.8, 2, -18.5, 'blast', .3, (t, r) => {
    blast(t, 1.5)
    t.drive(2)
    for (let k = 0; k < 11; k++) { const at = .12 + 1.5 * (k / 11) ** .85 + r.next() * .09, g = .75 * (1 - k / 15); t.tone(at, .14, 150 + r.next() * 60, 58, g); t.hiss(at, .1, 1500, 240, g * .6); if (k % 3 === 0) t.struck(at, .1, 260 + r.next() * 200, 'wood', g * .4) }
    stones(t, .08, 2.1, 70, .3); t.hiss(0, 2.4, 300, 130, .4, { fall: 2 }); t.hiss(.2, 2.2, 1500, 700, .08, { kind: 'band', attack: .5, fall: 2 }); t.room(.35)
  }),

  // The giants, and the crowd's own noises.
  stomp: sound(1.6, 2, -17.5, 'beast', .15, t => { t.tone(0, .9, 118, 27, 1.2, { slide: 11, fall: 3 }); t.hiss(0, .5, 1500, 75, .9, { slide: 7 }); t.hiss(0, .02, 3600, 2000, .5, { kind: 'band' }); t.drive(3); stones(t, .04, .9, 34, .16, .8); t.room(.5) }),
  slam: sound(.45, 3, -27, 'beast', .16, (t, r) => { t.tone(0, .18, 150, 52, 1); t.hiss(0, .14, 1700, 260, .7); for (let k = 0; k < 4; k++) t.struck(r.next() * .1, .12, 700 + r.next() * 900, 'metal', .09, 6) }),
  swing: sound(.5, 2, -27, 'beast', .13, t => { t.hiss(0, .32, 380, 2100, .6, { kind: 'band', attack: .11, slide: 3, fall: 3, q: 1.4 }); t.tone(.12, .2, 160, 58, .8); t.hiss(.12, .1, 1500, 300, .5) }),
  butt: sound(.32, 3, -28, 'beast', .12, t => { t.tone(0, .2, 210, 70, 1); t.struck(0, .09, 420, 'wood', .5, 6); t.hiss(0, .05, 2400, 700, .5) }),
  roar: sound(1.5, 2, -22, 'beast', 1.1, (t, r) => { const f = 62 + r.next() * 18; t.throat(0, 1.3, 2, f * 1.35, f, 1, [290, 720, 1500], { attack: .14, fall: 1.7, rasp: .55, wobble: [23, .16] }); t.drive(2.4); t.room(.5) }),
  charge: sound(1.1, 2, -27, 'beast', .5, t => { t.tone(0, 1, 90, 460, .4, { wave: 'saw', slide: 1.4, attack: .6, fall: 1, wobble: [17, .05] }); t.hiss(0, 1, 400, 3000, .5, { kind: 'band', slide: 1.4, attack: .65, fall: 1, q: 1.6 }); crackle(t, .1, .9, 26, .3, .7) }),
  breath: sound(1.2, 2, -23, 'beast', .3, t => { t.hiss(0, 1.1, 2100, 700, .8, { attack: .07, fall: 2, spit: 34 }); t.hiss(0, 1.1, 320, 160, .8, { attack: .05, fall: 2 }); t.drive(1.7); crackle(t, 0, 1, 60, .28, 1) }),
  whoosh: sound(.55, 2, -29, 'beast', .14, t => { t.hiss(0, .5, 360, 1900, .7, { kind: 'band', attack: .14, slide: 3, fall: 2.6, q: 1.5 }) }),
  whistle: sound(.9, 2, -34, 'beast', .25, (t, r) => { const f = 1500 + r.next() * 300; t.tone(0, .85, f, f * .42, .5, { slide: 1.1, attack: .12, fall: .8, wobble: [7, .012] }) }),
  comet: sound(1.15, 2, -26, 'beast', .2, t => { t.hiss(0, 1.1, 3600, 500, .7, { kind: 'band', slide: 1.5, attack: .75, fall: .6, q: .9 }); t.tone(0, 1.1, 420, 90, .4, { wave: 'saw', slide: 1.5, attack: .75, fall: .6, wobble: [31, .05] }) }),
  drum: sound(.8, 2, -24, 'beast', .6, t => { for (const [at, g] of [[0, 1], [.19, .7]]) { t.tone(at, .34, 190, 62, g, { slide: 12, fall: 4 }); t.hiss(at, .035, 1500, 500, g * .5) } t.drive(1.7); t.room(.4) }),
  grave: sound(1.4, 2, -27, 'beast', .5, t => { t.throat(0, 1.2, 3, 92, 124, .8, [360, 620, 2100], { attack: .35, fall: 1.6, rasp: .8, wobble: [5.5, .05] }); stones(t, .05, .6, 14, .3, .7); t.room(.6) }),
  fall: sound(1.2, 2, -21, 'beast', .2, (t, r) => { t.tone(0, .5, 130, 36, 1.1, { slide: 9 }); t.hiss(0, .32, 1300, 110, .8); t.drive(2.2); for (let k = 0; k < 7; k++) t.struck(.03 + r.next() * .4, .22, 340 + r.next() * 700, 'metal', .07, 5); stones(t, .05, .6, 16, .16); t.room(.35) }),
  cry: sound(1.9, 2, -28, 'beast', 2, t => { t.throat(0, 1.7, 26, 150, 205, 1, [640, 1080, 2500], { attack: .3, fall: 1.5, rasp: .5, wobble: [6, .05], slide: 3 }); t.room(.5) }),

  // Signals for the player.
  hammer: sound(.62, 2, -29, 'call', .12, (t, r) => { [0, .13, .27].forEach((at, k) => { t.struck(at, .1, 430 + r.next() * 110, 'wood', .7 + k * .12, 6); t.tone(at, .07, 230, 120, .6); t.hiss(at, .012, 4000, 2600, .4, { kind: 'band' }) }) }),
  done: sound(.95, 1, -28, 'call', .1, t => { chime(t, [784, 1175], .1, .75, .5); t.struck(0, .08, 520, 'wood', .4, 6); t.room(.25) }),
  rise: sound(1.1, 1, -26, 'call', .1, t => { t.hiss(0, .4, 600, 2600, .4, { attack: .05, fall: 3.5 }); t.tone(0, .16, 140, 60, .7); chime(t, [523, 659, 784, 1047], .07, .6, .34); t.room(.3) }),
  crown: sound(2.2, 1, -23, 'call', .3, t => { t.hiss(0, .5, 600, 2800, .4, { attack: .06, fall: 3.5 }); t.tone(0, .3, 130, 48, .8); chime(t, [523, 659, 784, 1047, 1319, 1568], .075, 1.1, .3); for (const f of [262, 392, 523]) t.tone(.42, 1.5, f, f, .16, { wave: 'tri', attack: .1, fall: 2.4 }); shards(t, .4, 1.2, 26, .07, 1); t.room(.45) }),
  learnt: sound(1.7, 1, -25, 'call', .3, t => { chime(t, [587, 740, 880, 1175, 1480], .085, .9, .36); t.hiss(.1, 1, 6800, 4400, .05, { kind: 'high', attack: .3, fall: 2.5 }); t.room(.4) }),
  crystal: sound(1.1, 2, -23, 'call', .3, (t, r) => { t.struck(0, 1, 392 * (1 + (r.next() - .5) * .06), 'bell', .6, 4); shards(t, 0, .35, 12, .22, .9); t.tone(0, .25, 130, 48, .9); t.room(.35) }),
  horn: sound(2.2, 1, -23, 'call', 1, t => { for (const [f, g] of [[98, .5], [147, .4], [196, .35]]) { t.throat(0, .5, 2, f * .96, f, g, [420, 900, 1500], { attack: .06, fall: 1, rasp: .05, wobble: [5, .008], slide: 9 }); t.throat(.5, 1.5, 2, f * .97, f, g * 1.1, [440, 950, 1700], { attack: .08, fall: 1.7, rasp: .05, wobble: [5, .01], slide: 9 }) } t.room(.6) }),
  // A signal of its own for each manoeuvre. The wedge calls three times upwards, the snake winds, the wing opens in fifths, and the half moon stands on one note.
  spearcall: sound(1.15, 1, -23.5, 'call', .4, t => { for (const [at, f, long] of [[0, 349, .13], [.12, 440, .13], [.24, 587, .7]]) for (const [k, g] of [[1, .5], [2, .3], [3, .16]]) t.tone(at, long, f * k * .97, f * k, g, { wave: 'saw', slide: 14, attack: .015, fall: 2.2, wobble: [5.5, .006] }); t.tone(.24, .4, 150, 50, .8, { slide: 10 }); t.hiss(.2, .5, 500, 2600, .3, { kind: 'band', attack: .1, fall: 3 }); t.room(.45) }),
  snakecall: sound(1.5, 1, -24.5, 'call', .4, t => { for (const [at, f, long] of [[0, 294, .26], [.2, 349, .22], [.38, 311, .22], [.56, 392, .75]]) for (const [k, g] of [[1, .5], [2, .22], [3, .1]]) t.tone(at, long, f * k * .94, f * k, g, { wave: 'saw', slide: 7, attack: .03, fall: 2, wobble: [6, .012] }); t.hiss(.1, 1.1, 2400, 5200, .24, { kind: 'band', attack: .3, fall: 2, q: 1.8, spit: 22 }); t.room(.5) }),
  wingcall: sound(1.5, 1, -24, 'call', .4, t => { for (const [at, f] of [[0, 262], [.16, 392], [.32, 523]] as const) for (const [k, g] of [[1, .4], [2, .22], [3, .1]]) t.tone(at, 1.15 - at, f * k * .98, f * k, g, { wave: 'saw', slide: 12, attack: .03, fall: 1.7, wobble: [5, .006] }); t.hiss(.05, .6, 700, 3000, .3, { kind: 'band', attack: .2, fall: 3, q: 1.3 }); t.room(.5) }),
  mooncall: sound(1.9, 1, -23.5, 'call', .4, t => { for (const [k, g] of [[1, .55], [1.5, .3], [2, .25], [3, .12]]) t.tone(0, 1.6, 147 * k * .97, 147 * k, g, { wave: 'saw', slide: 12, attack: .05, fall: 1.4, wobble: [4.5, .006] }); for (const at of [0, .34]) { t.tone(at, .4, 150, 48, .9, { slide: 11 }); t.hiss(at, .05, 1500, 500, .4) } t.room(.5) }),
  // What a manoeuvre does to them: a block torn in two, a ring of shields that claps shut, banners that fly out on both sides.
  cleave: sound(1.7, 2, -19.5, 'call', .5, (t, r) => { t.hiss(0, .22, 500, 2800, .5, { kind: 'band', attack: .14, slide: 3, fall: 2 }); t.tone(.16, .7, 150, 34, 1.2, { slide: 9, fall: 3 }); t.hiss(.16, .7, 3200, 160, .9, { slide: 6, fall: 3.4 }); t.drive(2.3); for (let k = 0; k < 12; k++) { const at = .17 + r.next() ** 1.4 * .55; t.struck(at, .3, 420 + r.next() * 900, 'metal', .15 * (1.1 - at), 5) } stones(t, .2, .7, 14, .1); t.room(.45) }),
  lock: sound(1.5, 2, -21, 'call', .5, (t, r) => { for (let k = 0; k < 9; k++) { const at = k * .055 + r.next() * .014, g = .5 + k * .07; t.struck(at, .13, 240 + r.next() * 70, 'wood', g, 6); t.struck(at, .2, 620 + r.next() * 260, 'metal', g * .16, 6) } t.tone(.5, .7, 120, 40, 1.2, { slide: 9, fall: 3.4 }); t.hiss(.5, .22, 1900, 240, .8); t.struck(.5, .8, 392, 'bell', .16, 4); t.drive(1.7); t.room(.4) }),
  unfurl: sound(1, 2, -25.5, 'call', .4, (t, r) => { for (let k = 0; k < 4; k++) t.hiss(k * .1 + r.next() * .03, .16, 700 + k * 160, 240, .6 - k * .08, { kind: 'band', attack: .03, fall: 4, q: 1.1 }); t.tone(0, .22, 160, 60, .7); t.hiss(.05, .7, 500, 2300, .4, { kind: 'band', attack: .25, fall: 2.6, q: 1.3 }); t.room(.3) }),
  slither: sound(1.3, 2, -27.5, 'call', .4, t => { t.hiss(0, 1.2, 900, 3600, .6, { kind: 'band', attack: .4, slide: 2, fall: 1.6, q: 1.8, spit: 26 }); t.strew(.05, 1, 26, 500, 1500, .004, .012, .22, .4, 1) }),
  // One link more in the chain. din.ts plays it higher every time.
  link: sound(.9, 1, -26, 'call', .12, t => { t.struck(0, .5, 523, 'bell', .5, 4.5); t.struck(.07, .8, 784, 'bell', .45, 4); t.struck(0, .1, 1300, 'metal', .12, 6); t.tone(0, .16, 170, 64, .6); t.room(.25) }),
  // The whole army takes heart.
  hurrah: sound(2.2, 2, -21.5, 'call', 1.5, t => { for (const at of [0, .42]) { t.throat(at, 1.5, 26, 190, 262, 1, [760, 1220, 2700], { attack: .09, fall: 2, rasp: .4, wobble: [6, .04], slide: 4 }); t.tone(at, .4, 160, 52, .9, { slide: 11 }) } t.room(.5) }),
  // Nerves give way: voices that break, and arms thrown down.
  panic: sound(1.7, 3, -26, 'beast', .7, (t, r) => { t.throat(0, 1.4, 16, 330, 170, 1, [700, 1300, 2700], { attack: .07, fall: 1.7, rasp: .5, wobble: [8, .09], slide: 1.6 }); for (let k = 0; k < 8; k++) t.struck(.12 + r.next() * .8, .2, 600 + r.next() * 1100, 'metal', .1, 6); t.room(.35) }),
  yield: sound(1.9, 1, -24.5, 'call', .8, (t, r) => { for (let k = 0; k < 12; k++) { const at = r.next() ** 1.3 * .8; t.struck(at, .24, 480 + r.next() * 1000, 'metal', .2 * (1.1 - at), 5); t.tone(at, .06, 200, 90, .25) } for (const [f, at] of [[392, .5], [523, .72], [659, .94]] as const) for (const [k, g] of [[1, .3], [2, .12]]) t.tone(at, .85, f * k * .98, f * k, g, { wave: 'saw', slide: 12, attack: .03, fall: 2, wobble: [5, .005] }); t.room(.45) }),
  // A block breaks into a run, and one that falls into another shape.
  warcry: sound(1.3, 3, -28.5, 'beast', .45, t => { t.throat(0, 1.1, 14, 165, 236, 1, [720, 1180, 2600], { attack: .1, fall: 1.8, rasp: .45, wobble: [6, .05], slide: 3 }); t.room(.4) }),
  heave: sound(.7, 2, -28, 'call', .15, t => { for (let k = 0; k < 6; k++) { t.tone(k * .045, .08, 130 + k * 6, 60, .5); t.hiss(k * .045, .05, 800, 300, .35, { kind: 'band' }) } t.throat(.26, .3, 12, 250, 170, 1, [760, 1200, 2600], { attack: .015, fall: 3.4, rasp: .4 }); t.room(.3) }),
  // Orders, tactics and alarms.
  bugle: sound(.95, 1, -24, 'call', .4, t => { for (const [at, f, long] of [[0, 392, .16], [.14, 523, .16], [.28, 659, .55]]) for (const [k, g] of [[1, .5], [2, .25], [3, .14]]) t.tone(at, long, f * k * .97, f * k, g, { wave: 'saw', slide: 14, attack: .02, fall: 2.4, wobble: [5.5, .006] }); t.hiss(0, .2, 900, 2400, .25, { kind: 'band', attack: .05, fall: 4 }); t.room(.35) }),
  roll: sound(1.9, 1, -25.5, 'call', 1, t => { for (let k = 0; k < 9; k++) { const at = k < 6 ? k * .11 : .72 + (k - 6) * .24, g = .45 + k * .07; t.tone(at, .36, 170, 58, g, { slide: 12, fall: 4 }); t.hiss(at, .04, 1600, 500, g * .5) } t.drive(1.8); t.room(.45) }),
  sally: sound(1.4, 1, -23.5, 'call', .5, t => { t.hiss(0, .35, 900, 120, .9, { fall: 4 }); stones(t, 0, .5, 22, .35, .8); t.throat(.12, 1.1, 14, 170, 230, 1, [700, 1150, 2600], { attack: .1, fall: 2, rasp: .45, wobble: [6, .04], slide: 3 }); t.room(.35) }),
  rustle: sound(.7, 2, -27, 'call', .2, t => { t.hiss(0, .6, 5200, 2600, .6, { kind: 'high', attack: .04, fall: 3, spit: 60 }); crackle(t, 0, .4, 18, .4) }),
  alarm: sound(1.9, 1, -22.5, 'call', 1.5, t => { for (let k = 0; k < 6; k++) t.struck(k * .19, .8, k & 1 ? 622 : 784, 'bell', .5, 4); t.hiss(0, .01, 5000, 3000, .3, { kind: 'high' }); t.room(.35) }),
  heart: sound(.62, 1, -27, 'call', .3, t => { for (const [at, g] of [[0, 1], [.19, .72]]) { t.tone(at, .24, 96, 44, g, { slide: 9, fall: 4 }); t.tone(at, .1, 190, 90, g * .35, { slide: 9, fall: 5 }) } t.drive(1.5) }),
  cracker: sound(1.2, 3, -26, 'call', .1, (t, r) => { t.tone(0, .16, 420 + r.next() * 120, 80, .9, { slide: 7 }); t.hiss(0, .25, 3600, 300, .5); t.strew(.08, .9, 60, 1700, 5200, .0015, .006, .3, .3, 1.1); t.room(.4) }),
  downfall: sound(3.4, 1, -16.5, 'call', 3, t => { blast(t, 2.6); t.hiss(.05, 3, 220, 70, .6, { fall: 2.2 }); t.drive(3); shards(t, .02, 2, 150, .22, .8); t.struck(0, 2.4, 196, 'bell', .4, 3); t.tone(.1, 2.4, 392, 82, .22, { slide: 2, fall: 2, wobble: [6, .02] }); t.room(.6) }),
} satisfies Record<string, Sound>
export type Noise = keyof typeof SOUNDS
export const NOISES = Object.keys(SOUNDS) as Noise[]

/** Works out one version of a sound, always the same. The longest take some hundredths of a second. */
export function render(noise: Noise, version = 0) {
  const s: Sound = SOUNDS[noise]
  let seed = 7
  for (const c of `${noise}.${version}`) seed = seed * 31 + c.charCodeAt(0) >>> 0
  const rng = new Rng(seed), tape = new Tape(s.long, rng)
  s.make(tape, rng)
  return tape.finish(s.db)
}

/** What goes on all the time runs in loops that end as they begin: marching feet, beating wings, fire, and the noise of the battle. */
export const LOOPS = ['feet', 'wings', 'fire', 'fray'] as const
export type Loop = typeof LOOPS[number]
export function loop(kind: Loop) {
  const seconds = 4, n = seconds * RATE, over = RATE, rng = new Rng(kind.length * 977 + kind.charCodeAt(1)), tape = new Tape(seconds + 1, rng), some = (count: number, each: (at: number, k: number) => void) => { for (let k = 0; k < count; k++) each(rng.next() * (seconds + .8), k) }
  // Footfalls, no two alike.
  if (kind === 'feet') some(420, at => { const g = .03 + rng.next() ** 3 * .12; tape.tone(at, .06 + rng.next() * .08, 120 + rng.next() * 120, 62, g, { fall: 6 }); tape.hiss(at, .05, 700 + rng.next() * 900, 320, g * .8, { kind: 'band', fall: 6 }) })
  else if (kind === 'wings') some(34, at => tape.hiss(at, .2 + rng.next() * .12, 900 + rng.next() * 500, 260, .2 + rng.next() * .4, { kind: 'band', attack: .07, fall: 3, q: 1.1 }))
  else if (kind === 'fire') { tape.hiss(0, seconds + 1, 420, 420, .5, { attack: .001, fall: 0, spit: 14 }); crackle(tape, 0, seconds + .9, 380, .55, 1) }
  // Steel on steel far away, and hundreds of small thuds.
  else some(180, (at, k) => { const g = .1 + rng.next() ** 2 * .5; if (k % 3) { tape.tone(at, .05, 320, 130, g * .7); tape.hiss(at, .025, 3600, 1500, g * .5, { kind: 'band' }) } else tape.struck(at, .14, 700 + rng.next() * 1300, 'metal', g * .3, 6) })
  // What sticks out over the end is laid over the beginning.
  const long = tape.finish(-30), d = long.slice(0, n)
  for (let i = 0; i < over; i++) { const u = i / over; d[i] = long[i] * Math.sqrt(u) + long[n + i] * Math.sqrt(1 - u) }
  return d
}

/** A piece of work: a loop, or one version of a sound. */
export type Piece = [kind: Noise | Loop, version: number]
export const isLoop = (kind: Noise | Loop): kind is Loop => LOOPS.includes(kind as Loop)
export const make = ([kind, version]: Piece) => isLoop(kind) ? loop(kind) : render(kind, version)
