// What the battle sounds like. Everything is synthesized, so nothing has to be downloaded.
//
// Nobody can hear two thousand shots a second one by one. Each army sounds as one texture, a dry crackle or a wet hiss,
// and out of all shots a few are picked every moment and played as what they are: a rifle, a laser, a gob of acid. Every
// race has a material: powder and steel, flesh, glass that sings, motors and rails, crystal and stone.
import { gameAudio } from '../../challengeSound'
import { UNITS } from './content'
import { GUNS, SHOT_FIELDS, type ShotLog } from './crowd'
import type { Battle, Fx } from './engine'
import { air, HERE, Orchestra, tone, type Bed, type Cue, type Layer, type Place } from './mixer'
import type { RaceId, ShotLook } from './types'
export { placeAround, placeOn } from './mixer'

// ---- building blocks
const boom = (g: number, at = 0, s = .7, low = 82): Layer[] => [air('lowpass', 1300, 55, .5, s, g, at), tone('sine', low, 27, s * .85, g * 1.1, at, { rise: .004 }), air('bandpass', 2400, 500, .6, .07, g * .5, at, { rise: .001 })]
const crack = (g: number, at = 0, s = .5): Layer[] => [air('highpass', 5200, 1500, .5, .07, g * .75, at, { rise: .001 }), air('lowpass', 3200, 80, .5, s, g, at + .012), tone('sine', 98, 32, s * .8, g * .7, at + .01)]
const roll = (g: number, at: number, s: number): Layer[] => [air('lowpass', 420, 70, .8, s, g, at, { rise: .12, hold: .3, shake: [5.3, .7] }), air('lowpass', 170, 60, .8, s * 1.1, g, at + .1, { rise: .2, hold: .3, shake: [3.1, .6] })]
const roar = (g: number, from: number, top: number, s: number, at = 0): Layer[] => [
  tone('sawtooth', from, top, s, g * .8, at, { rise: s * .16, hold: .45, shake: [27, .75], cut: 900 }), tone('sawtooth', from * 1.51, top * 1.46, s * .9, g * .4, at + .02, { rise: s * .2, hold: .4, shake: [33, .7], cut: 1300 }),
  air('bandpass', 700, 360, .9, s, g * .9, at, { rise: s * .2, hold: .4, shake: [22, .6] })]
const thump = (g: number, at = 0): Layer[] => [tone('sine', 128, 46, .34, g, at, { rise: .003 }), air('lowpass', 900, 130, .5, .1, g * .5, at, { rise: .001 })]
/** A warm synthetic horn. */
const horn = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('sawtooth', hz * .985, hz, s, g * .5, at, { rise: .05, hold: .6, cut: hz * 6 }), tone('sawtooth', hz * 1.008, hz * 1.006, s, g * .4, at, { rise: .06, hold: .6, cut: hz * 4 }), tone('sine', hz / 2, hz / 2, s, g * .5, at, { rise: .05, hold: .5 })]
const bell = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('sine', hz, hz, s, g, at, { rise: .002 }), tone('sine', hz * 2.76, hz * 2.75, s * .5, g * .4, at, { rise: .002 }), tone('sine', hz * 5.4, hz * 5.38, s * .22, g * .22, at, { rise: .001 })]
/** A plate that locks into place. */
const clank = (g: number, at = 0, hz = 1): Layer[] => [air('bandpass', 2700 * hz, 1900 * hz, 5, .05, g * .9, at, { rise: .001 }), tone('triangle', 930 * hz, 900 * hz, .1, g * .35, at, { rise: .001 }), tone('sine', 190, 80, .09, g * .8, at, { rise: .002 })]
const rubble = (g: number, at: number, n: number, span: number): Layer[] => Array.from({ length: n }, (_, i) => { const t = ((i * .618 + .13) % 1) ** 1.4; return air('bandpass', 420 + (i * 379) % 900, 240 + (i * 211) % 400, 3, .06 + (i % 3) * .03, g * (1 - t * .65), at + t * span, { rise: .002 }) })
const coins = (g: number, n: number, gap: number): Layer[] => Array.from({ length: n }, (_, i) => tone('sine', [1976, 2637, 2349, 3136][i % 4], [1976, 2637, 2349, 3136][i % 4], .13, g * (.7 + (i % 3) * .15), i * gap, { rise: .002 }))
const chord = (g: number, notes: readonly number[], s: number, gap: number, at = 0): Layer[] => notes.flatMap((hz, i) => [tone('triangle', hz, hz, s, g, at + i * gap, { rise: .012, hold: .15 }), tone('sine', hz * 2, hz * 2, s * .7, g * .35, at + i * gap, { rise: .01 })])
/** A beam that cuts in. */
const zap = (g: number, from: number, to: number, s: number, at = 0): Layer[] => [tone('sawtooth', from, to, s, g * .5, at, { rise: .002, cut: from * 1.6 }), tone('square', from * .5, to * .5, s * .8, g * .22, at, { rise: .002, cut: from }), air('highpass', 5200, 2600, .6, s * .4, g * .4, at, { rise: .001 })]
const whoosh = (g: number, from: number, to: number, s: number, at = 0): Layer[] => [air('bandpass', from, to, .9, s, g, at, { rise: s * .22, hold: .25 }), air('lowpass', from * .7, from * .3, .7, s * .7, g * .7, at, { rise: .01 })]
/** Something wet that bursts. */
const splat = (g: number, at = 0, s = .22): Layer[] => [air('bandpass', 1500, 320, 2.2, s, g, at, { rise: .002 }), tone('sine', 420, 92, s * .8, g * .8, at, { rise: .002 }), air('lowpass', 700, 140, .8, s * 1.4, g * .7, at + .02)]
const chitter = (g: number, s: number, at = 0): Layer[] => [air('bandpass', 2300, 1500, 4, s, g, at, { rise: .03, hold: .5, shake: [24, 1] }), tone('sawtooth', 310, 215, s, g * .3, at, { rise: .03, hold: .5, shake: [31, .9], cut: 1500 })]
/** Radio beeps. */
const beep = (g: number, notes: readonly number[], at = 0): Layer[] => notes.map((hz, i) => tone('square', hz, hz, .075, g, at + i * .085, { rise: .004, hold: .7, cut: 2600 }))

/** Glass that sings while light goes through it. */
const glass = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('sine', hz, hz * .994, s, g, at, { rise: .003 }), tone('sine', hz * 2.005, hz * 2, s * .6, g * .4, at, { rise: .003 }), tone('triangle', hz * 3.01, hz * 3, s * .25, g * .16, at, { rise: .002 })]
/** A beam of sunlight: a warm hum with a shimmer on top, nothing sharp about it. */
const ray = (g: number, hz: number, s: number, at = 0): Layer[] => [tone('triangle', hz * 1.02, hz, s, g, at, { rise: .008, hold: .35, shake: [19, .35] }), tone('sine', hz * 1.5, hz * 1.5, s * .8, g * .5, at, { rise: .01, hold: .3 }), air('highpass', 6200, 5200, .6, s * .7, g * .5, at, { rise: .006 })]
/** Steel that leaves a coil: a crack, and the rails ring on. */
const rail = (g: number, s: number, at = 0): Layer[] => [air('highpass', 4200, 1900, .6, .05, g, at, { rise: .001 }), tone('sawtooth', 2600, 190, s * .35, g * .5, at, { rise: .001, cut: 3400 }), tone('sine', 1240, 1225, s, g * .22, at + .01, { rise: .002 }), tone('sine', 1873, 1850, s * .7, g * .14, at + .01, { rise: .002 }), tone('sine', 96, 40, s * .6, g * .9, at, { rise: .002 })]
/** A motor that winds up or down. */
const motor = (g: number, from: number, to: number, s: number, at = 0): Layer[] => [tone('sawtooth', from, to, s, g * .6, at, { rise: s * .3, hold: .5, cut: 620 }), tone('square', from * 2.01, to * 2.01, s, g * .18, at, { rise: s * .3, hold: .5, cut: 900, shake: [31, .5] })]
/** Something that comes down out of the sky. */
const comes = (g: number, from: number, to: number, s: number, at = 0): Layer[] => [tone('sine', from, to, s, g, at, { rise: s * .3, hold: .4, shake: [23, .3] }), air('bandpass', from * 1.6, to * 1.6, 3, s, g * .7, at, { rise: s * .35, hold: .4 })]
/** Crystal that breaks: little bells that do not agree. */
const splinter = (g: number, n: number, span: number, at = 0, hz = 2100): Layer[] => Array.from({ length: n }, (_, i) => { const t = (i * .618 + .07) % 1, own = hz * (1 + (i * .414 % 1) * 1.3); return tone('sine', own, own * .99, .12 + t * .16, g * (1 - t * .5), at + t * span, { rise: .001 }) })
const stone = (g: number, at = 0, s = .4): Layer[] => [tone('sine', 104, 38, s, g, at, { rise: .003 }), air('lowpass', 620, 90, .8, s * .8, g * .9, at, { rise: .003 }), ...rubble(g * .5, at + .03, 4, s * .7)]

interface Options { gap?: number; echo?: number; stray?: number }
const cue = (rank: Cue['rank'], { gap = .1, echo = .3, stray = rank === 3 ? 0 : .06 }: Options, ...layers: (Layer | Layer[])[]): Cue => ({ rank, gap, echo, trim: 1, stray, layers: layers.flat() })

export const CUES = {
  // ---- single shots out of the crowd, one voice per kind of weapon
  'gun:tracer': cue(0, { gap: .035, echo: .1, stray: .3 }, air('highpass', 3400, 1500, .7, .05, .07, 0, { rise: .001 }), tone('triangle', 330, 120, .05, .05, 0, { rise: .001 })),
  'gun:snipe': cue(1, { gap: .16, echo: .35, stray: .14 }, air('highpass', 5200, 1800, .6, .05, .08, 0, { rise: .001 }), tone('sine', 2300, 420, .16, .035, 0, { rise: .001 }), tone('sine', 150, 60, .1, .07, 0, { rise: .002 })),
  'gun:rocket': cue(0, { gap: .1, echo: .18, stray: .2 }, ...whoosh(.06, 620, 1900, .26)),
  'gun:flame': cue(0, { gap: .14, echo: .08, stray: .2 }, air('bandpass', 620, 380, .6, .32, .07, 0, { rise: .05, hold: .4, shake: [17, .4] })),
  'gun:shell': cue(1, { gap: .2, echo: .3, stray: .12 }, ...boom(.09, 0, .32, 118)),
  'gun:laser': cue(0, { gap: .09, echo: .2, stray: .16 }, ...zap(.05, 1500, 320, .13)),
  'gun:bomb': cue(0, { gap: .16, echo: .25, stray: .14 }, tone('sine', 1150, 420, .3, .02, 0, { rise: .06 }), ...boom(.07, .3, .4, 100)),
  'gun:nova': cue(2, { gap: .5, echo: .45 }, tone('sawtooth', 130, 720, .22, .04, 0, { rise: .18, cut: 1600 }), ...crack(.14, .2, .6)),
  'gun:acid': cue(0, { gap: .06, echo: .12, stray: .45 }, air('bandpass', 1700, 620, 1.9, .1, .08, 0, { rise: .004 }), air('bandpass', 620, 300, 2.2, .08, .05, .01, { rise: .004 }), tone('sine', 380, 240, .05, .008, 0, { rise: .002 })),
  'gun:spine': cue(0, { gap: .05, echo: .1, stray: .28 }, air('bandpass', 3600, 2300, 3, .04, .07, 0, { rise: .001 }), tone('triangle', 1150, 480, .05, .03, 0, { rise: .001 })),
  'gun:plasma': cue(0, { gap: .12, echo: .25, stray: .14 }, tone('sawtooth', 210, 640, .17, .035, 0, { rise: .02, shake: [44, .8], cut: 1900 }), tone('sine', 420, 1280, .14, .02, .02, { rise: .02 })),
  'gun:glow': cue(0, { gap: .3, echo: .35, stray: .1 }, tone('sine', 880, 830, .34, .02, 0, { rise: .06, hold: .4, shake: [13, .6] }), tone('sine', 1320, 1250, .3, .01, 0, { rise: .06, hold: .4, shake: [13, .6] })),
  'gun:spore': cue(1, { gap: .25, echo: .3, stray: .14 }, tone('sine', 170, 62, .2, .09, 0, { rise: .003 }), air('lowpass', 900, 200, 1.4, .2, .09, 0, { rise: .006 })),
  'gun:claw': cue(0, { gap: .09, echo: .08, stray: .25 }, air('bandpass', 4200, 1200, 1.6, .06, .06, 0, { rise: .002 }), air('bandpass', 700, 300, 1.5, .06, .05, .02, { rise: .002 })),
  'gun:stomp': cue(1, { gap: .35, echo: .35, stray: .1 }, ...boom(.13, 0, .5, 66), ...rubble(.05, .05, 3, .2)),
  'gun:arc': cue(0, { gap: .1, echo: .25, stray: .2 }, tone('sawtooth', 1900, 260, .12, .03, 0, { rise: .001, shake: [70, .9], cut: 3600 }), air('highpass', 4800, 2400, .6, .1, .05, 0, { rise: .001, shake: [55, .8] })),
  'gun:larva': cue(0, { gap: .3, echo: .25, stray: .16 }, ...chitter(.05, .3)),
  'gun:relic': cue(0, { gap: .16, echo: .4, stray: .1 }, ...bell(.03, 740, .3), ...zap(.03, 980, 360, .12)),
  'gun:gleam': cue(0, { gap: .05, echo: .3, stray: .18 }, ...ray(.03, 880, .12)),
  'gun:refract': cue(0, { gap: .14, echo: .4, stray: .1 }, ...[1174.7, 1568, 2093].flatMap((hz, i) => glass(.022, hz, .16, i * .045))),
  'gun:disc': cue(0, { gap: .12, echo: .25, stray: .14 }, ...whoosh(.05, 520, 1500, .24), tone('sine', 587, 640, .26, .03, 0, { rise: .04, shake: [29, .9] })),
  'gun:flare': cue(0, { gap: .16, echo: .2, stray: .16 }, air('bandpass', 900, 2600, .7, .26, .07, 0, { rise: .06 }), tone('triangle', 196, 262, .24, .04, 0, { rise: .05 })),
  'gun:sunfall': cue(1, { gap: .3, echo: .5, stray: .08 }, air('bandpass', 1400, 5200, 1.2, .5, .04, 0, { rise: .42 }), tone('sine', 440, 1760, .45, .02, 0, { rise: .36 })),
  'gun:spectrum': cue(1, { gap: .2, echo: .4, stray: .08 }, ...[784, 880, 1046.5, 1174.7, 1396.9].flatMap((hz, i) => ray(.018, hz, .13, i * .016))),
  'gun:glimmer': cue(0, { gap: .34, echo: .35, stray: .08 }, tone('triangle', 698, 698, .36, .02, 0, { rise: .07, hold: .45, shake: [9, .5] }), tone('sine', 1046, 1046, .34, .012, 0, { rise: .07, hold: .45, shake: [9, .5] })),
  'gun:sunbomb': cue(0, { gap: .18, echo: .35, stray: .1 }, tone('sine', 1320, 660, .3, .02, 0, { rise: .05 }), ...boom(.06, .3, .4, 92), ...glass(.02, 988, .5, .3)),
  'gun:dawn': cue(1, { gap: .16, echo: .45, stray: .06 }, ...ray(.035, 587.3, .26), ...ray(.025, 880, .24, .01), ...boom(.04, 0, .3, 96)),
  'gun:daybreak': cue(2, { gap: .5, echo: .55 }, tone('sine', 220, 1760, .3, .04, 0, { rise: .26 }), ...glass(.05, 1174.7, 1, .24), ...crack(.1, .24, .6)),
  'gun:redbolt': cue(0, { gap: .04, echo: .08, stray: .2 }, tone('square', 310, 92, .06, .035, 0, { rise: .001, cut: 1500 }), air('bandpass', 2900, 1700, 2.4, .03, .05, 0, { rise: .001 })),
  'gun:rail': cue(1, { gap: .16, echo: .4, stray: .1 }, ...rail(.06, .45)),
  'gun:dartlet': cue(0, { gap: .12, echo: .18, stray: .18 }, ...[0, .04, .08].map(at => air('bandpass', 1300, 3800, 2.2, .17, .045, at, { rise: .03 })), tone('square', 180, 90, .05, .03, 0, { rise: .001, cut: 700 })),
  'gun:saw': cue(0, { gap: .14, echo: .1, stray: .16 }, tone('sawtooth', 640, 880, .16, .025, 0, { rise: .02, hold: .5, shake: [57, .9], cut: 4200 }), air('bandpass', 5200, 3600, 4, .15, .06, 0, { rise: .01, hold: .4, shake: [57, .8] })),
  'gun:slug': cue(1, { gap: .25, echo: .4, stray: .08 }, ...motor(.04, 60, 160, .16), ...rail(.06, .4, .14), ...boom(.09, .14, .4, 84)),
  'gun:annihilate': cue(2, { gap: .35, echo: .45, stray: .06 }, tone('sawtooth', 62, 44, .55, .09, .08, { rise: .02, hold: .4, shake: [41, .8], cut: 800 }), tone('sine', 1900, 120, .14, .03, 0, { rise: .09 }), air('bandpass', 420, 180, 1.2, .5, .09, .08, { rise: .01, hold: .4, shake: [41, .6] })),
  'gun:shadow': cue(0, { gap: .1, echo: .2, stray: .16 }, tone('sine', 980, 170, .11, .035, 0, { rise: .002 }), air('bandpass', 1900, 600, 1.4, .09, .045, 0, { rise: .003 })),
  'gun:mine': cue(0, { gap: .2, echo: .25, stray: .1 }, ...clank(.03, 0, .6), ...boom(.08, .32, .42, 74), ...clank(.02, .34, .5)),
  'gun:comet': cue(0, { gap: .05, echo: .3, stray: .3 }, tone('sine', 1180, 1560, .1, .022, 0, { rise: .012 }), air('bandpass', 3400, 2000, 2, .16, .035, .01, { rise: .02 })),
  'gun:arrow': cue(1, { gap: .15, echo: .4, stray: .12 }, tone('triangle', 392, 370, .16, .05, 0, { rise: .001 }), tone('sine', 1760, 2640, .26, .016, .02, { rise: .04 }), air('bandpass', 2600, 4200, 3, .3, .03, .01, { rise: .05 })),
  'gun:crystal': cue(0, { gap: .1, echo: .3, stray: .18 }, ...splinter(.02, 4, .09)),
  'gun:ram': cue(0, { gap: .16, echo: .15, stray: .18 }, ...stone(.08, 0, .26)),
  'gun:meteor': cue(1, { gap: .3, echo: .5, stray: .12 }, ...comes(.03, 1500, 360, .5)),
  'gun:antler': cue(1, { gap: .22, echo: .4, stray: .08 }, ...[1046.5, 1174.7, 1318.5, 1568, 1760].map((hz, i) => tone('sine', hz, hz * 1.2, .16, .018, i * .022, { rise: .004 })), air('bandpass', 2600, 4600, 2, .26, .04, 0, { rise: .05 })),
  'gun:hurl': cue(2, { gap: .4, echo: .4, stray: .08 }, ...whoosh(.07, 260, 700, .4), ...stone(.09, .34, .5)),
  'gun:glitter': cue(0, { gap: .16, echo: .4, stray: .16 }, ...splinter(.011, 6, .2, 0, 2900), air('highpass', 7000, 8200, .8, .22, .016, 0, { rise: .06 })),
  'gun:skyfall': cue(0, { gap: .18, echo: .3, stray: .12 }, ...comes(.025, 900, 300, .3), ...stone(.1, .3, .4)),
  'gun:songwave': cue(2, { gap: .5, echo: .8, stray: .1 }, tone('sine', 174.6, 261.6, .6, .07, 0, { rise: .16, hold: .5, shake: [5.5, .35] }), tone('sine', 349.2, 523.3, .55, .035, .04, { rise: .16, hold: .5, shake: [5.5, .35] }), tone('triangle', 523.3, 392, .5, .02, .3, { rise: .14 })),
  'gun:supernova': cue(2, { gap: .5, echo: .6 }, tone('sine', 1760, 220, .3, .04, 0, { rise: .2 }), ...crack(.12, .26, .6), ...splinter(.02, 8, .4, .28)),
  'gun:fallen': cue(0, { gap: .2, echo: .4, stray: .2 }, ...comes(.028, 2100, 620, .34), ...stone(.05, .32, .2)),
  /** A landing somewhere in the crowd. */
  blast: cue(1, { gap: .1, echo: .35, stray: .18 }, ...boom(.12, 0, .5, 100)),
  splash: cue(1, { gap: .12, echo: .25, stray: .2 }, ...splat(.1, 0, .3)),
  flash: cue(1, { gap: .1, echo: .4, stray: .16 }, ...boom(.08, 0, .4, 88), ...ray(.04, 523.3, .34), air('highpass', 4800, 2600, .6, .2, .05, 0, { rise: .002 })),
  crash: cue(1, { gap: .1, echo: .35, stray: .18 }, ...stone(.12, 0, .4), ...splinter(.014, 4, .16, .02, 1700)),
  // ---- the fallen
  fall: cue(0, { gap: .22, echo: .15, stray: .2 }, air('lowpass', 700, 150, .7, .16, .09, 0, { rise: .003 }), ...clank(.03, .03, .8)),
  squish: cue(0, { gap: .2, echo: .15, stray: .24 }, ...splat(.07, 0, .16)),
  wreck: cue(2, { gap: .4, echo: .5, stray: .06 }, ...crack(.16, 0, .7), ...boom(.17, .16, 1, 64), ...clank(.06, .3, .6), ...rubble(.09, .25, 8, .9)),
  beast: cue(2, { gap: .4, echo: .5, stray: .06 }, ...roar(.15, 150, 58, 1.2), ...splat(.13, .5, .5), ...boom(.12, .6, .7, 60)),
  dim: cue(0, { gap: .22, echo: .3, stray: .18 }, ...glass(.028, 1318.5, .22), air('highpass', 5200, 3000, .7, .1, .03, 0, { rise: .002 })),
  chip: cue(0, { gap: .22, echo: .25, stray: .22 }, ...splinter(.018, 3, .08, 0, 1900), tone('sine', 160, 70, .12, .05, 0, { rise: .002 })),
  shatter: cue(2, { gap: .4, echo: .6, stray: .06 }, ...crack(.14, 0, .6), ...boom(.14, .04, 1, 60), ...splinter(.03, 14, .9, .06, 1500), ...ray(.05, 392, .8, .02)),
  crumble: cue(2, { gap: .4, echo: .5, stray: .06 }, ...stone(.18, 0, .7), ...boom(.15, .3, 1, 56), ...rubble(.1, .15, 9, 1), ...splinter(.02, 7, .7, .1, 1300)),
  // ---- towers
  'tower:gauss': cue(0, { gap: .27, echo: .15, stray: .1 }, ...[0, .055, .11].flatMap(at => [air('highpass', 2600, 1200, .7, .045, .05, at, { rise: .001 }), tone('triangle', 260, 90, .05, .045, at, { rise: .001 })])),
  'tower:barrage': cue(1, { gap: .3, echo: .3, stray: .08 }, ...[0, .07, .14, .21].flatMap(at => whoosh(.05, 520, 1700, .3, at))),
  'tower:lance': cue(2, { gap: .25, echo: .5, stray: .04 }, tone('sine', 520, 2400, .14, .03, 0, { rise: .12 }), ...zap(.09, 2100, 240, .42, .12), ...boom(.08, .13, .5, 90)),
  'tower:shell': cue(2, { gap: .25, echo: .5, stray: .06 }, ...boom(.19, 0, .8, 74), ...clank(.05, .34, .7)),
  'tower:nova': cue(3, { gap: .5, echo: .6 }, ...roll(.14, 0, 1.4), air('bandpass', 380, 1500, .8, 1.5, .1, 0, { rise: .3, hold: .3 }), tone('sine', 62, 118, 1.2, .1, 0, { rise: .2, hold: .3 })),
  'tower:spit': cue(0, { gap: .27, echo: .15, stray: .12 }, ...[0, .06, .12].flatMap(at => [air('bandpass', 2600, 1500, 3, .04, .06, at, { rise: .001 }), tone('triangle', 720, 300, .05, .03, at, { rise: .001 })])),
  'tower:gland': cue(1, { gap: .3, echo: .3, stray: .08 }, ...splat(.09), ...chitter(.06, .5, .08)),
  'tower:lash': cue(2, { gap: .25, echo: .5, stray: .05 }, tone('sawtooth', 160, 900, .12, .03, 0, { rise: .1, shake: [50, .8], cut: 2200 }), ...[.11, .18, .25, .32].flatMap((at, i) => [tone('sawtooth', 1900 - i * 260, 220, .13, .05 - i * .008, at, { rise: .001, shake: [66, .9], cut: 3800 }), air('highpass', 4600, 2000, .6, .1, .07 - i * .012, at, { rise: .001 })]), ...boom(.07, .12, .5, 96)),
  'tower:boil': cue(2, { gap: .25, echo: .45, stray: .06 }, tone('sine', 120, 54, .4, .15, 0, { rise: .01 }), ...splat(.15, 0, .5), ...whoosh(.05, 420, 900, .5, .1)),
  'tower:plague': cue(3, { gap: .5, echo: .6 }, ...roar(.11, 88, 140, 1.2), ...splat(.13, .5, .5), air('bandpass', 420, 1100, .9, 1.3, .08, .4, { rise: .3, shake: [9, .5] })),
  'tower:pinray': cue(0, { gap: .27, echo: .3, stray: .08 }, ...[1318.5, 1568, 1318.5].flatMap((hz, i) => ray(.022, hz, .07, i * .06))),
  'tower:petal': cue(1, { gap: .3, echo: .4, stray: .06 }, ...[0, .06, .12, .18].flatMap((at, i) => [...whoosh(.035, 620, 2100, .28, at), tone('sine', 880 * 1.122 ** i, 990 * 1.122 ** i, .16, .014, at, { rise: .03 })])),
  'tower:sunlance': cue(2, { gap: .25, echo: .6, stray: .04 }, tone('sine', 392, 1568, .16, .03, 0, { rise: .14 }), ...ray(.07, 784, .5, .14), ...ray(.05, 1174.7, .46, .15), ...boom(.07, .14, .5, 88)),
  'tower:solar': cue(2, { gap: .25, echo: .55, stray: .05 }, air('bandpass', 700, 4200, 1, .7, .07, 0, { rise: .6 }), tone('triangle', 196, 784, .7, .05, 0, { rise: .55, shake: [7, .3] }), ...glass(.035, 1174.7, .6, .1)),
  'tower:newsun': cue(3, { gap: .5, echo: .7 }, ...roll(.1, 0, 1.3), ...[196, 293.7, 392, 587.3].map((hz, i) => tone('triangle', hz * .98, hz, 1.3, .045, i * .06, { rise: .6, hold: .5, shake: [6 + i, .3] })), air('bandpass', 500, 3200, .9, 1.4, .07, 0, { rise: .9 })),
  'tower:redhail': cue(0, { gap: .27, echo: .12, stray: .08 }, ...[0, .045, .09, .135].flatMap(at => [tone('square', 360, 110, .04, .035, at, { rise: .001, cut: 1700 }), air('bandpass', 3300, 2000, 2.4, .03, .05, at, { rise: .001 })])),
  'tower:quiver': cue(1, { gap: .3, echo: .3, stray: .06 }, ...clank(.04, 0, .8), ...[.04, .09, .14, .19, .24].map(at => air('bandpass', 900, 3400, 1.6, .24, .05, at, { rise: .05 }))),
  'tower:voidbeam': cue(2, { gap: .25, echo: .5, stray: .04 }, tone('sawtooth', 240, 52, .18, .05, 0, { rise: .15, cut: 900 }), tone('sawtooth', 58, 40, .7, .13, .16, { rise: .01, hold: .4, shake: [37, .75], cut: 900 }), air('bandpass', 1500, 320, 1, .5, .09, .16, { rise: .004, shake: [37, .6] })),
  'tower:longrail': cue(2, { gap: .25, echo: .55, stray: .05 }, ...motor(.06, 55, 330, .34), ...rail(.13, .8, .34), ...boom(.14, .34, .8, 70)),
  'tower:singularity': cue(3, { gap: .5, echo: .65 }, ...motor(.09, 40, 120, 1.1), tone('sine', 660, 55, 1.2, .07, .1, { rise: .5, hold: .5, shake: [13, .5] }), air('bandpass', 2600, 240, 1.2, 1.2, .08, .1, { rise: .7 }), ...boom(.12, 1, .7, 52)),
  'tower:starhail': cue(0, { gap: .27, echo: .3, stray: .12 }, ...[0, .05, .11].flatMap((at, i) => [tone('sine', 2093 - i * 220, 1318, .08, .02, at, { rise: .003 }), air('bandpass', 4600, 2600, 3, .06, .04, at, { rise: .002 })])),
  'tower:cometflock': cue(1, { gap: .3, echo: .45, stray: .06 }, ...[0, .05, .1, .15, .2].flatMap((at, i) => [tone('sine', 880 * 1.122 ** i, 1320 * 1.122 ** i, .2, .014, at, { rise: .03 }), air('bandpass', 1500, 3600, 1.8, .26, .035, at, { rise: .05 })])),
  'tower:aurora': cue(2, { gap: .25, echo: .65, stray: .05 }, ...[587.3, 880, 740, 1108.7, 987.8].flatMap((hz, i) => glass(.03 - i * .003, hz, .4, i * .1)), air('bandpass', 900, 2600, 2, .9, .05, 0, { rise: .3, shake: [6, .6] })),
  'tower:gravity': cue(2, { gap: .25, echo: .45, stray: .06 }, tone('sine', 52, 130, .4, .14, 0, { rise: .32 }), ...whoosh(.11, 200, 620, .6, .3), ...stone(.1, .34, .4)),
  'tower:starfall': cue(3, { gap: .5, echo: .75 }, ...chord(.05, [293.7, 440, 587.3, 880], 1.1, .14), ...comes(.06, 1900, 240, 1.3, .3), ...roll(.12, .3, 1.5)),
  'hit:shell': cue(2, { gap: .2, echo: .5, stray: .06 }, ...crack(.15, 0, .6), ...boom(.17, .02, .9, 70), ...rubble(.08, .12, 7, .6)),
  'hit:boil': cue(2, { gap: .2, echo: .45, stray: .06 }, ...splat(.19, 0, .6), ...boom(.11, 0, .6, 72), air('bandpass', 3200, 1500, 1.2, 1, .045, .1, { rise: .1, shake: [19, .7] })),
  'hit:nova': cue(3, { gap: .5, echo: .8 }, ...crack(.2, 0, .9), ...boom(.27, .02, 2, 58), ...roll(.24, .2, 2.6), air('bandpass', 700, 260, .6, 1.8, .1, .1, { rise: .1, hold: .3, shake: [11, .5] })),
  'hit:plague': cue(3, { gap: .5, echo: .75 }, ...splat(.22, 0, .9), ...boom(.22, .02, 1.6, 54), ...roll(.17, .2, 2.2), ...chitter(.07, 1.4, .3)),
  'hit:solar': cue(2, { gap: .2, echo: .55, stray: .06 }, ...boom(.12, 0, .8, 64), ...ray(.05, 392, .7), ...ray(.035, 587.3, .65, .02), air('highpass', 4800, 2600, .6, .5, .05, 0, { rise: .02 })),
  'hit:newsun': cue(3, { gap: .5, echo: .8 }, ...crack(.16, 0, .9), ...boom(.22, .02, 2, 52), ...[392, 587.3, 784, 1174.7].flatMap((hz, i) => ray(.04, hz, 1.6 - i * .2, .04 + i * .03)), ...roll(.18, .3, 2.2)),
  'hit:longrail': cue(2, { gap: .2, echo: .5, stray: .06 }, ...rail(.1, .6), ...crack(.12, .01, .6), ...boom(.16, .02, .9, 62), ...rubble(.08, .14, 7, .6)),
  'hit:singularity': cue(3, { gap: .5, echo: .75 }, tone('sine', 60, 420, .32, .1, 0, { rise: .3 }), air('bandpass', 300, 3200, 1, .32, .1, 0, { rise: .3 }), ...crack(.2, .33, .9), ...boom(.27, .34, 2, 46), ...roll(.2, .5, 2.2), ...clank(.06, .5, .5)),
  'hit:gravity': cue(2, { gap: .2, echo: .45, stray: .06 }, ...stone(.2, 0, .8), ...boom(.15, .01, .9, 64), ...splinter(.02, 7, .5, .03, 1500), ...rubble(.1, .1, 9, .8)),
  'hit:starfall': cue(3, { gap: .5, echo: .8 }, ...crack(.18, 0, 1), ...boom(.28, .02, 2.2, 44), ...roll(.24, .2, 2.6), ...rubble(.12, .2, 14, 1.8), ...splinter(.025, 12, 1.2, .1, 1400)),
  // ---- the gifts
  volley: cue(2, { gap: 1, echo: .5 }, ...clank(.05, 0, 1.3), ...[0, .02, .045, .06, .085, .11].flatMap((at, i) => crack(.1 - i * .009, .1 + at, .4))),
  hatch: cue(3, { gap: 1, echo: .5 }, ...splat(.17, 0, .5), ...splat(.13, .14, .4), ...chitter(.12, .9, .16), ...roar(.07, 190, 260, .6, .2)),
  // ---- tactics
  orbital: cue(3, { gap: .4, echo: .6 }, tone('sine', 3000, 640, .75, .04, 0, { rise: .3 }), tone('sawtooth', 90, 180, .7, .05, 0, { rise: .5, cut: 900 })),
  'strike:orbital': cue(3, { gap: .07, echo: .55, stray: .1 }, ...zap(.09, 2600, 160, .3), ...boom(.14, .01, .6, 80)),
  droppods: cue(3, { gap: .4, echo: .5 }, ...beep(.02, [784, 988]), ...[0, .12, .2, .33, .42].flatMap((at, i) => [air('bandpass', 2600, 500, 1.4, .5, .05, at, { rise: .2 }), ...boom(.15 - i * .012, .5 + at, .5, 86 - i * 4)])),
  overdrive: cue(3, { gap: .4, echo: .45 }, ...[0, .14, .28].flatMap(at => thump(.18, at)), tone('sawtooth', 146.8, 440, .5, .05, .3, { rise: .3, cut: 2400 }), ...horn(.07, 440, .5, .75), ...horn(.06, 587.3, .5, .77)),
  repair: cue(3, { gap: .4, echo: .6 }, ...chord(.045, [440, 554.4, 659.3, 880], .8, .08), ...[0, .11, .24].map(at => tone('square', 1760, 2350, .07, .012, at, { rise: .01, cut: 4000 })), air('highpass', 5200, 7800, .7, 1, .016, .1, { rise: .5 })),
  acidrain: cue(3, { gap: .4, echo: .6 }, air('bandpass', 900, 3200, 1, .7, .07, 0, { rise: .5 }), ...roar(.08, 120, 88, .8)),
  'strike:acidrain': cue(3, { gap: .07, echo: .4, stray: .14 }, ...splat(.15, 0, .4), ...boom(.08, 0, .4, 92)),
  eruption: cue(3, { gap: .4, echo: .5 }, ...roll(.2, 0, .9), ...[.35, .47, .6].flatMap(at => [...boom(.14, at, .5, 78), ...rubble(.08, at, 5, .3)]), ...chitter(.12, .9, .5)),
  pheromone: cue(3, { gap: .4, echo: .55 }, ...roar(.13, 146, 230, .9), ...roar(.1, 185, 290, .8, .14), ...chitter(.09, 1, .1), ...thump(.2, 0)),
  slime: cue(3, { gap: .4, echo: .6 }, ...chord(.04, [293.7, 370, 440, 587.3], .9, .1), ...[0, .1, .23, .31, .45].map((at, i) => tone('sine', 260 + i * 50, 620 + i * 90, .09, .05, at, { rise: .01 }))),
  laststand: cue(3, { gap: .5, echo: .75 }, tone('sawtooth', 55, 110, 1, .12, 0, { rise: .7, cut: 700 }), tone('sine', 220, 1760, .9, .05, 0, { rise: .7 }), ...Array.from({ length: 8 }, (_, i) => crack(.2 - i * .01, .95 + i * .07, .6)).flat(), ...boom(.24, .98, 2, 54), ...roll(.3, 1.1, 3)),
  awakening: cue(3, { gap: .5, echo: .75 }, ...roar(.2, 70, 160, 1.7), ...roar(.13, 98, 220, 1.4, .3), ...Array.from({ length: 7 }, (_, i) => splat(.16 - i * .01, .7 + i * .09, .5)).flat(), ...boom(.22, .8, 1.8, 50), ...roll(.27, .9, 2.8)),
  sunstorm: cue(3, { gap: .4, echo: .65 }, ...chord(.045, [587.3, 880, 1174.7], .8, .07), air('bandpass', 900, 5200, 1, .8, .06, 0, { rise: .7 })),
  'strike:sunstorm': cue(3, { gap: .07, echo: .55, stray: .1 }, ...ray(.07, 784, .4), ...boom(.12, .01, .5, 84), air('highpass', 5000, 2600, .6, .24, .06, 0, { rise: .002 })),
  lightbridge: cue(3, { gap: .4, echo: .65 }, ...[440, 554.4, 659.3, 880, 1108.7].flatMap((hz, i) => glass(.045, hz, .8, i * .09)), ...ray(.04, 440, .9, .45), ...[.5, .62, .74].flatMap(at => thump(.12, at))),
  highnoon: cue(3, { gap: .4, echo: .55 }, ...[0, .14, .28].flatMap(at => thump(.16, at)), ...horn(.06, 587.3, .5, .4), ...horn(.055, 880, .7, .42), air('bandpass', 1200, 6000, .9, .7, .05, .3, { rise: .5 })),
  morningdew: cue(3, { gap: .4, echo: .75 }, ...[1174.7, 1568, 1760, 2349.3, 2093].flatMap((hz, i) => glass(.022, hz, .5, i * .11)), ...chord(.03, [293.7, 440, 587.3], 1, .06)),
  secondsun: cue(3, { gap: .5, echo: .8 }, ...roll(.16, 0, 1.6), ...[146.8, 220, 293.7, 440, 587.3, 880].map((hz, i) => tone('triangle', hz * .97, hz, 2, .05, i * .08, { rise: 1, hold: .55, shake: [5 + i, .25] })), ...crack(.2, 1.3, 1), ...boom(.24, 1.32, 2, 50), ...glass(.05, 1174.7, 1.6, 1.32)),
  railstorm: cue(3, { gap: .4, echo: .5 }, ...motor(.1, 50, 260, .7), ...beep(.02, [440, 440, 330])),
  'strike:railstorm': cue(3, { gap: .07, echo: .5, stray: .1 }, ...rail(.1, .4), ...boom(.14, .01, .5, 78)),
  shadowdrop: cue(3, { gap: .4, echo: .6 }, tone('sine', 880, 62, .7, .06, 0, { rise: .4, shake: [11, .6] }), air('bandpass', 3000, 300, 1.4, .7, .07, 0, { rise: .45 }), ...[.55, .66, .78, .9].flatMap((at, i) => [...clank(.06, at, .7 - i * .05), ...thump(.13, at)])),
  overclock: cue(3, { gap: .4, echo: .4 }, ...motor(.11, 70, 420, .9), ...[0, .1, .19, .27, .34, .4, .45].map(at => tone('square', 220, 110, .05, .03, at, { rise: .001, cut: 1400 })), ...thump(.2, .5)),
  selfrepair: cue(3, { gap: .4, echo: .5 }, ...[0, .09, .2, .27, .4, .52].flatMap((at, i) => clank(.05, at, .9 + i % 3 * .2)), ...beep(.018, [523.3, 659.3, 784], .1), ...chord(.03, [261.6, 392, 523.3], .8, .08, .2)),
  zerohour: cue(3, { gap: .5, echo: .75 }, ...motor(.14, 36, 90, 1.5), tone('sine', 1760, 44, 1.1, .08, 0, { rise: .8 }), ...Array.from({ length: 6 }, (_, i) => rail(.12 - i * .01, .5, 1.05 + i * .08)).flat(), ...boom(.26, 1.1, 2, 44), ...roll(.28, 1.2, 2.8)),
  meteorrain: cue(3, { gap: .4, echo: .65 }, ...comes(.05, 2300, 500, .8), ...comes(.04, 1900, 420, .8, .14), ...chord(.03, [587.3, 740, 987.8], .6, .07)),
  'strike:meteorrain': cue(3, { gap: .07, echo: .5, stray: .14 }, ...stone(.17, 0, .5), ...splinter(.02, 5, .2, .02, 1700), ...boom(.09, 0, .5, 76)),
  shootingstars: cue(3, { gap: .4, echo: .7 }, ...[0, .11, .21, .33, .42].flatMap((at, i) => [...comes(.035, 2400 - i * 160, 900, .3, at), ...thump(.1, at + .3)]), ...splinter(.018, 8, .7, .3)),
  blazeup: cue(3, { gap: .4, echo: .5 }, ...[0, .14, .28].flatMap(at => thump(.17, at)), air('bandpass', 500, 3400, .8, .7, .08, .25, { rise: .3, shake: [14, .4] }), ...chord(.05, [440, 659.3, 880, 1318.5], .6, .06, .35)),
  gatherdust: cue(3, { gap: .4, echo: .75 }, ...splinter(.016, 14, .9, 0, 1800), ...chord(.035, [329.6, 493.9, 659.3, 987.8], 1, .1), air('highpass', 5600, 8400, .8, 1, .014, .1, { rise: .5 })),
  lastcomet: cue(3, { gap: .5, echo: .8 }, ...comes(.09, 2600, 160, 1.5), ...roll(.2, .2, 1.8), ...crack(.2, 1.45, 1.1), ...boom(.28, 1.47, 2.4, 42), ...splinter(.03, 16, 1.4, 1.5, 1300), ...rubble(.12, 1.55, 14, 1.6)),
  // ---- the places on the way
  order: cue(3, { gap: .1, echo: .15 }, ...beep(.022, [659, 988])),
  march: cue(3, { gap: .3, echo: .35 }, ...beep(.018, [988, 988, 1319]), ...[.2, .4, .6].flatMap(at => thump(.13, at))),
  capture: cue(3, { gap: .3, echo: .6 }, ...horn(.075, 293.7, .22), ...horn(.08, 440, .22, .16), ...horn(.09, 587.3, .8, .32), ...thump(.18, .32), ...bell(.04, 1174.7, 1.2, .34)),
  lost: cue(3, { gap: .5, echo: .5 }, ...horn(.08, 311.1, .3), ...horn(.085, 233.1, .75, .26), ...thump(.18, .26)),
  taken: cue(2, { gap: .5, echo: .5 }, ...horn(.04, 233.1, .5), ...thump(.09)),
  beaten: cue(3, { gap: .5, echo: .4 }, ...beep(.02, [523, 440, 330])),
  sally: cue(3, { gap: .6, echo: .4 }, ...beep(.026, [1047, 784, 1047, 784]), ...thump(.16, .1), ...thump(.18, .3)),
  siteup: cue(3, { gap: .1, echo: .5 }, ...clank(.09), ...clank(.08, .12, 1.2), ...chord(.05, [440, 587.3, 740], .4, .075, .16)),
  'gift:pulsar': cue(3, { gap: .5, echo: .7 }, ...bell(.07, 587.3, 1.6), tone('sawtooth', 110, 880, .5, .035, 0, { rise: .4, cut: 2600 })),
  'gift:nano': cue(3, { gap: .5, echo: .7 }, ...chord(.035, [659.3, 880, 1108.7, 1318.5], .9, .07), air('highpass', 5200, 8200, .7, 1, .014, .1, { rise: .5 })),
  'gift:mercs': cue(2, { gap: .5, echo: .35 }, ...beep(.018, [587, 784]), ...[.16, .3, .44].flatMap(at => thump(.12, at))),
  'gift:wrecks': cue(3, { gap: .5, echo: .7 }, ...roar(.12, 62, 98, 1.5), ...bell(.06, 98, 2, .2), ...clank(.09, .5, .5), ...clank(.1, .9, .45)),
  gate: cue(0, { gap: 1.4, echo: .5, stray: .08 }, tone('sine', 420, 1260, .3, .022, 0, { rise: .1 }), air('bandpass', 900, 2600, 1.6, .3, .03, 0, { rise: .14 })),
  // ---- the player's own yard
  build: cue(3, { echo: .25 }, ...clank(.12), ...clank(.1, .1, 1.15), ...clank(.12, .2, .92), tone('sine', 130, 58, .22, .15, .28, { rise: .003 }), tone('sawtooth', 220, 440, .16, .018, .1, { rise: .1, cut: 1800 })),
  upgrade: cue(3, { echo: .5 }, ...clank(.07), ...chord(.05, [440, 587.3, 740, 880], .42, .07, .05), air('highpass', 5000, 8200, .7, .6, .018, .1, { rise: .25 })),
  // The last level: the same work, and a breath later the crown is lit.
  crown: cue(3, { gap: .3, echo: .65 }, ...clank(.07), ...chord(.05, [440, 587.3, 740, 880], .42, .07, .05), ...thump(.12, .74), ...chord(.045, [587.3, 880, 1174.7, 1480], .95, .06, .76), ...bell(.04, 1174.7, 1.6, .8), air('highpass', 6200, 9200, .7, .9, .016, .76, { rise: .3 })),
  coreup: cue(3, { gap: .2, echo: .65 }, ...thump(.2), tone('sawtooth', 73.4, 293.7, .7, .05, 0, { rise: .5, cut: 1400 }), ...chord(.055, [293.7, 440, 587.3, 740, 880, 1174.7], .75, .085, .08), ...bell(.05, 587.3, 1.5, .55)),
  sell: cue(3, { echo: .4 }, ...clank(.1, 0, .7), ...boom(.11, .08, .5, 90), ...rubble(.08, .14, 6, .5)),
  learn: cue(3, { gap: .2, echo: .6 }, ...bell(.05, 740, .9), ...bell(.05, 987.8, .9, .11), ...bell(.055, 1480, 1.2, .22)),
  'gift:skygun': cue(3, { gap: .4, echo: .75 }, ...rail(.09, 1.1), ...boom(.22, 0, 1.2, 60), ...roll(.1, .15, 1.9)),
  'gift:drones': cue(2, { gap: .5, echo: .35 }, ...motor(.05, 95, 260, .7), ...whoosh(.05, 700, 2100, .6, .1), ...beep(.012, [1175, 1568], .05)),
  // ---- what comes out of the sky by itself
  'omen:belt': cue(2, { gap: .5, echo: .6 }, ...comes(.045, 1500, 190, 1.6), air('lowpass', 150, 460, .8, 1.65, .12, 0, { rise: 1.4 })),
  'strike:belt': cue(3, { gap: .2, echo: .65 }, ...stone(.17, 0, .8), ...boom(.2, .01, 1.1, 58), ...rubble(.08, .1, 11, 1.1)),
  'strike:skygun': cue(3, { gap: .2, echo: .75 }, ...boom(.2, 0, 1.2, 56), ...bell(.05, 392, 1.6), ...crack(.1, .01, .7), ...rubble(.06, .12, 8, .9)),
  'omen:flare': cue(3, { gap: 2, echo: .8 }, ...chord(.03, [587.3, 740, 880, 1174.7], 1.6, .1), ...horn(.04, 293.7, 1.4, .1), air('bandpass', 700, 4400, .9, 1.6, .06, 0, { rise: 1 })),
  'omen:dust': cue(3, { gap: 2, echo: .5 }, air('bandpass', 240, 900, .9, 2.8, .16, 0, { rise: 1.4, hold: .2, shake: [2.7, .5] }), air('highpass', 2400, 5200, .5, 2.4, .035, .2, { rise: 1.2, shake: [6.3, .6] })),
  'omen:ion': cue(3, { gap: 2, echo: .8 }, ...crack(.12, 0, .8), ...roll(.18, .12, 2.8), ...zap(.03, 1400, 90, .3)),
  'omen:bolt': cue(1, { gap: .35, echo: .5, stray: .14 }, air('highpass', 6400, 2200, .6, .09, .1, 0, { rise: .001 }), ...crack(.09, .01, .55), ...zap(.03, 2300, 160, .16)),
  'omen:cargo': cue(2, { gap: .5, echo: .5 }, ...motor(.08, 74, 50, 2.1), ...whoosh(.09, 280, 1150, 1.9), ...thump(.16, 2.15), ...beep(.016, [880, 1175], 2.35)),
  crate: cue(3, { gap: .2, echo: .45 }, ...clank(.08, 0, .8), ...thump(.12, .03), ...coins(.03, 5, .06), ...chord(.028, [784, 988, 1318.5], .7, .06, .1)),
  coin: cue(1, { gap: .16, echo: .2 }, ...coins(.036, 3, .05)),
  treasure: cue(3, { gap: .3, echo: .4 }, ...coins(.045, 14, .055), ...chord(.03, [784, 987.8, 1174.7], .5, .07, .1)),
  raze: cue(2, { gap: .15, echo: .5 }, ...boom(.21, 0, 1.1, 74), air('bandpass', 900, 260, .7, 1.2, .11, .08, { rise: .08, hold: .15, shake: [12, .5] }), ...rubble(.12, .15, 13, 1.1)),
  rot: cue(2, { gap: .15, echo: .5 }, ...boom(.17, 0, 1, 66), ...splat(.17, .05, .8), ...splat(.12, .3, .6), ...roar(.08, 130, 60, .9)),
  smash: cue(2, { gap: .15, echo: .55 }, ...boom(.17, 0, 1.1, 70), ...crack(.09, .02, .6), ...splinter(.03, 18, 1, .04, 1400), ...rubble(.07, .2, 7, .9)),
  cavein: cue(2, { gap: .15, echo: .5 }, ...stone(.19, 0, .9), ...boom(.15, .05, 1.1, 60), ...rubble(.12, .12, 13, 1.2), ...splinter(.02, 9, .9, .1, 1300)),
  turret: cue(1, { gap: .2, echo: .4, stray: .1 }, ...crack(.1, 0, .4), ...rubble(.07, .1, 4, .3)),
  corefall: cue(3, { gap: 1, echo: .8 }, ...boom(.26, 0, 1.4, 66), ...crack(.15, .16, .8), ...boom(.24, .3, 2, 58), ...[.46, .62, .8, .98].flatMap(at => boom(.12, at, .7, 90)), ...roll(.24, .3, 3), ...rubble(.12, .4, 16, 2.2), ...bell(.08, 110, 2.6, .18)),
  // ---- the scout drone leaves and comes home
  takeoff: cue(3, { gap: .5, echo: .5 }, ...motor(.07, 62, 210, 1.5), ...whoosh(.09, 320, 1500, 1.4, .12), ...chord(.022, [587.3, 880], .4, .1, .05)),
  touchdown: cue(3, { gap: .5, echo: .45 }, ...motor(.06, 200, 58, 1.7), ...whoosh(.07, 1300, 260, 1.5), ...clank(.07, 1.55), ...chord(.02, [880, 587.3], .4, .1, 1.5)),
  // ---- calls and warnings
  start: cue(3, { gap: .5, echo: .6 }, tone('sawtooth', 73.4, 146.8, .7, .05, 0, { rise: .5, cut: 900 }), ...thump(.2), ...thump(.17, .24), ...horn(.085, 293.7, .4, .3), ...horn(.095, 440, 1.1, .62), ...thump(.22, .62)),
  alarm: cue(3, { gap: 2, echo: .5 }, ...horn(.09, 246.9, .34), ...horn(.09, 185, .34, .36), ...horn(.09, 246.9, .34, .72), ...horn(.09, 185, .5, 1.08), ...thump(.16), ...thump(.16, .72)),
  storm: cue(3, { gap: 2, echo: .8 }, ...roll(.2, 0, 3), ...bell(.09, 98, 3), air('bandpass', 420, 1300, .8, 2.6, .07, .1, { rise: 1.4, shake: [7, .5] })),
  heart: cue(3, { gap: .7, echo: .1 }, tone('sine', 74, 40, .2, .2, 0, { rise: .006 }), tone('sine', 66, 36, .24, .15, .25, { rise: .006 })),
  victory: cue(3, { gap: 1, echo: .6 }, ...thump(.2), ...thump(.18, .36), ...thump(.24, .72), ...horn(.075, 293.7, .3), ...horn(.075, 370, .3, .18), ...horn(.08, 440, .3, .36), ...horn(.095, 587.3, 1.5, .72), ...horn(.06, 440, 1.4, .74), ...chord(.03, [1174.7, 1480, 1760, 2349.3], .8, .09, .8)),
  defeat: cue(3, { gap: 1, echo: .75 }, ...horn(.08, 246.9, .6), ...horn(.08, 233.1, .6, .55), ...horn(.08, 185, .7, 1.1), ...horn(.085, 146.8, 1.7, 1.7), ...thump(.16, 0), ...thump(.16, 1.1), ...thump(.2, 1.7)),
} satisfies Record<string, Cue>
export type CueName = keyof typeof CUES
/** Brings every cue to the loudness meant for it; measured, because filtered noise is far quieter than its gain says. */
const TRIM: Record<CueName, number> = {
  'gun:tracer': 2.3, 'gun:snipe': 2.14, 'gun:rocket': 5.5, 'gun:flame': 2.46, 'gun:shell': 1.87, 'gun:laser': 5.63, 'gun:bomb': 1.63, 'gun:nova': 1.8,
  'gun:acid': 8.72, 'gun:spine': 6.04, 'gun:plasma': 4.59, 'gun:glow': 1.55, 'gun:spore': 1.9, 'gun:claw': 6.22, 'gun:stomp': 1.67, 'gun:arc': 3.66, 'gun:larva': 3.29,
  'gun:relic': 2.6, blast: 1.53, splash: 2.06, fall: 3.57, squish: 1.96, wreck: 1.36, beast: 1.53, 'tower:gauss': 1.87, 'tower:barrage': 5.81, 'tower:lance': 1.65,
  'tower:shell': 1.26, 'tower:nova': 1.51, 'tower:spit': 4.54, 'tower:gland': 2.62, 'tower:lash': 1.75, 'tower:boil': 1.35, 'tower:plague': 1.83, 'hit:shell': 1.21,
  'hit:boil': 1.4, 'hit:nova': 1.18, 'hit:plague': 1.35, volley: 1.49, hatch: 1.91, orbital: 2, 'strike:orbital': 1.91, droppods: 1.84, overdrive: 1.54, repair: 1.39,
  acidrain: 2.2, 'strike:acidrain': 1.91, eruption: 2, pheromone: 1.54, slime: 1.58, laststand: 1.43, awakening: 1.59, order: 1.44, march: 1.26, capture: 1.13,
  lost: 1.21, taken: 1.49, beaten: 2.13, sally: 1.18, siteup: 1.41, 'gift:pulsar': 1.44, 'gift:nano': 1.35, 'gift:mercs': 1.33, 'gift:wrecks': 1.72, gate: 2.5,
  build: 1.33, upgrade: 1.29, crown: .8, coreup: 1.19, sell: 1.33, learn: 1.25, coin: 2.25, treasure: 1.58, raze: 1.36, rot: 1.2, turret: 2.63, corefall: 1.52, start: 1,
  alarm: 1.29, storm: 1.34, heart: 1.27, victory: 1.09, defeat: 1.11, takeoff: 2.06, touchdown: 2.26,
  'gun:gleam': 2.3, 'gun:refract': 2.28, 'gun:disc': 3.44, 'gun:flare': 1.77, 'gun:sunfall': 2.28, 'gun:spectrum': 1.9, 'gun:glimmer': 1.46, 'gun:sunbomb': 1.7, 'gun:dawn': 1.62,
  'gun:daybreak': 1.65, 'gun:redbolt': 4.43, 'gun:rail': 2.15, 'gun:dartlet': 4.79, 'gun:saw': 2.04, 'gun:slug': 1.16, 'gun:annihilate': 2.21, 'gun:shadow': 4.05, 'gun:mine': 1.54,
  'gun:comet': 4.47, 'gun:arrow': 2.83, 'gun:crystal': 2.01, 'gun:ram': 1.48, 'gun:meteor': 1.54, 'gun:antler': 2.48, 'gun:hurl': 1.46, 'gun:glitter': 1.86, 'gun:skyfall': 1.2,
  'gun:songwave': 1.28, 'gun:supernova': 1.91, 'gun:fallen': 1.62, flash: 1.35, crash: 1.51, dim: 1.84, chip: 1.58, shatter: 1.33, crumble: 1.58, 'tower:pinray': 2.33, 'tower:petal': 4.29,
  'tower:sunlance': .9, 'tower:solar': 2.95, 'tower:newsun': 2.46, 'tower:redhail': 2.64, 'tower:quiver': 6.23, 'tower:voidbeam': 1.68, 'tower:longrail': .96, 'tower:singularity': 2.26,
  'tower:starhail': 3.27, 'tower:cometflock': 3.47, 'tower:aurora': 4.21, 'tower:gravity': 1.34, 'tower:starfall': 1.92, 'hit:solar': 1.35, 'hit:newsun': 1.43, 'hit:longrail': 1.3,
  'hit:singularity': 1.61, 'hit:gravity': .94, 'hit:starfall': 1.67, sunstorm: 1.24, 'strike:sunstorm': 1.29, lightbridge: 1.75, highnoon: 1.7, morningdew: 1.82, secondsun: 1.92, railstorm: 1.95,
  'strike:railstorm': 1.73, shadowdrop: 1.98, overclock: 1.34, selfrepair: 1.99, zerohour: 2.55, meteorrain: 1.43, 'strike:meteorrain': 1.57, shootingstars: 1.98, blazeup: 1.52, gatherdust: 1.66,
  lastcomet: 2.02, smash: 1.47, cavein: 1.07,
  'gift:skygun': 1.02, 'gift:drones': 2.57, 'omen:belt': 1.33, 'strike:belt': .89, 'strike:skygun': 1.18, 'omen:flare': 1.38, 'omen:dust': 2.35, 'omen:ion': 1.96, 'omen:bolt': 1.5, 'omen:cargo': 1.04, crate: 1.74,
}
for (const name of Object.keys(CUES) as CueName[]) CUES[name].trim = TRIM[name]

/** Which voice a weapon has. */
const VOICE: Record<ShotLook, CueName | null> = {
  tracer: 'gun:tracer', twin: 'gun:tracer', autogun: 'gun:tracer', merc: 'gun:tracer', gauss: null, snipe: 'gun:snipe', rocket: 'gun:rocket', hive: 'gun:rocket', flame: 'gun:flame', shell: 'gun:shell', laser: 'gun:laser', broadside: 'gun:laser', bomb: 'gun:bomb', lance: null, barrage: null, nova: 'gun:nova',
  acid: 'gun:acid', spine: 'gun:spine', barb: 'gun:spine', segment: 'gun:spine', plasma: 'gun:plasma', glow: 'gun:glow', spore: 'gun:spore', claw: 'gun:claw', blade: 'gun:claw', stomp: 'gun:stomp', arc: 'gun:arc', larva: 'gun:larva', spit: null, lash: 'gun:arc', boil: null, gland: null, plague: null,
  relic: 'gun:relic', ancient: 'gun:relic', colossus: null, rock: null,
  gleam: 'gun:gleam', twinray: 'gun:gleam', feather: 'gun:gleam', zenithray: 'gun:gleam', refract: 'gun:refract', disc: 'gun:disc', flare: 'gun:flare', sunfall: 'gun:sunfall', spectrum: 'gun:spectrum', corona: 'gun:dawn', dawn: 'gun:dawn', glimmer: 'gun:glimmer', sunbomb: 'gun:sunbomb', daybreak: 'gun:daybreak',
  pinray: null, petal: null, sunlance: null, solar: null, newsun: null,
  redbolt: 'gun:redbolt', twinred: 'gun:redbolt', burner: 'gun:redbolt', rail: 'gun:rail', railbroad: 'gun:rail', dartlet: 'gun:dartlet', swarmlet: 'gun:dartlet', flock: 'gun:dartlet', saw: 'gun:saw', slug: 'gun:slug', annihilate: 'gun:annihilate', blackray: 'gun:annihilate', shadow: 'gun:shadow', mine: 'gun:mine',
  redhail: null, quiver: null, voidbeam: null, longrail: null, singularity: null,
  comet: 'gun:comet', twincomet: 'gun:comet', dartlight: 'gun:comet', starray: 'gun:comet', arrow: 'gun:arrow', crystal: 'gun:crystal', ram: 'gun:ram', meteor: 'gun:meteor', antler: 'gun:antler', quake: 'gun:stomp', hurl: 'gun:hurl', glitter: 'gun:glitter', skyfall: 'gun:skyfall', songwave: 'gun:songwave', supernova: 'gun:supernova', fallen: 'gun:fallen',
  starhail: null, cometflock: null, aurora: null, gravity: null, starfall: null,
}
/** Shots that are heard when they land. */
const LANDS: Partial<Record<ShotLook, CueName>> = { shell: 'blast', nova: 'hit:nova', spore: 'splash', boil: 'hit:boil', plague: 'hit:plague', barrage: 'blast', gland: 'splash',
  sunfall: 'flash', petal: 'flash', daybreak: 'flash', solar: 'hit:solar', newsun: 'hit:newsun', slug: 'blast', quiver: 'blast', longrail: 'hit:longrail', singularity: 'hit:singularity', meteor: 'crash', cometflock: 'crash', supernova: 'hit:nova', gravity: 'hit:gravity', starfall: 'hit:starfall' }
/** Many of these come down at once. */
const FLOCKS = new Set<ShotLook>(['barrage', 'gland', 'petal', 'quiver', 'cometflock'])
/** An army as one long noise: a dry crackle, a wet hiss with a growl under it, a choir of light, the drone of machines and the
 * patter of falling stars. */
export const BEDS: Record<RaceId, Bed> = {
  human: [['bandpass', 1900, .8, .5, 13, .9], ['bandpass', 3400, 1, .3, 19, .95], ['lowpass', 190, .7, .9, .4, .35]],
  swarm: [['bandpass', 1150, 1.4, .5, 9.5, .85], ['bandpass', 560, 1.2, .55, 3.1, .6], ['lowpass', 150, .8, 1, .3, .4]],
  radiant: [['bandpass', 1175, 26, 1.87, 5.3, .7], ['bandpass', 1760, 30, 1.58, 7.1, .8], ['bandpass', 2637, 30, 1.08, 9.7, .9], ['bandpass', 5200, 1, .12, 11, .9], ['lowpass', 170, .7, .58, .35, .35]],
  dark: [['bandpass', 235, 5, 1.38, 21, .75], ['bandpass', 880, 3.4, .62, 17, .9], ['bandpass', 2900, 1.4, .35, 23, .95], ['lowpass', 110, .8, 1.38, .5, .3]],
  meteor: [['bandpass', 2350, 7, .77, 8.3, .9], ['bandpass', 3950, 9, .59, 12.7, .95], ['bandpass', 760, 1.6, .34, 2.3, .6], ['lowpass', 140, .8, .85, .3, .45]],
}
/** The wind over the field while star dust or the star itself blows, and the grumble inside of thunderclouds. */
const GALE: Bed = [['bandpass', 430, 1.1, .8, .37, .6], ['bandpass', 1250, 1.6, .34, .83, .8], ['lowpass', 170, .8, .7, .21, .5]], GRUMBLE: Bed = [['lowpass', 120, .9, 1.2, .43, .8], ['bandpass', 5200, .8, .1, 17, .9]]
/** One of the many, one of the giants, and a building of each race when it goes. */
const LAST: Record<RaceId, readonly [soldier: CueName, giant: CueName, building: CueName]> = {
  human: ['fall', 'wreck', 'raze'], swarm: ['squish', 'beast', 'rot'], radiant: ['dim', 'shatter', 'smash'], dark: ['fall', 'wreck', 'raze'], meteor: ['chip', 'crumble', 'cavein'],
}
const raceOf = (type: number): RaceId => { const race = UNITS[type]?.race; return race && race !== 'neutral' ? race : 'human' }

/** The steward does these every few seconds, which is no reason to ring a bell each time. */
const CHORES = new Set<CueName>(['build', 'upgrade', 'crown', 'sell', 'siteup', 'order'])

/** What one event of the battle sounds like to the player of `side`; shots and the many dead are heard as a crowd instead. */
export function cueFor({ k, id, a, side }: Fx, own: number): CueName | null {
  const mine = side === own, known = (name: string) => name in CUES ? name as CueName : null
  switch (k) {
    case 'die': return UNITS[a]?.giant ? LAST[raceOf(a)][1] : null
    case 'tower': return known('tower:' + id)
    case 'strike': return known('strike:' + id)
    case 'cast': case 'resort': return known(id)
    case 'volley': case 'hatch': return k
    case 'raze': return id === 'core' ? 'corefall' : id === 'turret' ? 'turret' : null
    case 'chest': return 'treasure'
    case 'capture': return mine ? 'capture' : a === own ? 'lost' : 'taken'
    // Nobody misses the sky gun, whoever holds it.
    case 'gift': return mine || id === 'skygun' ? known('gift:' + id) : null
    case 'omen': return known('omen:' + id)
    case 'crate': return mine ? k : null
    case 'gate': return mine ? 'gate' : null
    case 'gold': return mine ? 'coin' : null
    case 'upgrade': return mine ? id === 'core' ? 'coreup' : a >= 4 ? 'crown' : 'upgrade' : null
    case 'build': case 'sell': case 'learn': case 'siteup': case 'march': case 'beaten': case 'sally': return mine ? k : null
    case 'raid': case 'hunt': return mine ? 'order' : null
    default: return null
  }
}

/** Listens to one battle and has the orchestra play it, for as long as the player wants sound. */
export class Soundscape {
  private band: Orchestra<CueName> | null = null
  private wait = 0; private beat = 0; private rest = 0
  /** Entries of the two shot logs already heard. */
  private heard = 0; private heavy = 0
  /** Shots a second of each army, and where on the screen they come from. */
  private readonly noise = [0, 0]; private readonly from = [[0, 0], [0, 0]]
  /** What is still in the air. */
  private due: { at: number; name: CueName; x: number; y: number; gain: number }[] = []
  constructor(private readonly battle: Battle, private readonly side: number, private readonly place: (x: number, y: number) => Place, private readonly ask: typeof gameAudio = gameAudio) {}
  /** The orchestra on the current output, or none while muted, hidden or before the first press. */
  private get stage() {
    const now = this.ask()
    if (this.band && this.band.out !== now?.output) { this.band.dispose(); this.band = null }
    if (now && !this.band) this.band = new Orchestra<CueName>(now.audio, now.output, CUES)
    return this.band
  }
  play(name: CueName, x?: number, y?: number, pace = 1) { this.stage?.play(name, x === undefined ? HERE : this.place(x, y!), pace) }
  /** One batch of what happened. Entries `from` to `till` are the steward's doing. */
  hear(events: readonly Fx[], pace = 1, from = 0, till = 0) {
    const { stage } = this
    if (!stage || !events.length) return
    const fallen = new Map<CueName, { n: number; e: Fx }>()
    for (const [i, e] of events.entries()) {
      const name = e.k === 'raze' && e.id !== 'core' && e.id !== 'turret' ? LAST[this.battle.sides[e.side as 0 | 1]?.race.id ?? 'human'][2] : cueFor(e, this.side)
      if (name && i >= from && i < till && CHORES.has(name)) { if (this.rest <= 0) { this.rest = 4; this.soft(stage, name, e.x, e.y, .45) } }
      else if (name) stage.play(name, this.place(e.x, e.y), pace)
      // Any of the fallen may stand for the rest.
      else if (e.k === 'die') { const last = LAST[raceOf(e.a)][0], one = fallen.get(last); if (!one) fallen.set(last, { n: 1, e }); else if (Math.random() * ++one.n < 1) one.e = e }
    }
    for (const [name, { n, e }] of fallen) if (Math.random() < .3 + n * .06) this.soft(stage, name, e.x, e.y, Math.min(1.4, .5 + n * .06))
  }
  private soft(stage: Orchestra<CueName>, name: CueName, x: number, y: number, by: number) { const at = this.place(x, y); stage.play(name, { pan: at.pan, gain: at.gain * by }) }
  /** Call every frame: the gunfire of the two armies, whatever lands, and a pulse while the player is on the brink. */
  tick(dt: number, moving: boolean) {
    const { stage, battle } = this, { crowd } = battle
    if (!stage) { this.heard = crowd.log.count; this.heavy = crowd.heavy.count; this.due.length = 0; return }
    const { sky } = battle
    stage.murmur('gale', GALE, moving ? sky.is('dust') && sky.on ? .045 : battle.time > sky.storm ? .02 : 0 : 0); stage.murmur('grumble', GRUMBLE, moving && sky.is('ion') && sky.on ? .03 : 0)
    if (!moving) { for (const { side, race } of battle.sides) stage.murmur('army' + side, BEDS[race.id], 0); return }
    this.wait -= dt; this.beat -= dt; this.rest -= dt
    this.watch()
    if (this.wait <= 0) { const span = .06 - Math.min(0, this.wait); this.wait = .05 + Math.random() * .04; this.pick(stage, span) }
    if (this.due.length) {
      const now = battle.time
      for (const { at, name, x, y, gain } of this.due) if (at <= now) this.soft(stage, name, x, y, gain)
      this.due = this.due.filter(o => o.at > now)
    }
    if (this.beat <= 0 && battle.resortState(this.side as 0 | 1) === null) { this.beat = 1.15; stage.play('heart') }
  }
  /** Shots of buildings: big shells are heard again when they come down. */
  private watch() {
    const { heavy } = this.battle.crowd
    for (let n = Math.max(this.heavy, heavy.count - heavy.size); n < heavy.count; n++) {
      const at = n % heavy.size * SHOT_FIELDS, { data } = heavy, { look } = GUNS[data[at + 8]], name = LANDS[look]
      if (this.due.length >= 40) continue
      if (name) this.due.push({ at: data[at + 6] + data[at + 7], name: look === 'shell' ? 'hit:shell' : name, x: data[at + 3], y: data[at + 4], gain: FLOCKS.has(look) ? .7 : 1 })
      // The turrets of the places.
      else if (look === 'relic') this.due.push({ at: data[at + 6], name: 'gun:relic', x: data[at], y: data[at + 1], gain: .4 + Math.random() * .6 })
    }
    this.heavy = heavy.count
  }
  /** Out of all shots since the last time, one per kind of weapon speaks for the others. */
  private pick(stage: Orchestra<CueName>, span: number) {
    const { log } = this.battle.crowd, { data } = log as ShotLog, seen = new Map<CueName, { n: number; at: number }>(), count = [0, 0], sum = [[0, 0], [0, 0]]
    const first = Math.max(this.heard, log.count - log.size), stride = Math.max(1, Math.ceil((log.count - first) / 240))
    for (let n = first; n < log.count; n += stride) {
      const at = n % log.size * SHOT_FIELDS, name = VOICE[GUNS[data[at + 8]].look], who = data[at + 9]
      if (who < 2) { count[who] += stride; sum[who][0] += data[at] * stride; sum[who][1] += data[at + 1] * stride }
      if (!name) continue
      const one = seen.get(name)
      if (!one) seen.set(name, { n: stride, at }); else { one.n += stride; if (Math.random() * one.n < stride) one.at = at }
    }
    this.heard = log.count
    for (const k of [0, 1]) {
      this.noise[k] += (count[k] / span - this.noise[k]) * .25
      if (count[k]) for (const axis of [0, 1]) this.from[k][axis] += (sum[k][axis] / count[k] - this.from[k][axis]) * .3
    }
    for (const { side, race } of this.battle.sides) stage.murmur('army' + side, BEDS[race.id], Math.min(.05, Math.sqrt(this.noise[side]) * .0016), this.place(this.from[side][0], this.from[side][1]).pan)
    // The rarer a weapon, the more its shots deserve to be heard; three voices at a time are plenty. Most of them are far
    // away and now and then one is close, or the gunfire turns into a wall.
    const turn = [...seen].filter(([name, { n }]) => Math.random() < .3 + CUES[name].rank * .3 + n * .04).map(one => [CUES[one[0]].rank + Math.random() * 1.6, one] as const).sort((a, b) => b[0] - a[0]).slice(0, 3)
    for (const [, [name, { at }]] of turn) {
      this.soft(stage, name, data[at], data[at + 1], .3 + .95 * Math.random() ** 2.4)
      const lands = LANDS[GUNS[data[at + 8]].look]
      if (lands && this.due.length < 40) this.due.push({ at: data[at + 6] + data[at + 7], name: lands, x: data[at + 3], y: data[at + 4], gain: .5 + Math.random() * .4 })
    }
  }
  dispose() { this.band?.dispose(); this.band = null }
}
