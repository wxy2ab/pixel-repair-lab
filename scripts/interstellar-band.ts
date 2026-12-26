// The players of the score of Interstellar Defense and the rooms they play in. Everything is worked out sample by sample: strings
// that are plucked or bowed, a hum behind closed lips, glass, metal, stone, shells, wood and low drums. Nothing is recorded and
// nothing is downloaded, and the dice always fall the same way, so the same score always gives the same files.
import type { Player } from '../src/web/minigames/interstellar-defense/score/score'

export const RATE = 48000
const TAU = Math.PI * 2
/** One note on its way to a player: when it starts, how long it is held, how high, how loud (0 to 1), and where it sits from left (-1) to right (1). */
export interface Tone { at: number; s: number; hz: number; v: number; pan: number }
export type Dice = () => number
export function dice(seed: number): Dice {
  let a = seed >>> 0
  return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
/** Two channels of the same length. */
export class Tape {
  readonly l: Float32Array; readonly r: Float32Array
  constructor(readonly n: number) { this.l = new Float32Array(n); this.r = new Float32Array(n) }
}
/** Equal power on both sides together, wherever something sits. */
const sides = (pan: number): [number, number] => { const a = (Math.max(-1, Math.min(1, pan)) + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)] }
/** What is left per sample of something that has become a thousand times quieter after `t60` seconds. */
const fading = (t60: number) => 10 ** (-3 / (t60 * RATE))
const cents = (c: number) => 2 ** (c / 1200)

// ---- waves that repeat ----------------------------------------------------------------------------
const TABLE = 4096, MASK = TABLE - 1
const SINE = Float64Array.from({ length: TABLE }, (_, i) => Math.sin(TAU * i / TABLE))
/** One round of a wave, from the strength of its partials. Their phases lie anywhere, or all of them would peak at once. */
function wave(hz: number, top: number, strength: (partial: number, hz: number) => number, roll: Dice): Float32Array {
  const table = new Float32Array(TABLE + 1), most = Math.min(600, Math.floor(top / hz))
  let power = 0
  for (let h = 1; h <= most; h++) {
    const g = strength(h, h * hz)
    if (g < 1e-5) continue
    power += g * g / 2
    for (let i = 0, k = Math.floor(roll() * TABLE); i < TABLE; i++, k = k + h & MASK) table[i] += g * SINE[k]
  }
  const even = power ? 1 / Math.sqrt(power) : 0
  for (let i = 0; i < TABLE; i++) table[i] *= even
  table[TABLE] = table[0]
  return table
}
/** A second-order lowpass seen from the side: how much of a frequency is left. */
const below = (hz: number, cut: number) => 1 / Math.sqrt(1 + (hz / cut) ** 4)

/** Many players on one note: voices a little apart in pitch and place, with a slow change between a dark and a bright wave. */
interface Choir { voices: number; apart: number; wide: number; rise: number; fall: number; cut: number; slope: number; top: number; sway?: readonly [hz: number, cents: number, after: number]; body?: (hz: number) => number; breath?: number }
function choir(tape: Tape, { at, s, hz, v, pan }: Tone, { voices, apart, wide, rise, fall, cut, slope, top, sway, body = () => 1, breath = 0 }: Choir, roll: Dice) {
  const start = Math.round(at * RATE), long = Math.round((s + fall) * RATE), up = Math.min(rise, s * .9) * RATE, down = fall * RATE, hold = long - down
  // Louder is brighter, as with every real string.
  const edge = cut * (.62 + .6 * v), dark = wave(hz, top, (h, f) => h ** -slope * below(f, edge * .62) * body(f), roll), bright = wave(hz, top, (h, f) => h ** -slope * below(f, edge * 1.5) * body(f), roll)
  for (let k = 0; k < voices; k++) {
    const spot = voices > 1 ? k / (voices - 1) * 2 - 1 : 0, [gl, gr] = sides(pan + spot * wide * (k % 2 ? 1 : .8)), own = hz * cents((roll() * 2 - 1) * apart), g = v * .5 / Math.sqrt(voices), late = Math.round(roll() * .03 * RATE)
    const drift = TAU * (.07 + roll() * .09) / RATE, turn = roll() * TAU, beat = sway ? TAU * sway[0] * (.9 + roll() * .2) / RATE : 0, swing = roll() * TAU, after = sway ? sway[2] * RATE : 1
    let phase = roll() * TABLE, step = own * TABLE / RATE, mix = .5
    for (let i = 0; i < long; i++) {
      if ((i & 31) === 0) {
        const wobble = sway ? sway[1] * Math.min(1, Math.max(0, i / after - .35) * 1.6) * Math.sin(swing + beat * i) : 0
        step = own * cents(wobble + 2.2 * Math.sin(turn + drift * i * 1.7)) * TABLE / RATE; mix = .5 + .42 * Math.sin(turn + drift * i)
      }
      const e = i < up ? .5 - .5 * Math.cos(Math.PI * i / up) : i > hold ? .5 + .5 * Math.cos(Math.PI * (i - hold) / down) : 1
      const j = Math.floor(phase), u = phase - j, a = dark[j] + (dark[j + 1] - dark[j]) * u, b = bright[j] + (bright[j + 1] - bright[j]) * u, x = (a + (b - a) * mix) * e * g, n = start + i + late
      phase += step; if (phase >= TABLE) phase -= TABLE
      if (n < tape.n) { tape.l[n] += x * gl; tape.r[n] += x * gr }
    }
  }
  if (breath) hiss(tape, { at, s: s + fall * .5, hz: Math.min(2600, hz * 3), v: v * breath, pan }, .8, rise, roll)
}
/** Air that passes by: noise around a pitch. */
function hiss(tape: Tape, { at, s, hz, v, pan }: Tone, narrow: number, rise: number, roll: Dice) {
  const [gl, gr] = sides(pan), start = Math.round(at * RATE), long = Math.round(s * RATE), up = rise * RATE, w = TAU * hz / RATE, alpha = Math.sin(w) / (2 * narrow), a0 = 1 + alpha, b0 = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < long; i++) {
    const x = roll() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2, e = Math.min(1, i / up) * Math.min(1, (long - i) / (long * .4)), n = start + i
    x2 = x1; x1 = x; y2 = y1; y1 = y
    if (n < tape.n) { tape.l[n] += y * e * v * gl; tape.r[n] += y * e * v * gr }
  }
}

// ---- strings that are plucked ---------------------------------------------------------------------
interface Pluck { bright: number; ring: number; place: number; slide?: number; sway?: number; damp?: number; nail?: number }
/** A wave runs up and down a string and loses a little at every turn, the high partials more than the low ones. */
function pluck(tape: Tape, { at, s, hz, v, pan }: Tone, { bright, ring, place, slide = 0, sway = 0, damp = 0, nail = .05 }: Pluck, roll: Dice) {
  const t60 = ring * (220 / hz) ** .5, last = Math.min(t60 * 1.15, damp ? s + damp * 1.1 : 99), long = Math.round(last * RATE), string = new Float32Array(long + 4)
  for (const [off, share, spot] of [[-1.4, .62, place], [1.7, .38, place * .7]] as const) {
    const f = hz * cents(off), period = RATE / f, w = TAU * f / RATE, high = TAU * 3000 / RATE
    // How much is left after one turn: at its own pitch, and at 3 kHz, where it has to be gone much sooner.
    const keep = 10 ** (-3 / (f * t60)), sharp = Math.min(t60 * .8, .2 + bright * 1.2), q = (10 ** (-3 / (f * sharp)) / keep) ** 2, c = 1 - q * Math.cos(high), a = hz > 1400 ? 0 : (c - Math.sqrt(Math.max(0, c * c - (1 - q) ** 2))) / (1 - q)
    const late = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w, own = Math.hypot(1 - a * Math.cos(w), a * Math.sin(w)) / (1 - a), gain = Math.min(.99996, keep * own)
    const size = Math.floor(period - late - .2), rest = period - late - size, pass = (1 - rest) / (1 + rest), line = new Float32Array(size)
    // The shape of the string when it is let go: the farther from the bridge, the rounder.
    const most = Math.min(90, Math.floor(11000 / f)), edge = (650 + 4600 * bright) * (.55 + .75 * v)
    for (let h = 1; h <= most; h++) {
      const g = Math.sin(Math.PI * h * spot) / h ** .8 / (1 + (h * f / edge) ** 2) * (.85 + roll() * .3), turn = roll() * .9
      for (let i = 0; i < size; i++) line[i] += g * Math.sin(TAU * h * i / period + turn)
    }
    let mean = 0, power = 0
    for (const x of line) mean += x / size
    for (let i = 0; i < size; i++) { line[i] -= mean; power += line[i] ** 2 / size }
    const even = share / Math.sqrt(power || 1)
    let k = 0, lp = 0, x1 = 0, y1 = 0
    for (let i = 0; i < long; i++) {
      const x = line[k]
      string[i] += x * even
      lp = (1 - a) * x + a * lp
      const y = pass * lp + x1 - pass * y1
      x1 = lp; y1 = y; line[k] = y * gain; k = k + 1 === size ? 0 : k + 1
    }
  }
  const [gl, gr] = sides(pan), start = Math.round(at * RATE), stop = damp ? Math.round(s * RATE) : long, hush = damp ? fading(damp) : 1, open = .0014 * RATE
  let pos = 0, e = 1, soft = 0
  for (let i = 0; pos < long - 1; i++) {
    const j = Math.floor(pos), u = pos - j, x = string[j] + (string[j + 1] - string[j]) * u, n = start + i, t = i / RATE
    // The nail on the string: hardly more than a breath, but without it nobody believes in a hand.
    soft += (roll() * 2 - 1 - soft) * .36
    const y = (x * .5 + (t < .02 ? soft * nail * 4 * (1 - t / .02) : 0)) * v * e * Math.min(1, i / open)
    if (n >= tape.n) break
    tape.l[n] += y * gl; tape.r[n] += y * gr
    pos += slide || sway ? cents(slide * Math.exp(-t / .05) + sway * Math.min(1, Math.max(0, t - .3) * 2.5) * Math.sin(TAU * 5.1 * t)) : 1
    if (i > stop) e *= hush
  }
}

// ---- things that are struck -----------------------------------------------------------------------
/** A part of a struck thing that sounds on its own: its pitch against the note, its strength, and how long it lasts at 440 Hz. */
type Mode = readonly [ratio: number, gain: number, t60: number]
interface Struck { modes: readonly Mode[]; soft?: number; click?: readonly [hz: number, gain: number, s: number]; drop?: readonly [share: number, s: number]; beat?: number; short?: number }
function strike(tape: Tape, { at, hz, v, pan }: Tone, { modes, soft = .002, click, drop, beat = 0, short = .3 }: Struck, roll: Dice) {
  const [gl, gr] = sides(pan), start = Math.round(at * RATE), up = soft * RATE
  for (const [m, [ratio, gain, t60]] of modes.entries()) {
    // Whatever is struck softly has fewer high partials.
    const own = hz * ratio, g = gain * v * (m ? .35 + .65 * v : 1) * .5, lasts = t60 * (440 / hz) ** short
    if (own > 9000 || g < 1e-5) continue
    for (const [off, share] of beat && m < 2 ? [[-beat / 2, .55], [beat / 2, .45]] as const : [[0, 1]] as const) {
      const long = Math.round(lasts * 1.1 * RATE), fade = fading(lasts)
      let e = g * share, phase = roll() * .4, step = TAU * (own + off) / RATE
      const plain = step
      for (let i = 0; i < long; i++) {
        const n = start + i
        if (n >= tape.n) break
        if (drop && (i & 7) === 0) step = plain * (1 + drop[0] * Math.exp(-i / RATE / drop[1]))
        const x = Math.sin(phase) * e * (i < up ? .5 - .5 * Math.cos(Math.PI * i / up) : 1)
        phase += step; e *= fade; tape.l[n] += x * gl; tape.r[n] += x * gr
      }
    }
  }
  if (click) hiss(tape, { at, s: click[2], hz: click[0] * (.9 + roll() * .2), v: v * click[1], pan }, .9, .0006, roll)
}

// ---- the hum --------------------------------------------------------------------------------------
type Formant = readonly [hz: number, gain: number, q: number]
interface Hum { formants: readonly Formant[]; singers: number; wide: number; glide: number; sway: number; growl?: number; slope?: number; rise?: number; air?: number }
/** Sings a line in one breath as long as its notes touch, sliding from one to the next, with lips that hardly open. */
function hum(tape: Tape, line: readonly Tone[], { formants, singers, wide, glide, sway, growl = 0, slope = 1.25, rise = .13, air = .012 }: Hum, roll: Dice) {
  const breaths: Tone[][] = []
  for (const tone of line) { const last = breaths.at(-1)?.at(-1); if (last && tone.at - last.at - last.s < .08) breaths.at(-1)!.push(tone); else breaths.push([tone]) }
  for (const notes of breaths) for (let k = 0; k < singers; k++) {
    const { at, pan } = notes[0], end = notes.at(-1)!.at + notes.at(-1)!.s, off = (roll() * 2 - 1) * 6, late = roll() * .045, throat = 1 + (roll() * 2 - 1) * .07, [gl, gr] = sides(pan + (singers > 1 ? (k / (singers - 1) * 2 - 1) * wide : 0))
    const start = Math.round((at + late) * RATE), fall = .24, long = Math.round((end - at + fall) * RATE), lowest = Math.min(...notes.map(n => n.hz)), table = wave(lowest, 5200, h => h ** -slope, roll), pace = 4.7 + roll() * .9, turn = roll() * TAU, slow = roll() * TAU
    const bank = formants.map(([hz, gain, q]) => { const w = TAU * hz * throat / RATE, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha; return { b: alpha / a0 * gain, a1: -2 * Math.cos(w) / a0, a2: (1 - alpha) / a0, x1: 0, x2: 0, y1: 0, y2: 0 } })
    let n = 0, phase = roll() * TABLE, pitch = Math.log2(notes[0].hz) - .035, e = 0, shiver = 0, rough = 0, step = 0, level = 0, half = 0
    const ease = 1 - Math.exp(-1 / (glide * RATE / 16)), g = .9 / Math.sqrt(singers)
    for (let i = 0; i < long; i++) {
      const t = i / RATE + at
      if ((i & 15) === 0) {
        while (n + 1 < notes.length && t >= notes[n + 1].at) n++
        const note = notes[n], into = t - note.at, left = end - t
        pitch += (Math.log2(note.hz) - pitch) * ease
        shiver += ((roll() * 2 - 1) * 9 - shiver) * .012
        const grown = Math.min(1, Math.max(0, into - .28) * 1.7)
        step = 2 ** (pitch + (off + shiver + sway * grown * Math.sin(turn + TAU * pace * t)) / 1200) * TABLE / RATE
        // Between two notes the lips close for a moment.
        const lips = n && into < .09 ? .62 + .38 * into / .09 : 1, swell = .86 + .14 * Math.sin(slow + t * .9)
        level = note.v * lips * swell * Math.min(1, (t - at) / rise) * (left < 0 ? Math.max(0, 1 + left / fall) : 1)
      }
      e += (level - e) * .0016
      const j = Math.floor(phase), u = phase - j
      rough += (roll() * 2 - 1 - rough) * .5
      half += step * .5; if (half >= TABLE) half -= TABLE
      const x = (table[j] + (table[j + 1] - table[j]) * u) * (1 - growl + growl * SINE[Math.floor(half) & MASK]) + rough * air * 12
      phase += step; if (phase >= TABLE) phase -= TABLE
      let y = 0
      for (const f of bank) { const o = f.b * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = o; y += o }
      const m = start + i
      if (m < tape.n) { tape.l[m] += y * e * g * gl; tape.r[m] += y * e * g * gr }
    }
  }
}
/** Lips closed: a warm murmur with nearly nothing above it. */
const MURMUR: readonly Formant[] = [[290, 1, 2.2], [560, .7, 3], [1050, .32, 5], [2250, .12, 8], [3100, .06, 9]]
/** Slightly open, as in "oo". */
const OO: readonly Formant[] = [[340, 1, 2.4], [820, .5, 4], [2300, .11, 8], [3100, .06, 9]]
/** Far below: a chest as large as a house. */
const CHEST: readonly Formant[] = [[130, 1, 1.2], [235, .95, 2], [420, .5, 3], [760, .16, 4]]

// ---- the players ----------------------------------------------------------------------------------
type Each = (tape: Tape, tone: Tone, roll: Dice) => void
const strings = (more: Partial<Choir>): Each => (tape, tone, roll) => choir(tape, tone, { voices: 6, apart: 7, wide: .55, rise: .22, fall: .42, cut: 3000, slope: .85, top: 12000, sway: [5.3, 10, .5], breath: .012,
  // A wooden body: two warm bumps, and a dip where a synthesizer would bite.
  body: hz => 1 + .5 * Math.exp(-(((hz - 480) / 190) ** 2)) + .28 * Math.exp(-(((hz - 1050) / 260) ** 2)) - .4 * Math.exp(-(((hz - 2900) / 900) ** 2)), ...more }, roll)
const plucked = (how: Pluck): Each => (tape, tone, roll) => pluck(tape, tone, how, roll)
const struck = (how: Struck): Each => (tape, tone, roll) => strike(tape, tone, how, roll)

/** One note at a time. */
export const PLAYERS: Readonly<Partial<Record<Player, Each>>> = {
  /** A lute with silk strings: the voice of the keepers. */
  lute: plucked({ bright: .62, ring: 2.3, place: .19, slide: -14, sway: 7 }),
  /** The same hand, held short: a steady run that leaves room. */
  run: plucked({ bright: .4, ring: 1.2, place: .27, damp: .3, nail: .03 }),
  harp: plucked({ bright: .46, ring: 3.2, place: .36, nail: .02 }),
  bass: plucked({ bright: .3, ring: 3, place: .3, damp: .5, nail: .02 }),
  pad: (tape, tone, roll) => choir(tape, tone, { voices: 5, apart: 7, wide: .8, rise: 1.1, fall: 1.7, cut: 1300, slope: 1.05, top: 8000 }, roll),
  strings: strings({}),
  /** Many bows with mutes on: high, and still soft. */
  highstrings: strings({ voices: 7, rise: .5, fall: .8, cut: 2700, slope: 1, sway: [5.6, 9, .6], wide: .75, breath: .02 }),
  /** Short strokes that push on. */
  bows: strings({ voices: 5, rise: .03, fall: .16, cut: 2100, sway: undefined, breath: .02 }),
  celli: strings({ voices: 5, rise: .16, fall: .4, cut: 1700, slope: .9, wide: .35, sway: [4.9, 9, .5] }),
  bell: struck({ modes: [[1, 1, 3.4], [2.003, .2, 1.7], [2.76, .16, .9], [4.07, .09, .5], [5.4, .075, .3], [8.2, .035, .14]], beat: .7, soft: .0025, click: [2600, .06, .012] }),
  glass: struck({ modes: [[1, 1, 1.9], [2.32, .2, .8], [4.25, .1, .36], [6.63, .045, .16]], beat: 1.1, soft: .002, click: [3000, .07, .01] }),
  /** A wet finger on the rim of a glass. */
  rim: (tape, tone, roll) => choir(tape, tone, { voices: 3, apart: 4, wide: .5, rise: .34, fall: .7, cut: 2000, slope: 2, top: 7000, sway: [4.3, 5, .3], breath: .02 }, roll),
  /** Hollow wood with a tongue cut into it. */
  tongue: struck({ modes: [[1, 1, .42], [2.8, .16, .13], [5.1, .05, .06]], drop: [.035, .012], soft: .002, click: [1300, .16, .014] }),
  shell: struck({ modes: [[1, 1, .15], [2.41, .34, .08], [4.3, .14, .04]], drop: [.06, .006], soft: .0012, click: [2000, .3, .008] }),
  tine: struck({ modes: [[1, 1, .6], [2.0, .14, .26], [2.756, .24, .16], [5.404, .13, .07]], soft: .001, click: [2600, .12, .006] }),
  /** A bar that is damped with the other hand. */
  bar: struck({ modes: [[1, 1, .16], [2.756, .42, .07], [5.404, .16, .035]], soft: .0009, click: [2700, .16, .005] }),
  /** Slabs of stone that hang from a frame. */
  slab: struck({ modes: [[1, 1, .95], [1.51, .22, .5], [2.44, .3, .3], [4.1, .1, .12]], soft: .0015, click: [1700, .2, .01] }),
  boulder: struck({ modes: [[1, 1, .5], [1.63, .5, .28], [2.71, .3, .16], [4.4, .16, .09]], drop: [.12, .02], soft: .002, click: [620, .9, .05], short: .1 }),
  drum: struck({ modes: [[1, 1, .8], [1.59, .4, .34], [2.14, .22, .22], [2.65, .12, .16]], drop: [.55, .028], soft: .004, click: [420, .7, .04], short: 0 }),
  /** Knuckles on a thick door. */
  door: struck({ modes: [[1, 1, .3], [1.72, .5, .17], [2.9, .28, .1], [4.6, .12, .06]], drop: [.1, .012], soft: .002, click: [760, .7, .02], short: 0 }),
  skin: struck({ modes: [[1, 1, .3], [1.59, .5, .16], [2.3, .3, .1]], drop: [.2, .015], soft: .002, click: [1100, .8, .03], short: 0 }),
  tick: struck({ modes: [[1, 1, .035], [1.83, .5, .022], [.36, .7, .05]], soft: .0006, click: [1500, .5, .004], short: 0 }),
  /** Sand in a gourd. */
  sand: (tape, { at, hz, v, pan }, roll) => hiss(tape, { at, s: .07, hz, v: v * .5, pan }, .7, .016, roll),
}
/** Whole lines, because one note grows out of the other. */
export const SINGERS: Readonly<Partial<Record<Player, (tape: Tape, line: readonly Tone[], roll: Dice) => void>>> = {
  hum: (tape, line, roll) => hum(tape, line, { formants: MURMUR, singers: 3, wide: .22, glide: .05, sway: 17 }, roll),
  voices: (tape, line, roll) => hum(tape, line, { formants: OO, singers: 5, wide: .6, glide: .045, sway: 14, rise: .2 }, roll),
  mountain: (tape, line, roll) => hum(tape, line, { formants: CHEST, singers: 4, wide: .4, glide: .16, sway: 8, growl: .12, slope: 1.05, rise: .7, air: .006 }, roll),
}

// ---- rooms ----------------------------------------------------------------------------------------
export interface Room { /** Seconds until the lows, the middle and the highs have died away. */ low: number; mid: number; high: number; /** Seconds before the first answer comes back. */ wait: number }
/** Noise that dies away, a little more slowly at the bottom than at the top. That is what a large room is. */
function answer({ low, mid, high, wait }: Room, roll: Dice): Tape {
  const long = Math.ceil(Math.max(low, mid) * 1.05 * RATE), first = Math.round(wait * RATE), tape = new Tape(first + long)
  for (const out of [tape.l, tape.r]) {
    let a = 0, b = 0, c = 0, d = 0
    const ka = 1 - Math.exp(-TAU * 260 / RATE), kb = 1 - Math.exp(-TAU * 2200 / RATE), kc = 1 - Math.exp(-TAU * 7000 / RATE), fl = fading(low), fm = fading(mid), fh = fading(high), top = 1 - Math.exp(-TAU * 90 / RATE)
    let el = 1, em = 1, eh = 1
    for (let i = 0; i < long; i++) {
      const x = roll() * 2 - 1
      a += (x - a) * ka; b += (x - b) * kb; c += (x - c) * kc
      // Three bands with a pace of their own. The very lowest is left out, or the room starts to boom.
      const y = a * 2.1 * el + (b - a) * em + (c - b) * .55 * eh
      d += (y - d) * top; el *= fl; em *= fm; eh *= fh
      out[first + i] = (y - d) * Math.min(1, i / (.012 * RATE))
    }
    // A few walls nearby.
    for (let k = 0; k < 7; k++) out[first + Math.round((.004 + roll() * .055) * RATE)] += (roll() < .5 ? -1 : 1) * (1.6 - k * .16)
  }
  let power = 0
  for (const out of [tape.l, tape.r]) for (const x of out) power += x * x / 2
  for (const out of [tape.l, tape.r]) for (let i = 0; i < out.length; i++) out[i] /= Math.sqrt(power)
  return tape
}
/** Radix-2, in place. */
export class Fourier {
  private readonly cos: Float64Array; private readonly sin: Float64Array; private readonly turn: Uint32Array
  constructor(readonly n: number) {
    this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2); this.turn = new Uint32Array(n)
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(TAU * i / n); this.sin[i] = Math.sin(TAU * i / n) }
    const bits = Math.log2(n)
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= (i >> b & 1) << bits - 1 - b; this.turn[i] = r >>> 0 }
  }
  run(re: Float64Array, im: Float64Array) {
    const { n, cos, sin, turn } = this
    for (let i = 0; i < n; i++) { const j = turn[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2, step = n / size
      for (let from = 0; from < n; from += size) for (let k = 0, w = 0; k < half; k++, w += step) {
        const a = from + k, b = a + half, c = cos[w], s = -sin[w], xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi
      }
    }
  }
  /** Back again, not divided by `n`. */
  back(re: Float64Array, im: Float64Array) { this.run(im, re) }
}
/** Adds what comes back from the walls. Left and right are kept apart, but each wall hears a little of both. */
export function reverberate(dry: Tape, room: Room, share: number, seed: number): Tape {
  const walls = answer(room, dice(seed)), size = 2 ** Math.ceil(Math.log2(walls.n * 3)), block = size - walls.n, fourier = new Fourier(size), out = new Tape(dry.n)
  const hr = new Float64Array(size), hi = new Float64Array(size)
  hr.set(walls.l); hi.set(walls.r); fourier.run(hr, hi)
  for (let from = 0; from < dry.n; from += block) {
    const re = new Float64Array(size), im = new Float64Array(size), till = Math.min(block, dry.n - from)
    let any = false
    for (let i = 0; i < till; i++) { const l = dry.l[from + i], r = dry.r[from + i]; re[i] = l * .8 + r * .2; im[i] = r * .8 + l * .2; any ||= l !== 0 || r !== 0 }
    if (!any) continue
    fourier.run(re, im)
    // Two real signals travel in one complex one: taken apart, each multiplied with its own wall, and put together again.
    for (let k = 0; k <= size / 2; k++) {
      const m = (size - k) % size, xr = re[k], xi = im[k], yr = re[m], yi = im[m], pr = hr[k], pi = hi[k], qr = hr[m], qi = hi[m]
      const lr = (xr + yr) / 2, li = (xi - yi) / 2, rr = (xi + yi) / 2, ri = (yr - xr) / 2, ar = (pr + qr) / 2, ai = (pi - qi) / 2, br = (pi + qi) / 2, bi = (qr - pr) / 2
      const ur = lr * ar - li * ai, ui = lr * ai + li * ar, vr = rr * br - ri * bi, vi = rr * bi + ri * br
      re[k] = ur - vi; im[k] = ui + vr; re[m] = ur + vi; im[m] = vr - ui
    }
    fourier.back(re, im)
    const g = share / size
    for (let i = 0; i < size && from + i < out.n; i++) { out.l[from + i] += re[i] * g; out.r[from + i] += im[i] * g }
  }
  return out
}
