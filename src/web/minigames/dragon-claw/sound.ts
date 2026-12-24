// What the battle sounds like. Everything is synthesized, so nothing has to be downloaded.
//
// A cue is a handful of layers: tones and filtered noise with an envelope each. Cues go through one mixer
// with a little echo and a limiter, are placed left and right by where they happen on the screen, and give way
// to more important ones when too much goes on. Hundreds of soldiers are heard as one crowd, not one by one.
import { gameAudio } from '../../challengeSound'
import { aidById, MAX_LEVEL, resortById, UNITS } from './content'
import type { Battle, Fx } from './engine'

interface Shape {
  /** Seconds until full strength, and the share of its length a layer stays there before it dies away. */
  rise?: number; hold?: number
  /** A tremble: how often per second and how deep, 0 to 1. Fast ones growl. */
  shake?: readonly [hz: number, depth: number]
  /** Lowpass over a tone, to take the edge off a sawtooth. */
  cut?: number
}
interface Layer extends Shape { wave: OscillatorType | BiquadFilterType; noise: boolean; from: number; to: number; q: number; s: number; g: number; at: number }
const tone = (wave: OscillatorType, from: number, to: number, s: number, g: number, at = 0, shape: Shape = {}): Layer => ({ wave, noise: false, from, to, q: 0, s, g, at, ...shape })
const air = (wave: BiquadFilterType, from: number, to: number, q: number, s: number, g: number, at = 0, shape: Shape = {}): Layer => ({ wave, noise: true, from, to, q, s, g, at, ...shape })

const boom = (g: number, at = 0, s = .7, low = 82): Layer[] => [air('lowpass', 1300, 55, .5, s, g, at), tone('sine', low, 27, s * .85, g * 1.1, at, { rise: .004 }), air('bandpass', 2400, 500, .6, .07, g * .5, at, { rise: .001 })]
const crack = (g: number, at = 0, s = .5): Layer[] => [air('highpass', 5200, 1500, .5, .07, g * .75, at, { rise: .001 }), air('lowpass', 3200, 80, .5, s, g, at + .012), tone('sine', 98, 32, s * .8, g * .7, at + .01)]
const roll = (g: number, at: number, s: number): Layer[] => [air('lowpass', 420, 70, .8, s, g, at, { rise: .12, hold: .3, shake: [5.3, .7] }), air('lowpass', 170, 60, .8, s * 1.1, g, at + .1, { rise: .2, hold: .3, shake: [3.1, .6] })]
const roar = (g: number, from: number, top: number, s: number, at = 0): Layer[] => [
  tone('sawtooth', from, top, s, g * .8, at, { rise: s * .16, hold: .45, shake: [27, .75], cut: 900 }), tone('sawtooth', from * 1.51, top * 1.46, s * .9, g * .4, at + .02, { rise: s * .2, hold: .4, shake: [33, .7], cut: 1300 }),
  air('bandpass', 700, 360, .9, s, g * .9, at, { rise: s * .2, hold: .4, shake: [22, .6] })]
const drum = (g: number, at = 0): Layer[] => [tone('sine', 128, 46, .34, g, at, { rise: .003 }), air('lowpass', 900, 130, .5, .1, g * .5, at, { rise: .001 })]
const horn = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('sawtooth', hz * .97, hz, s, g * .55, at, { rise: .07, hold: .6, cut: hz * 5 }), tone('triangle', hz * .98, hz, s, g * .7, at, { rise: .06, hold: .6 }), tone('sine', hz * 1.5, hz * 1.5, s * .9, g * .22, at + .03, { rise: .09, hold: .5 })]
const bell = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('sine', hz, hz, s, g, at, { rise: .002 }), tone('sine', hz * 2.76, hz * 2.75, s * .5, g * .4, at, { rise: .002 }), tone('sine', hz * 5.4, hz * 5.38, s * .22, g * .22, at, { rise: .001 })]
const hammer = (g: number, at = 0, hz = 1): Layer[] => [air('bandpass', 2700 * hz, 1900 * hz, 5, .05, g * .9, at, { rise: .001 }), tone('triangle', 930 * hz, 900 * hz, .1, g * .35, at, { rise: .001 }), tone('sine', 190, 80, .09, g * .8, at, { rise: .002 })]
/** Pieces that come down after a crash. */
const rubble = (g: number, at: number, n: number, span: number): Layer[] => Array.from({ length: n }, (_, i) => { const t = ((i * .618 + .13) % 1) ** 1.4; return air('bandpass', 420 + (i * 379) % 900, 240 + (i * 211) % 400, 3, .06 + (i % 3) * .03, g * (1 - t * .65), at + t * span, { rise: .002 }) })
const coins = (g: number, n: number, gap: number): Layer[] => Array.from({ length: n }, (_, i) => tone('sine', [1976, 2637, 2349, 3136][i % 4], [1976, 2637, 2349, 3136][i % 4], .13, g * (.7 + (i % 3) * .15), i * gap, { rise: .002 }))
const chord = (g: number, notes: readonly number[], s: number, gap: number, at = 0): Layer[] => notes.flatMap((hz, i) => [tone('triangle', hz, hz, s, g, at + i * gap, { rise: .012, hold: .15 }), tone('sine', hz * 2, hz * 2, s * .7, g * .35, at + i * gap, { rise: .01 })])

interface Cue {
  layers: readonly Layer[]
  /** 3 is always heard, 0 is the first to go when it gets crowded. */
  rank: 0 | 1 | 2 | 3
  /** The same cue again only after so many seconds. */
  gap: number
  /** Share sent to the echo. */
  echo: number
}
const cue = (rank: Cue['rank'], gap: number, echo: number, ...layers: (Layer | Layer[])[]): Cue => ({ rank, gap, echo, layers: layers.flat() })

export const CUES = {
  // ---- setting out: every tower and dragon has a voice of its own
  'launch:wyvern': cue(1, .25, .3, air('bandpass', 420, 1500, .8, .34, .1, 0, { rise: .1 }), tone('sawtooth', 640, 1020, .3, .032, .05, { rise: .05, hold: .3, shake: [31, .6], cut: 2600 })),
  'launch:frost': cue(1, .3, .4, air('highpass', 3200, 6200, .8, .5, .045, 0, { rise: .16 }), tone('sine', 1480, 2090, .42, .026, .04, { rise: .1, shake: [13, .5] }), ...roar(.05, 210, 320, .5)),
  'launch:black': cue(2, .5, .45, ...roar(.16, 104, 56, 1.05), tone('sine', 62, 41, 1, .12, 0, { rise: .1, hold: .3 })),
  'launch:drake': cue(1, .3, .3, ...roar(.105, 190, 122, .6)),
  'launch:bone': cue(2, .5, .5, ...roar(.09, 128, 70, .9), air('bandpass', 1500, 700, 4, .8, .1, 0, { rise: .05, hold: .4, shake: [15, 1] }), tone('sine', 420, 196, .9, .035, .05, { rise: .2, shake: [6, .5] })),
  'launch:loong': cue(2, .6, .55, ...roar(.15, 116, 208, 1.35), ...horn(.05, 174.6, 1.1, .12), ...roll(.1, .2, 1.3)),
  'launch:emperor': cue(2, .6, .55, ...roar(.17, 92, 156, 1.4), ...horn(.045, 138.6, 1.1, .12), air('bandpass', 380, 900, .7, 1.2, .1, .1, { rise: .5 })),
  'launch:flame': cue(1, .3, .15, air('bandpass', 950, 420, .7, .52, .13, 0, { rise: .05, hold: .5, shake: [19, .35] }), air('lowpass', 260, 120, .7, .5, .12, 0, { rise: .04, hold: .5 })),
  'launch:bolt': cue(1, .2, .25, tone('triangle', 210, 74, .1, .13, 0, { rise: .002 }), tone('sawtooth', 330, 236, .22, .045, .01, { rise: .002, cut: 1500 }), air('bandpass', 900, 2600, 1.2, .3, .06, .04, { rise: .08 })),
  'launch:meteor': cue(1, .2, .4, ...boom(.13, 0, .45, 118), air('bandpass', 700, 260, 1, .5, .05, .08, { rise: .1 })),
  'launch:spark': cue(0, .2, .2, air('highpass', 2600, 5200, .7, .16, .03, 0, { rise: .06, shake: [47, .8] })),
  'launch:ember': cue(0, .2, .2, tone('sine', 150, 62, .16, .075, 0, { rise: .003 }), air('bandpass', 800, 300, .8, .2, .04)),
  // ---- and lands in its own way
  'impact:wyvern': cue(1, .12, .4, ...crack(.17, 0, .5)),
  'impact:bolt': cue(1, .1, .45, ...crack(.18, 0, .6), tone('sawtooth', 1700, 190, .12, .035, 0, { rise: .001, cut: 3800 })),
  'impact:frost': cue(1, .15, .5, air('highpass', 4200, 2600, .8, .34, .07, 0, { rise: .002 }), ...[2093, 2794, 3520, 3136, 4186].map((hz, i) => tone('sine', hz, hz * .985, .3, .024, i * .035, { rise: .002 })), tone('sine', 120, 48, .3, .11), ...rubble(.05, .08, 6, .5)),
  'impact:black': cue(2, .2, .6, air('bandpass', 260, 1300, 1.4, .16, .09, 0, { rise: .13 }), ...boom(.17, .13, .95, 62), tone('sawtooth', 73, 41, .9, .05, .13, { rise: .05, hold: .3, shake: [11, .6], cut: 420 })),
  'impact:drake': cue(1, .12, .4, ...boom(.16, 0, .75), air('bandpass', 1100, 420, .6, .7, .06, .03, { rise: .04, hold: .2, shake: [17, .6] })),
  'impact:bone': cue(2, .2, .6, ...boom(.13, 0, .8, 70), tone('sine', 392, 131, .9, .04, .03, { rise: .03, shake: [7, .6] }), tone('sine', 415, 139, .9, .03, .05, { rise: .03, shake: [5, .6] })),
  'impact:flame': cue(0, .2, .15, air('lowpass', 900, 160, .6, .3, .06, 0, { rise: .02 })),
  'impact:meteor': cue(2, .12, .5, ...boom(.21, 0, 1), ...rubble(.09, .2, 9, .8)),
  'impact:loong': cue(3, .4, .6, ...crack(.18, 0, .7), ...crack(.13, .07, .5), ...crack(.12, .15, .6), ...roll(.17, .2, 1.7)),
  'impact:emperor': cue(3, .4, .6, ...boom(.2, 0, 1.2, 70), ...boom(.12, .14, .9, 90), air('bandpass', 800, 300, .6, 1.5, .1, .08, { rise: .12, hold: .3, shake: [13, .5] }), ...roll(.1, .2, 1.4)),
  'impact:spark': cue(0, .15, .2, air('highpass', 4800, 2200, .6, .09, .045, 0, { rise: .001 }), tone('sawtooth', 1300, 240, .09, .02, 0, { rise: .001, cut: 3200 })),
  'impact:ember': cue(0, .15, .25, ...boom(.06, 0, .35, 110)),
  blast: cue(1, .12, .35, ...boom(.12, 0, .5, 100)),
  // ---- cores and their towers
  'turret:0': cue(1, .3, .3, tone('sawtooth', 210, 880, .1, .03, 0, { rise: .06, cut: 2400 }), ...crack(.1, .05, .3)),
  'turret:1': cue(1, .3, .3, air('bandpass', 420, 1200, .8, .16, .09, 0, { rise: .07 }), ...boom(.09, .08, .35, 120)),
  tower: cue(0, .16, .15, tone('triangle', 920, 260, .1, .035, 0, { rise: .002 }), air('bandpass', 2400, 900, 1, .08, .025)),
  slam: cue(1, .16, .25, tone('sine', 140, 44, .24, .13, 0, { rise: .002 }), air('lowpass', 1100, 130, .6, .2, .08, 0, { rise: .001 }), ...hammer(.04, .01, .7)),
  smash: cue(2, .2, .4, ...boom(.16, 0, .6, 74), ...rubble(.07, .1, 5, .4)),
  // ---- the crowd
  steel: cue(0, .05, .12, air('bandpass', 3900, 3300, 9, .05, .05, 0, { rise: .001 }), tone('triangle', 2630, 2590, .07, .008, 0, { rise: .001 }), tone('sine', 4120, 4080, .09, .006, 0, { rise: .001 })),
  arrows: cue(0, .11, .08, air('bandpass', 1500, 2900, 1.6, .09, .022, 0, { rise: .025 }), tone('triangle', 260, 170, .05, .014, 0, { rise: .002 })),
  fall: cue(1, .5, .2, air('lowpass', 700, 150, .7, .2, .09, 0, { rise: .003 }), ...hammer(.035, .04, .8), ...hammer(.028, .12, .62)),
  // ---- skills
  thunder: cue(3, .4, .6, ...Array.from({ length: 7 }, (_, i) => crack(.2 - i * .018, i * .05 + (i % 2) * .02, .5)).flat(), ...roll(.24, .3, 2.2)),
  firestorm: cue(3, .4, .55, air('bandpass', 2600, 420, 1.6, .4, .05, 0, { rise: .16 }), ...Array.from({ length: 9 }, (_, i) => boom(.13 - (i % 3) * .02, .35 + i * .16, .55, 96 - (i * 7) % 30)).flat(), air('bandpass', 620, 380, .6, 2, .09, .3, { rise: .5, hold: .4, shake: [15, .4] })),
  renewal: cue(3, .4, .6, ...chord(.045, [523.3, 659.3, 784, 1046.5, 1318.5], .9, .08), air('highpass', 5200, 7800, .7, 1.1, .016, .1, { rise: .5 })),
  bulwark: cue(3, .4, .6, ...bell(.09, 196, 1.9), ...bell(.05, 293.7, 1.6, .05), tone('triangle', 98, 98, 1.4, .09, 0, { rise: .05, hold: .3 })),
  rally: cue(3, .4, .45, ...[0, .2, .3, .5].flatMap((at, i) => drum(i === 3 ? .22 : .16, at)), ...horn(.075, 220, .42, .2), ...horn(.085, 329.6, .75, .6)),
  howl: cue(3, .4, .7, ...[[392, 0, 1.5], [466.2, .22, 1.35], [349.2, .4, 1.3]].flatMap(([hz, at, s]) => [tone('triangle', hz * .62, hz, s * .32, .06, at, { rise: .08, hold: .9 }), tone('triangle', hz, hz * .8, s * .75, .065, at + s * .29, { rise: .02, hold: .55, shake: [5.6, .2] })]), ...drum(.16)),
  rage: cue(3, .4, .55, ...[0, .13, .26].flatMap(at => drum(.2, at)), ...roar(.13, 146, 190, .95, .3), ...roar(.1, 185, 233, .85, .36), ...drum(.24, .4)),
  // ---- summons
  dragon: cue(3, .6, .7, ...roar(.2, 98, 214, 1.9), ...horn(.06, 146.8, 1.5, .15), ...horn(.05, 220, 1.3, .35), ...roll(.17, .3, 2.2)),
  hex: cue(3, .4, .7, tone('sawtooth', 311, 73, 1.2, .045, 0, { rise: .06, hold: .3, shake: [9, .6], cut: 1000 }), tone('sine', 330, 78, 1.2, .07, 0, { rise: .06, hold: .3 }), air('bandpass', 1500, 260, 2, 1.2, .08, 0, { rise: .25, shake: [7, .6] })),
  treasure: cue(3, .3, .4, ...coins(.045, 14, .055), ...chord(.03, [784, 987.8, 1174.7], .5, .07, .1)),
  // ---- the last resorts
  'wrath:0': cue(3, .5, .7, ...Array.from({ length: 11 }, (_, i) => crack(.21 - i * .009, i * .06 + (i * .037) % .05, .55)).flat(), ...roll(.32, .2, 3), tone('sine', 55, 27, 2.2, .2, 0, { rise: .02, hold: .3 })),
  'wrath:1': cue(3, .5, .7, air('bandpass', 3000, 340, 1.4, .34, .08, 0, { rise: .1 }), ...Array.from({ length: 10 }, (_, i) => boom(.18 - i * .008, .22 + i * .06, .7, 88 - (i * 11) % 34)).flat(), ...roll(.24, .4, 2.6), tone('sine', 52, 26, 2.2, .2, .2, { rise: .02, hold: .3 })),
  soul: cue(3, .5, .75, ...[146.8, 220, 293.7, 370, 440].map((hz, i) => tone('triangle', hz * .985, hz, 2.2, .055 - i * .006, i * .07, { rise: .35, hold: .45, shake: [5.2, .16] })), ...drum(.24), ...drum(.18, .24), ...bell(.05, 587.3, 1.6, .2)),
  charge: cue(3, .5, .55, ...[0, .16, .32, .48, .56, .64].flatMap((at, i) => drum(.14 + i * .018, at)), ...horn(.085, 196, .5, .1), ...horn(.09, 293.7, 1.05, .56), ...horn(.06, 392, 1, .62)),
  // ---- walls and buildings
  raze: cue(2, .15, .5, ...boom(.21, 0, 1.1, 74), air('bandpass', 900, 260, .7, 1.2, .11, .08, { rise: .08, hold: .15, shake: [12, .5] }), ...rubble(.12, .15, 13, 1.1)),
  gate: cue(3, .3, .55, ...boom(.22, 0, 1), ...[0, .06, .15].map(at => air('bandpass', 760, 300, 2.4, .13, .16, at, { rise: .001 })), tone('sawtooth', 96, 58, .5, .05, .1, { rise: .05, shake: [19, .8], cut: 700 }), ...rubble(.12, .2, 10, 1)),
  ruin: cue(1, .3, .45, tone('sawtooth', 118, 66, .5, .05, 0, { rise: .06, shake: [17, .9], cut: 800 }), ...rubble(.13, .2, 11, .9), air('lowpass', 520, 90, .6, .8, .12, .2, { rise: .03 })),
  corefall: cue(3, 1, .8, ...boom(.26, 0, 1.4, 66), ...crack(.15, .16, .8), ...boom(.24, .3, 2, 58), ...[.46, .62, .8, .98].flatMap(at => boom(.12, at, .7, 90)), ...roll(.24, .3, 3), ...rubble(.12, .4, 18, 2.2), ...bell(.08, 110, 2.6, .18)),
  // ---- the player's own yard
  build: cue(3, .1, .25, ...hammer(.13), ...hammer(.1, .11, 1.12), ...hammer(.13, .22, .94), tone('sine', 130, 58, .22, .15, .3, { rise: .003 }), air('lowpass', 700, 140, .6, .22, .07, .3)),
  upgrade: cue(3, .1, .5, ...hammer(.08), ...chord(.05, [392, 523.3, 659.3, 784], .42, .075, .05), air('highpass', 5000, 8200, .7, .6, .018, .1, { rise: .25 })),
  coreup: cue(3, .2, .65, ...drum(.2), ...chord(.055, [261.6, 392, 523.3, 659.3, 784, 1046.5], .75, .09, .05), ...bell(.05, 523.3, 1.5, .5), air('highpass', 4600, 8600, .7, 1.1, .022, .1, { rise: .5 })),
  summit: cue(3, .3, .7, ...drum(.22), ...drum(.18, .2), ...horn(.06, 261.6, .4, .2), ...horn(.07, 392, 1, .5), ...chord(.05, [523.3, 659.3, 784, 1046.5, 1318.5, 1568], .8, .07, .5), ...bell(.05, 1046.5, 1.6, .95), air('highpass', 4200, 9000, .7, 1.4, .022, .3, { rise: .7 })),
  screen: cue(1, .15, .35, ...crack(.1, 0, .28), air('highpass', 5200, 2400, .7, .2, .03, .02, { rise: .001 })),
  arc: cue(0, .2, .25, air('highpass', 5600, 2600, .7, .1, .04, 0, { rise: .001, shake: [61, .8] }), tone('sawtooth', 1500, 420, .1, .018, 0, { rise: .001, cut: 3400 })),
  gust: cue(1, .3, .35, air('bandpass', 340, 1100, .8, .5, .1, 0, { rise: .14, hold: .2 })),
  mend: cue(3, .1, .2, ...hammer(.09, 0, 1.2), ...hammer(.07, .13, 1.3), ...hammer(.09, .3, 1.16)),
  demolish: cue(3, .1, .4, ...hammer(.1, 0, .7), ...boom(.12, .08, .6, 90), ...rubble(.09, .14, 8, .6)),
  research: cue(3, .2, .6, ...bell(.05, 659.3, .9), ...bell(.05, 880, .9, .12), ...bell(.055, 1318.5, 1.2, .24)),
  coin: cue(1, .16, .2, ...coins(.036, 3, .05)),
  bastion: cue(3, .3, .5, ...rubble(.07, 0, 6, .3), tone('triangle', 82, 164, .5, .09, 0, { rise: .1, hold: .3 }), ...bell(.05, 392, 1.1, .34)),
  // ---- calls and warnings
  start: cue(3, .5, .6, ...drum(.2), ...drum(.16, .22), ...horn(.085, 220, .5, .1), ...horn(.095, 329.6, 1.1, .55)),
  relief: cue(3, .6, .5, ...horn(.075, 261.6, .3), ...horn(.085, 392, .7, .26)),
  alarm: cue(3, 2, .5, ...horn(.09, 233.1, .4), ...horn(.09, 207.7, .4, .42), ...horn(.09, 233.1, .7, .84), ...drum(.16), ...drum(.16, .42), ...drum(.2, .84)),
  moon: cue(3, 2, .8, ...bell(.12, 92.5, 3), ...bell(.05, 138.6, 2.4, .5), tone('sawtooth', 92.5, 87, 2.4, .028, 0, { rise: .6, hold: .4, shake: [4, .4], cut: 420 })),
  whistle: cue(2, .3, .3, tone('sine', 1500, 330, 1.35, .028, 0, { rise: .5, hold: .4 }), air('bandpass', 2400, 600, 3, 1.35, .05, 0, { rise: .9, hold: .1 })),
  heart: cue(3, .7, .1, tone('sine', 74, 40, .2, .2, 0, { rise: .006 }), tone('sine', 66, 36, .24, .15, .25, { rise: .006 })),
  victory: cue(3, 1, .6, ...drum(.2), ...drum(.18, .36), ...drum(.24, .72), ...horn(.075, 261.6, .3), ...horn(.075, 329.6, .3, .18), ...horn(.08, 392, .3, .36), ...horn(.095, 523.3, 1.5, .72), ...horn(.06, 392, 1.4, .74), ...chord(.03, [1046.5, 1318.5, 1568, 2093], .8, .09, .8)),
  defeat: cue(3, 1, .75, ...horn(.08, 220, .6), ...horn(.08, 207.7, .6, .55), ...horn(.08, 174.6, .7, 1.1), ...horn(.085, 146.8, 1.7, 1.7), ...drum(.16, 0), ...drum(.16, 1.1), ...drum(.2, 1.7)),
} satisfies Record<string, Cue>
export type CueName = keyof typeof CUES
/** Brings every cue to the loudness meant for it; measured, because filtered noise is far quieter than its gain says. */
const TRIM: Partial<Record<CueName, number>> = {
  'launch:wyvern': 3.1, 'launch:frost': 1.65, 'launch:black': 0.83, 'launch:drake': 1.41, 'launch:bone': 1.72, 'launch:loong': 1.31, 'launch:emperor': 1.46,
  'launch:flame': 1.8, 'launch:bolt': 4.13, 'launch:meteor': 2.23, 'launch:spark': 4.93, 'launch:ember': 2.04, 'impact:wyvern': 2.39, 'impact:bolt': 2.08,
  'impact:frost': 2.04, 'impact:black': 1.19, 'impact:drake': 1.6, 'impact:bone': 1.9, 'impact:flame': 10.5, 'impact:meteor': 1.09, 'impact:loong': 2.42,
  'impact:emperor': 1.64, 'impact:spark': 5.93, 'impact:ember': 2.45, blast: 1.54, 'turret:0': 2.12, 'turret:1': 1.28, tower: 5.88, slam: 2.13, smash: 1.41,
  steel: 6.2, arrows: 4.6, fall: 2.6, thunder: 2.79, firestorm: 2.62, renewal: 1.25, bulwark: 1.02, rally: 1.1, howl: 1.01, rage: 1.28, dragon: 1.39, hex: 1.13,
  treasure: 1.65, 'wrath:0': 1.05, 'wrath:1': 0.89, soul: 1.23, charge: 1.13, raze: 1.34, gate: 1.43, ruin: 4.05, corefall: 1.7, build: 1.39, upgrade: 1.32,
  coreup: 1.29, mend: 2.58, demolish: 1.21, research: 1.29, coin: 2.75, bastion: 1.12, start: 1.21, relief: 1.14, alarm: 1.15, moon: 0.85, whistle: 1.48, heart: 1.28,
  victory: 1.24, defeat: 1.09, summit: 1.2, screen: 2.6, arc: 5, gust: 4.4,
}

/** What one event of the battle sounds like to the player of `side`; shots and falls are heard as a crowd instead. */
export function cueFor({ k, id, a, b, side, n }: Fx, own: number): CueName | null {
  const mine = side === own
  switch (k) {
    case 'launch': case 'impact': { const name = `${k}:${id}`; return name in CUES ? name as CueName : k === 'impact' ? 'blast' : null }
    case 'blast': return a > 1.7 ? 'blast' : null
    case 'turret': return side ? 'turret:1' : 'turret:0'
    case 'tower': return 'tower'
    case 'slam': return a > 2 ? 'smash' : b > 1 || UNITS[n]?.r > .7 ? 'slam' : null
    case 'cast': return id === 'thunder' || id === 'firestorm' || id === 'renewal' || id === 'bulwark' || id === 'howl' || id === 'rage' ? id : 'rally'
    case 'aid': { const effect = aidById.get(id)?.effect; return effect === 'strike' ? 'dragon' : effect === 'gold' ? 'treasure' : effect === 'shield' ? 'bulwark' : effect === 'jam' || effect === 'starve' ? 'hex' : effect === 'mend' ? 'mend' : 'rally' }
    case 'resort': { const effect = resortById.get(id)?.effect; return effect === 'wrath' ? side ? 'wrath:1' : 'wrath:0' : effect === 'soul' ? 'soul' : 'charge' }
    case 'raze': return id === 'core' ? 'corefall' : id === 'gate' ? 'gate' : 'raze'
    case 'ruin': return id === 'gate' ? 'gate' : 'ruin'
    case 'meteor': return 'whistle'
    case 'moon': return 'moon'
    case 'gift': return 'treasure'
    case 'build': return mine ? 'build' : null
    case 'upgrade': return mine ? id === 'core' ? 'coreup' : a >= MAX_LEVEL ? 'summit' : 'upgrade' : null
    case 'art': return mine ? 'research' : null
    case 'twin': return cueFor({ k: 'launch', id, a, b, side, n } as Fx, own)
    case 'arc': case 'screen': case 'gust': return k
    case 'mend': return mine ? id === 'demolish' ? 'demolish' : 'mend' : null
    case 'research': return mine ? 'research' : null
    case 'bastion': return mine ? 'bastion' : null
    case 'relief': return mine ? 'relief' : null
    case 'gold': return mine ? 'coin' : null
    default: return null
  }
}

/** How far the pitch of a cue strays from one time to the next; what is heard all the time strays most. */
const STRAY: Partial<Record<CueName, number>> = { steel: .32, arrows: .25, fall: .18, blast: .16, tower: .16, slam: .14 }

export interface Place { pan: number; gain: number }
/** Left and right follow the screen; what lies outside a zoomed view is heard from further away. */
export function placeOn(sx: number, sy: number, width: number, height: number): Place {
  const u = sx / width * 2 - 1, v = sy / height * 2 - 1, off = Math.max(0, Math.abs(u) - 1, Math.abs(v) - 1)
  return { pan: Math.max(-1, Math.min(1, u)) * .65, gain: 1 / (1 + off * 2.2) }
}
const HERE: Place = { pan: 0, gain: 1 }
/** Voices at once before cues of each rank are turned away. */
const ROOM = [26, 44, 70, 150] as const

/** Plays cues on any audio clock, the speakers' or an offline one. */
export class Orchestra {
  private readonly bus: GainNode; private readonly send: GainNode; private readonly limiter: DynamicsCompressorNode; private readonly ceiling: WaveShaperNode; private readonly master: GainNode
  private readonly hiss: AudioBuffer
  private readonly last = new Map<CueName, number>()
  private readonly ends: number[] = []
  private crowd: { gain: GainNode; stop: () => void } | null = null
  constructor(readonly audio: BaseAudioContext, readonly out: AudioNode) {
    this.bus = audio.createGain(); this.send = audio.createGain(); this.limiter = audio.createDynamicsCompressor(); this.ceiling = audio.createWaveShaper(); this.master = audio.createGain()
    // The other games play single short tones; the battle should not jump out at whoever comes from them.
    this.master.gain.value = .7
    // Transients slip past the limiter; they are rounded off instead of clipping.
    this.ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < .5 ? a : .5 + .38 * Math.tanh((a - .5) / .38)) })
    const { threshold, ratio, knee, attack, release } = this.limiter
    threshold.value = -15; ratio.value = 7; knee.value = 10; attack.value = .003; release.value = .22
    this.hiss = this.noise(2, () => 1)
    const echo = audio.createConvolver(), damp = audio.createBiquadFilter()
    echo.buffer = this.noise(1.5, t => (1 - t) ** 3.2 * .5); damp.type = 'lowpass'; damp.frequency.value = 2600
    this.bus.connect(this.limiter); this.send.connect(echo).connect(damp).connect(this.limiter); this.limiter.connect(this.ceiling).connect(this.master).connect(this.out)
  }
  private noise(seconds: number, shape: (t: number) => number) {
    const n = Math.ceil(this.audio.sampleRate * seconds), buffer = this.audio.createBuffer(1, n, this.audio.sampleRate), data = buffer.getChannelData(0)
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * shape(i / n)
    return buffer
  }
  /** Voices sounding or booked at a moment. */
  voices(now = this.audio.currentTime) {
    for (let i = this.ends.length - 1; i >= 0; i--) if (this.ends[i] <= now) this.ends.splice(i, 1)
    return this.ends.length
  }
  /** Returns whether it was let through. `pace` shortens the pauses inside a cue when the battle runs faster. */
  play(name: CueName, { pan, gain }: Place = HERE, pace = 1, when = this.audio.currentTime) {
    const { audio } = this, { layers, rank, gap, echo } = CUES[name] as Cue, last = this.last.get(name)
    if (last !== undefined && when - last < gap || this.voices(when) + layers.length > ROOM[rank] || gain < .03) return false
    this.last.set(name, when)
    // Never twice quite the same.
    const stray = STRAY[name] ?? (rank === 3 ? 0 : .06), pitch = 2 ** ((Math.random() * 2 - 1) * stray * 1.44), level = audio.createGain(), wet = audio.createGain(), side = audio.createStereoPanner?.()
    level.gain.value = gain * (TRIM[name] ?? 1) * (rank === 3 ? 1 : .88 + Math.random() * .24); wet.gain.value = echo
    if (side) { side.pan.value = pan; level.connect(side).connect(this.bus); side.connect(wet) } else { level.connect(this.bus); level.connect(wet) }
    wet.connect(this.send)
    let left = layers.length
    for (const layer of layers) this.voice(layer, level, when + layer.at / pace, pitch, () => { if (!--left) { level.disconnect(); side?.disconnect(); wet.disconnect() } })
    return true
  }
  private voice({ wave, noise, from, to, q, s, g, rise = .006, hold = 0, shake, cut }: Layer, into: AudioNode, at: number, pitch: number, done: () => void) {
    const { audio } = this, envelope = audio.createGain(), chain: AudioNode[] = [envelope], end = at + s
    const swing = (p: AudioParam) => { p.setValueAtTime(from * pitch, at); p.exponentialRampToValueAtTime(to * pitch, end) }
    let source: AudioScheduledSourceNode, tail: AudioNode
    if (noise) {
      const player = audio.createBufferSource(), filter = audio.createBiquadFilter()
      player.buffer = this.hiss; player.loop = true; filter.type = wave as BiquadFilterType; filter.Q.value = q; swing(filter.frequency)
      player.start(at, Math.random() * 1.9); source = player; tail = player.connect(filter); chain.push(filter)
    } else {
      const oscillator = audio.createOscillator()
      oscillator.type = wave as OscillatorType; swing(oscillator.frequency); oscillator.start(at); source = oscillator; tail = oscillator
      if (cut) { const filter = audio.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cut; tail = tail.connect(filter); chain.push(filter) }
    }
    const { gain } = envelope, top = at + Math.min(rise, s * .9)
    gain.setValueAtTime(.0001, at); gain.exponentialRampToValueAtTime(g, top)
    if (hold) gain.setValueAtTime(g, Math.max(top, at + s * hold))
    gain.exponentialRampToValueAtTime(.0001, end)
    tail.connect(envelope)
    let last: AudioNode = envelope, tremor: OscillatorNode | null = null
    if (shake) {
      const beat = audio.createGain(), depth = audio.createGain()
      tremor = audio.createOscillator(); tremor.frequency.value = shake[0]; depth.gain.value = shake[1] / 2; beat.gain.value = 1 - shake[1] / 2
      tremor.connect(depth).connect(beat.gain); tremor.start(at); tremor.stop(end); last = envelope.connect(beat); chain.push(beat, depth)
    }
    last.connect(into); source.stop(end); this.ends.push(end)
    source.onended = () => { source.onended = null; source.disconnect(); tremor?.disconnect(); for (const node of chain) node.disconnect(); done() }
  }
  /** The murmur of the fight: shouts and trampling as one, louder the more are in it. 0 is silence. */
  murmur(level: number, when = this.audio.currentTime) {
    const { audio } = this
    if (!this.crowd) {
      if (!level) return
      const gain = audio.createGain(), stops: AudioScheduledSourceNode[] = []
      gain.gain.value = 0
      for (const [type, hz, q, g, beat] of [['bandpass', 470, .8, .55, .37], ['bandpass', 1050, 1.3, .2, .61], ['lowpass', 150, .7, 1, .23]] as const) {
        const player = audio.createBufferSource(), filter = audio.createBiquadFilter(), part = audio.createGain(), slow = audio.createOscillator(), depth = audio.createGain()
        player.buffer = this.hiss; player.loop = true; player.playbackRate.value = .8 + beat * .5; filter.type = type; filter.frequency.value = hz; filter.Q.value = q; part.gain.value = g
        slow.frequency.value = beat; depth.gain.value = g * .4; slow.connect(depth).connect(part.gain)
        player.connect(filter).connect(part).connect(gain); player.start(when, beat); slow.start(when); stops.push(player, slow)
      }
      gain.connect(this.bus)
      this.crowd = { gain, stop: () => { for (const s of stops) { s.stop(); s.disconnect() } gain.disconnect() } }
    }
    this.crowd.gain.gain.setTargetAtTime(level, when, level ? .5 : .16)
  }
  dispose() { this.crowd?.stop(); this.crowd = null; for (const node of [this.bus, this.send, this.limiter, this.ceiling, this.master]) node.disconnect() }
}

/** Listens to one battle and has the orchestra play it, for as long as the player wants sound. */
export class Soundscape {
  private band: Orchestra | null = null
  private count = 0; private beat = 0; private volleys = 0
  constructor(private readonly battle: Battle, private readonly side: number, private readonly place: (x: number, y: number) => Place, private readonly ask: typeof gameAudio = gameAudio) {}
  /** The orchestra on the current output, or none while muted, hidden or before the first press. */
  private get stage() {
    const now = this.ask()
    if (this.band && this.band.out !== now?.output) { this.band.dispose(); this.band = null }
    if (now && !this.band) this.band = new Orchestra(now.audio, now.output)
    return this.band
  }
  play(name: CueName, x?: number, y?: number, pace = 1) { this.stage?.play(name, x === undefined ? HERE : this.place(x, y!), pace) }
  /** One batch of what happened. */
  hear(events: readonly Fx[], pace = 1) {
    const { stage } = this
    if (!stage || !events.length) return
    let shots = 0, fallen = 0, shot: Fx | null = null, fell: Fx | null = null
    for (const e of events) {
      // Any of them may stand for the rest; which one changes from batch to batch.
      if (e.k === 'shot') { if (Math.random() * ++shots < 1) shot = e }
      else if (e.k === 'die') { if (Math.random() * ++fallen < 1) fell = e }
      else { const name = cueFor(e, this.side); if (name) stage.play(name, this.place(e.x, e.y), pace) }
    }
    this.volleys += (shots - this.volleys) * .3
    // Left to its gap a volley would tick like a clock.
    if (shot && Math.random() < .55) this.soft(stage, 'arrows', shot, Math.min(1.4, .4 + this.volleys * .09) * (.6 + Math.random() * .7))
    if (fell && fallen > 2) this.soft(stage, 'fall', fell, Math.min(1.5, .4 + fallen * .05))
  }
  private soft(stage: Orchestra, name: CueName, { x, y }: { x: number; y: number }, by: number) { const at = this.place(x, y); stage.play(name, { pan: at.pan, gain: at.gain * by }) }
  /** Call every frame: the murmur and the blades of the melee, and a pulse while the player is on the brink. */
  tick(dt: number, moving: boolean) {
    const { stage, battle } = this
    if (!stage) return
    if (!moving) { stage.murmur(0); return }
    this.count -= dt; this.beat -= dt
    if (this.count <= 0) {
      this.count = .07 + Math.random() * .12
      let melee = 0, one = -1
      for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.fighting[i] && UNITS[battle.type[i]].range <= 1.2 && Math.random() * ++melee < 1) one = i
      stage.murmur(Math.min(.026, Math.sqrt(melee) * .0022))
      if (one >= 0 && Math.random() < .15 + Math.sqrt(melee) * .09) this.soft(stage, 'steel', { x: battle.x[one], y: battle.y[one] }, .55 + Math.random() * .6)
    }
    if (this.beat <= 0 && battle.time < battle.sides[this.side].perilUntil) { this.beat = 1.15; stage.play('heart') }
  }
  dispose() { this.band?.dispose(); this.band = null }
}
