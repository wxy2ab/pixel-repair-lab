// Everything one hears of Five Lights that is not the fighting itself: people on the radio, lamps, the shift book, the star map, buttons,
// the things the later tasks are about, and what is to be seen in the long scenes. Synthesized and mixed like the cues of the battle.
//
// Whatever has a pitch takes it from five notes, D E F# A B, with few exceptions that are meant to sound wrong. Every piece of the
// music has these five in its key, so a sign is never out of tune, whatever is playing. And somebody knocks in most of them: 咚、咚咚.
import { gameAudio, whenAudible } from '../../challengeSound'
import { bell, boom, clank, cue, glass, motor, rubble, splinter, stone, thump } from '../star-claw/cues'
import { air, Orchestra, tone, type Cue, type Layer } from '../star-claw/mixer'
import type { Mood, Voice } from './story/types'
import type { RaceId } from './types'

/** The five notes, counted up and down from the D above middle C: 5 is the D an octave higher, -5 the one below. */
export const note = (step: number) => 293.66 * 2 ** (Math.floor(step / 5) + [0, 2, 4, 7, 9][(step % 5 + 5) % 5] / 12)

// ---- voices ---------------------------------------------------------------------------------------
/** A syllable: from one pitch to another, so many seconds, how loud, when, and which one of its word it is. */
type Syllable = (hz: number, to: number, s: number, g: number, at: number, nth: number) => Layer[]
/** An open and a closed mouth, by what is left of a sawtooth. */
const MOUTH = [1150, 620, 1500, 760]
const spoken: Syllable = (hz, to, s, g, at, nth) => [
  tone('sawtooth', hz, to, s, g * .55, at, { rise: .014, hold: .55, cut: MOUTH[nth % 4] }), tone('triangle', hz, to, s * 1.1, g, at, { rise: .008, hold: .4 }), air('bandpass', 2300, 1400, 2, .024, g * .5, at, { rise: .002 })]
const hummed: Syllable = (hz, to, s, g, at) => [
  tone('sine', hz, to, s, g, at, { rise: s * .22, hold: .5 }), tone('triangle', hz * 2, to * 2, s * .9, g * .22, at, { rise: s * .25, hold: .45, shake: [29, .4] }), tone('sine', hz * 3, to * 3, s * .7, g * .08, at, { rise: s * .3, hold: .4 })]
/** Somebody taps on a shell from inside. */
const tap = (g: number, hz: number, at: number, s = .075): Layer[] => [tone('sine', hz * 1.12, hz * .84, s, g, at, { rise: .002 }), tone('triangle', hz * 2.42, hz * 2.2, s * .4, g * .34, at, { rise: .001 }), air('bandpass', 1450, 820, 2.6, .028, g * .8, at, { rise: .001 })]
const VOICE: Readonly<Record<Exclude<Voice, 'narrator'>, Syllable>> = {
  cendeng: spoken, recruit: (hz, to, s, g, at, nth) => spoken(hz, to, s, g, at, nth + 2),
  /** She beats time for herself. */
  xiaohui: (hz, to, s, g, at, nth) => [...hummed(hz, to, s, g, at, nth), ...tap(g * .55, 392, at)],
  /** Counts coins. */
  xianzhao: (hz, to, s, g, at) => [tone('sine', hz, to, s * 2.2, g, at, { rise: .003 }), tone('sine', hz * 2.005, to * 2, s * 1.2, g * .3, at, { rise: .003 }), air('highpass', 5200, 4200, .7, .02, g * .16, at, { rise: .002 })],
  /** Codes, all of the same length. Only the last one stays a little. */
  lingqi: (hz, to, s, g, at) => [tone('square', hz, to, s, g * .6, at, { rise: .003, hold: .75, cut: 2600 }), tone('sine', hz, to, s * 1.5, g * .9, at, { rise: .003, hold: .5 }), tone('sine', hz * 4, to * 4, s * .8, g * .12, at, { rise: .003, hold: .6 }), air('highpass', 3600, 3200, .8, .008, g * .7, at, { rise: .001 })],
  shanya: (hz, to, s, g, at) => [tone('triangle', hz, to, s, g, at, { rise: .012, hold: .4 }), tone('sine', hz * 2, to * 2, s * .8, g * .25, at, { rise: .02, hold: .3 }), air('bandpass', 1250, 560, 3.5, .045, g * 1.5, at, { rise: .001 }), tone('sine', 190, 92, .06, g * .9, at, { rise: .002 })],
  /** Felt rather than heard; the upper notes are for whoever has small speakers. */
  laoshan: (hz, to, s, g, at) => [tone('sine', hz, to, s, g * .75, at, { rise: s * .35, hold: .5 }), tone('triangle', hz * 2, to * 2, s, g * .6, at, { rise: s * .4, hold: .5, shake: [5.2, .3] }), tone('sine', hz * 3, to * 3, s * .9, g * .45, at, { rise: s * .4, hold: .45 }), tone('sine', hz * 5, to * 5, s * .8, g * .15, at, { rise: s * .45, hold: .4, shake: [5.2, .4] }), air('lowpass', 420, 240, .9, s, g * .7, at, { rise: s * .3, hold: .3, shake: [17, .6] })],
  muhou: (hz, to, s, g, at, nth) => [...hummed(hz, to, s, g, at, nth), ...hummed(hz * 1.4983, to * 1.4983, s, g * .5, at + .02, nth)],
  /** The tape has stretched, and here and there nothing is left of it. */
  tape: (hz, to, s, g, at) => [tone('triangle', hz, to, s, g, at, { rise: .01, hold: .6, shake: [13, .7] }), tone('sawtooth', hz * 1.01, to, s, g * .3, at, { rise: .01, hold: .6, cut: 900, shake: [9, .8] }), air('bandpass', 1900, 1500, .8, s * 1.3, g * .55, at, { rise: .004, hold: .7, shake: [37, .9] }), air('highpass', 4200, 3600, .8, .006, g * .7, at + s * 1.4, { rise: .001 })],
  crew: (hz, to, s, g, at, nth) => [...spoken(hz, to, s, g, at, nth + 1), air('bandpass', 1750, 1650, 1.4, s, g * .35, at, { rise: .006, hold: .7 })],
}
/** What each of them says, in two ways: note, seconds, seconds until the next one, and the note it slides to. */
type Said = readonly (readonly [step: number, s: number, next: number, to?: number])[]
const SAYS: Readonly<Record<keyof typeof VOICE, readonly [Said, Said]>> = {
  // Two facts, and a worry that is only half admitted.
  cendeng: [[[-2, .12, .16], [-2, .11, .17], [-3, .26, 0, -2]], [[-1, .11, .15], [-2, .12, .2], [-3, .26, 0, -2]]],
  // Long, short-short.
  xiaohui: [[[3, .22, .33, 4], [5, .09, .12], [5, .14, 0, 6]], [[4, .22, .33, 3], [5, .09, .12], [6, .14, 0, 5]]],
  xianzhao: [[[8, .09, .13], [7, .09, .13], [6, .09, .13], [5, .24, 0]], [[7, .09, .13], [7, .09, .13], [8, .09, .13], [6, .24, 0]]],
  lingqi: [[[-1, .05, .09], [-1, .05, .09], [-1, .05, .17], [-1, .05, .09], [0, .11, 0]], [[-1, .05, .09], [-1, .05, .17], [-1, .05, .09], [-2, .05, .09], [0, .11, 0]]],
  shanya: [[[0, .1, .15], [3, .2, 0, 4]], [[1, .09, .13], [0, .08, .13], [3, .2, 0, 4]]],
  laoshan: [[[-7, 1.1, 0, -8]], [[-8, 1.2, 0, -7]]],
  muhou: [[[-1, .34, .3, 0], [-2, .55, 0]], [[0, .3, .28, -1], [-2, .55, 0, -1]]],
  recruit: [[[1, .08, .11], [2, .08, .11], [3, .08, .11], [4, .16, 0, 5]], [[2, .08, .11], [2, .08, .11], [4, .16, 0, 5]]],
  tape: [[[-2, .13, .25], [-1, .06, .13], [-2, .18, 0, -4]], [[-1, .07, .21], [-1, .13, .19], [-3, .14, 0, -4]]],
  crew: [[[-1, .1, .14], [0, .15, 0, -1]], [[0, .1, .14], [-1, .09, .13], [0, .13, 0]]],
}
/** What a mood does to a voice: notes higher or lower, how much faster, where the last syllable goes, and how long it hesitates before that. */
const MOODS: Readonly<Record<Mood, readonly [up: number, pace: number, end: number, wait: number]>> = { calm: [0, 1, 0, 0], warm: [0, .86, 0, 0], worried: [0, 1.05, 1, .13], amused: [0, 1.18, 2, 0], grave: [-1, .78, -1, .04], glad: [2, 1.2, 1, 0] }
/** Glass and machines do not slide. Their last note is simply another one. */
const STEADY: ReadonlySet<Voice> = new Set<Voice>(['xianzhao', 'lingqi'])
/** Everybody is as loud as he should be; measured. */
const HEARD: Readonly<Record<keyof typeof VOICE, number>> = { cendeng: 1.05, xiaohui: 1.06, xianzhao: 1.29, lingqi: .73, shanya: 1.23, laoshan: 1.42, muhou: .81, recruit: .99, tape: 1.67, crew: 1.22 }
function utter(voice: keyof typeof VOICE, mood: Mood, way: number): Cue {
  const [up, pace, end, wait] = MOODS[mood], said = SAYS[voice][way], layers: Layer[] = []
  let at = 0
  said.forEach(([step, s, next, goal = step], k) => {
    const last = k === said.length - 1, to = goal + up + (last ? end : 0)
    if (last) at += wait
    layers.push(...VOICE[voice](note(STEADY.has(voice) ? to : step + up), note(to), s / pace, .06, at, k)); at += next / pace
  })
  return { ...cue(2, { gap: .12, echo: voice === 'laoshan' || voice === 'muhou' ? .4 : .16, stray: .012 }, ...layers), trim: HEARD[voice] }
}

// ---- lamps ----------------------------------------------------------------------------------------
/** The tune of all of them begins like this: A, B F#, A. A lamp that is lit answers with the D it has been waiting for. */
const call = (sound: Syllable, g: number, up: number, at: number): Layer[] => [[3, .3, 0], [4, .14, .32], [2, .14, .47], [3, .5, .62]].flatMap(([step, s, wait], nth) => sound(note(step + up), note(step + up), s, g, at + wait, nth))
/** A spark, then warmth that spreads, and at last the people it belongs to. */
const lamp = (...figure: Layer[]) => cue(3, { gap: .3, echo: .7 }, air('bandpass', 2300, 700, 1, .13, .06, 0, { rise: .003 }), tone('sine', note(-10), note(-5), .5, .09, .04, { rise: .3 }),
  ...[-5, -2, 0, 2].map((step, i) => tone('triangle', note(step), note(step), 2.6 - i * .1, .026 - i * .002, .2 + i * .1, { rise: 1.1, hold: .5, cut: 1400 })), ...figure, ...bell(.036, note(5), 1.9, 1.24), air('highpass', 5200, 7600, .8, 1.3, .007, 1, { rise: .5 }))
/** The seals under the agreement: each adds its note, and with the fifth one all of them sound. */
const seal = (n: number) => cue(3, { gap: .3, echo: .55 }, ...thump(.13), air('lowpass', 1500, 300, .8, .12, .06, 0, { rise: .002 }), ...clank(.03, .01, .7), ...(n < 4 ? bell(.05, note(n + 5), 1.1, .07) : [5, 6, 7, 8, 9].flatMap((step, i) => bell(.034, note(step), 2.1 - i * .12, .07 + i * .075))), ...(n < 4 ? [] : [tone('triangle', note(-5), note(-5), 2.2, .07, .1, { rise: .3, hold: .4 })]))

// ---- knocks ---------------------------------------------------------------------------------------
/** 咚、咚咚: one, then two, in the same measure wherever somebody knocks in this game. The last quarter of the bar is left for whoever answers. */
export const BAR = .96
const KNOCKS = [0, BAR / 2, BAR * 3 / 4]
type Strike = (g: number, at: number, nth: number) => Layer[]
const knocks = (strike: Strike, times: readonly number[] = KNOCKS, force: readonly number[] = [1, .82, .9]) => times.flatMap((at, nth) => strike(force[nth % force.length], at, nth))
/** Steel as thick as a hand. One feels it give, and for a moment something rings behind it. */
const steel: Strike = (g, at) => [tone('sine', 98, 56, .3, .16 * g, at, { rise: .003 }), tone('sine', note(-5), note(-5) * .985, .42, .09 * g, at, { rise: .002 }), tone('triangle', note(1), note(1) * .985, .22, .1 * g, at, { rise: .002 }), tone('sine', note(5) * 1.03, note(5), .13, .06 * g, at, { rise: .001 }), air('bandpass', 1250, 640, 1.2, .026, .2 * g, at, { rise: .001 })]
/** The same wall, and the fist is on the other side of it. */
const behind: Strike = (g, at) => [tone('sine', 88, 54, .32, .12 * g, at, { rise: .009 }), tone('sine', note(-5), note(-5) * .985, .4, .09 * g, at, { rise: .008 }), tone('triangle', note(1), note(1) * .98, .24, .11 * g, at, { rise: .007 })]
/** The queen knocks with her belly. */
const belly: Strike = (g, at) => [tone('sine', 122, 78, .34, .16 * g, at, { rise: .008 }), tone('triangle', note(-3) * 1.06, note(-5), .24, .11 * g, at, { rise: .007 }), tone('sine', note(0), note(-2), .19, .12 * g, at, { rise: .006 }), air('lowpass', 520, 160, .8, .13, .1 * g, at, { rise: .005 })]
/** A small claw on a shell, in earnest. */
const claw: Strike = (g, at) => tap(.12 * g, note(5), at, .085)
/** Old Mountain, from very far below. The upper notes are for whoever has small speakers. */
const rock: Strike = (g, at) => [tone('sine', 74, 40, .8, .15 * g, at, { rise: .012 }), tone('triangle', note(-5) * 1.04, note(-7), .5, .1 * g, at, { rise: .01 }), tone('sine', note(-1) * 1.05, note(-3), .34, .15 * g, at, { rise: .008 }), air('lowpass', 800, 140, .8, .42, .3 * g, at, { rise: .006 })]

// ---- the gate -------------------------------------------------------------------------------------
/** It is so old that it hums to itself, always the same tune: A, B F#, A. The ring is no longer quite round, so every note rubs against itself. */
const ring = (from: number, to: number, s: number, g: number, at: number): Layer[] => [tone('triangle', note(from), note(to), s, g, at, { rise: s * .26, hold: .55 }), tone('triangle', note(from) * 1.008, note(to) * 1.008, s, g * .7, at, { rise: s * .3, hold: .5 }), tone('sine', note(from - 5), note(to - 5), s, g * .9, at, { rise: s * .26, hold: .55 }), tone('sawtooth', note(from), note(to), s, g * .3, at, { rise: s * .35, hold: .5, cut: 760 })]

// ---- the list -------------------------------------------------------------------------------------
export const SIGNS = {
  // ---- buttons
  press: cue(1, { gap: .03, echo: .08, stray: .02 }, tone('sine', note(5), note(4), .05, .06, 0, { rise: .002 }), air('bandpass', 1900, 1100, 1.8, .022, .05, 0, { rise: .001 })),
  /** The one button a page is about. */
  go: cue(1, { gap: .06, echo: .3, stray: 0 }, tone('triangle', note(3), note(3), .1, .05, 0, { rise: .003 }), tone('triangle', note(5), note(5), .24, .055, .075, { rise: .004 }), tone('sine', note(10), note(10), .16, .014, .075, { rise: .004 }), air('bandpass', 1700, 1000, 1.8, .024, .05, 0, { rise: .001 })),
  back: cue(1, { gap: .05, echo: .1, stray: .02 }, tone('sine', note(3), note(2), .06, .06, 0, { rise: .002 }), tone('sine', note(0), note(0), .09, .04, .05, { rise: .003 }), air('bandpass', 1200, 700, 1.6, .025, .05, 0, { rise: .001 })),
  on: cue(1, { gap: .05, echo: .12, stray: 0 }, ...clank(.02, 0, .9), tone('sine', note(3), note(5), .1, .05, .02, { rise: .004, hold: .5 })),
  off: cue(1, { gap: .05, echo: .12, stray: 0 }, ...clank(.02, 0, .75), tone('sine', note(5), note(3), .1, .04, .02, { rise: .004 })),
  /** Not now, or not like this. */
  error: cue(2, { gap: .2, echo: .15, stray: 0 }, tone('triangle', note(-1), note(-1) * .97, .11, .08, 0, { rise: .004 }), tone('triangle', note(-3), note(-3) * .96, .2, .09, .125, { rise: .004 }), air('lowpass', 520, 240, .8, .07, .05, 0, { rise: .002 })),
  /** A pen, twice, and a dot. */
  saved: cue(1, { gap: .5, echo: .2, stray: .02 }, air('bandpass', 2100, 3000, 2.2, .075, .04, 0, { rise: .02 }), air('bandpass', 2700, 1900, 2.2, .06, .035, .095, { rise: .015 }), tone('sine', note(8), note(8), .22, .028, .19, { rise: .003 })),
  // ---- the star map, the shift book, the wall with the badges
  map: cue(2, { gap: .4, echo: .75, stray: 0 }, tone('sine', note(-5), note(-5), 1.3, .07, 0, { rise: .4, hold: .3 }), air('bandpass', 260, 1500, .8, .8, .05, 0, { rise: .4 }), ...[5, 8, 7, 10, 12].flatMap((step, i) => glass(.018 - i * .001, note(step), .7, .12 + i * .105))),
  node: cue(1, { gap: .04, echo: .4, stray: 0 }, ...glass(.032, note(8), .32), tone('sine', note(-2), note(-5), .1, .05, 0, { rise: .003 })),
  /** A star that cannot be reached yet. */
  shut: cue(1, { gap: .1, echo: .15, stray: .02 }, tone('triangle', note(-2), note(-3), .08, .07, 0, { rise: .003 }), ...clank(.02, .05, .55)),
  page: cue(1, { gap: .15, echo: .12, stray: .07 }, air('bandpass', 700, 2500, .9, .2, .06, 0, { rise: .13 }), air('bandpass', 3100, 1700, 1, .11, .03, .15, { rise: .012 }), air('bandpass', 1300, 480, .9, .1, .07, .24, { rise: .004 }), tone('sine', 150, 85, .07, .03, .25, { rise: .003 })),
  /** One shift goes, the next one is there: a stamp, a question, an answer. */
  shift: cue(3, { gap: .5, echo: .6 }, ...thump(.13), air('lowpass', 1700, 320, .8, .12, .07, 0, { rise: .002 }), air('bandpass', 900, 2200, 1, .16, .03, .16, { rise: .09 }), ...bell(.04, note(3), 1.1, .42), ...bell(.048, note(5), 1.9, .86), tone('triangle', note(-5), note(-5), 1.7, .05, .86, { rise: .12, hold: .35 }), tone('triangle', note(-2), note(-2), 1.6, .035, .9, { rise: .16, hold: .35 })),
  /** Knocked at the door: somebody has something to give. */
  earned: cue(3, { gap: .6, echo: .6 }, ...clank(.05, 0, .8), ...[3, 5, 7].flatMap((step, i) => bell(.036, note(step), .9, .06 + [0, .24, .36][i])), ...bell(.04, note(8), 1.7, .54), tone('triangle', note(0), note(0), 1.4, .05, .54, { rise: .02, hold: .3 }), air('highpass', 5600, 8000, .8, .8, .007, .5, { rise: .25 })),
  claimed: cue(3, { gap: .25, echo: .45 }, air('bandpass', 900, 2400, 1, .13, .05, 0, { rise: .07 }), ...thump(.09, .11), ...[5, 8, 10].flatMap((step, i) => glass(.034, note(step), .7, .13 + i * .055)), tone('triangle', note(0), note(0), .7, .045, .13, { rise: .006, hold: .2 })),
  // ---- the radio
  'radio:in': cue(2, { gap: .3, echo: .12, stray: 0 }, air('bandpass', 1500, 2000, 1.1, .075, .06, 0, { rise: .006, hold: .6 }), tone('sine', note(6), note(6), .055, .045, .05, { rise: .004, hold: .6 }), tone('sine', note(8), note(8), .1, .045, .115, { rise: .004, hold: .4 })),
  'radio:out': cue(1, { gap: .3, echo: .12, stray: 0 }, tone('sine', note(8), note(8), .05, .032, 0, { rise: .004, hold: .6 }), tone('sine', note(5), note(5), .07, .034, .06, { rise: .004, hold: .4 }), air('bandpass', 1900, 1200, 1.1, .1, .05, .1, { rise: .004, hold: .4 })),
  // ---- lamps
  'lamp:human': lamp(...call(spoken, .046, 0, .55)), 'lamp:swarm': lamp(...call(VOICE.xiaohui, .06, 0, .55)), 'lamp:radiant': lamp(...call(VOICE.xianzhao, .046, 5, .55)),
  'lamp:dark': lamp(...call(VOICE.lingqi, .036, 0, .55)), 'lamp:meteor': lamp(...call(VOICE.shanya, .05, 0, .55), tone('sine', note(-7), note(-5), 2.2, .05, .5, { rise: 1, hold: .5 })),
  /** A small one: a channel light, a wick, a shelter. */
  lit: cue(3, { gap: .15, echo: .5 }, air('bandpass', 2100, 800, 1.2, .07, .06, 0, { rise: .003 }), tone('triangle', note(0), note(0), .9, .05, .03, { rise: .09, hold: .3 }), tone('triangle', note(3), note(3), .85, .035, .06, { rise: .1, hold: .3 }), ...glass(.034, note(7), .8, .1)),
  unlit: cue(3, { gap: .3, echo: .35 }, tone('triangle', note(3), note(-2), .5, .06, 0, { rise: .004 }), tone('sine', note(2), note(-3), .45, .035, .05, { rise: .01 }), air('bandpass', 1500, 380, 1.2, .26, .05, .04, { rise: .01 })),
  // ---- before a wave, and after it
  /** Somebody knocks at the gate, and this time it is not a guest. */
  warning: cue(3, { gap: 1.5, echo: .55 }, ...thump(.17), ...thump(.14, .5), ...thump(.18, .75), tone('sawtooth', note(-9), note(-8), 1.7, .05, .1, { rise: 1, hold: .7, cut: 520 }), tone('triangle', note(-4), note(-3), 1.6, .06, .2, { rise: .9, hold: .7 }), air('bandpass', 240, 760, 1, 1.5, .05, .1, { rise: 1.1 })),
  /** Everybody breathes out. */
  repelled: cue(3, { gap: 1, echo: .7 }, ...thump(.12), ...[-5, -2, 0, 2].map((step, i) => tone('triangle', note(step), note(step), 1.5, .045, .05 + i * .06, { rise: .05, hold: .25 })), ...bell(.034, note(5), 1.5, .32), ...bell(.022, note(8), 1.3, .47), air('bandpass', 1300, 320, .8, 1, .04, .05, { rise: .2 })),
  /** Something that was to be looked after is gone. */
  loss: cue(3, { gap: .5, echo: .6 }, ...thump(.13), tone('triangle', note(-1), note(-1), .5, .07, .05, { rise: .01, hold: .3 }), tone('triangle', note(-3), note(-4), 1.2, .075, .42, { rise: .02, hold: .25 }), tone('sine', note(-8), note(-9), 1.3, .08, .42, { rise: .04, hold: .3 })),
  // ---- what the tasks are about
  /** The shuttle: twice, the second time for longer, and its wheels. */
  shuttle: cue(3, { gap: 1, echo: .5 }, ...[[0, .15], [.24, .5]].flatMap(([at, s]) => [-2, 0, 2].flatMap(step => [tone('sawtooth', note(step) * .996, note(step), s, .022, at, { rise: .02, hold: .7, cut: 1300 }), tone('triangle', note(step), note(step), s, .03, at, { rise: .02, hold: .7 })])), ...[.86, .98, 1.3, 1.42].flatMap(at => [...clank(.02, at, .6), tone('sine', 120, 62, .1, .05, at, { rise: .002 })])),
  /** A ship far out, heard over the water. */
  ship: cue(3, { gap: 1.5, echo: .8 }, ...[-10, -7, -5].map((step, i) => tone('sawtooth', note(step), note(step) * .994, 1.8, .06 - i * .012, i * .03, { rise: .22, hold: .6, cut: 480 })), tone('triangle', note(-5), note(-5) * .994, 1.8, .07, 0, { rise: .22, hold: .6 }), tone('triangle', note(-2), note(-2) * .994, 1.7, .03, .06, { rise: .25, hold: .6 })),
  /** Home: the doors open, ding-dong. */
  arrived: cue(3, { gap: .4, echo: .55 }, ...bell(.045, note(7), 1, 0), ...bell(.05, note(5), 1.6, .32), tone('triangle', note(0), note(0), 1.2, .05, .32, { rise: .01, hold: .25 }), air('bandpass', 2400, 1500, .9, .35, .035, .5, { rise: .05 })),
  /** Out of the hiss comes an answer, and is handed on. */
  relay: cue(3, { gap: .5, echo: .75 }, air('bandpass', 1100, 1900, 1.1, .42, .05, 0, { rise: .28, shake: [23, .6] }), ...[[8, .3, .045], [8, .42, .045], [10, .54, .05], [8, .84, .016], [10, .96, .018], [10, 1.26, .008]].map(([step, at, g]) => tone('sine', note(step), note(step), .1, g, at, { rise: .004, hold: .5 }))),
  /** On a thick wall of metal, the last one a little too hard. */
  knock: cue(3, { gap: .8, echo: .5 }, ...knocks(steel, KNOCKS, [1, .84, 1.12])),
  /** From inside an egg. */
  'knock:egg': cue(2, { gap: .8, echo: .3, stray: .03 }, ...knocks((g, at, nth) => tap(g * .12, [196, 233, 220][nth], at, [.16, .12, .15][nth]), KNOCKS, [1, .8, .96])),
  /** Three towers that nobody can mix up: one long and round, three short and high, two heavy and low. */
  'echo:circle': cue(3, { gap: .3, echo: .7 }, tone('sine', note(5), note(5), 1.9, .08, 0, { rise: .05, hold: .4, shake: [4.4, .16] }), tone('sine', note(10), note(10), 1.4, .014, 0, { rise: .06, hold: .3 }), tone('triangle', note(0), note(0), 1.7, .03, 0, { rise: .06, hold: .4 })),
  'echo:triangle': cue(3, { gap: .3, echo: .7 }, ...[0, .17, .34].flatMap(at => [tone('triangle', note(8), note(8), .3, .055, at, { rise: .002 }), tone('sine', note(13), note(13), .12, .014, at, { rise: .002 }), air('bandpass', 2600, 2000, 3, .018, .03, at, { rise: .001 })])),
  'echo:square': cue(3, { gap: .3, echo: .7 }, ...[0, .46].flatMap(at => [tone('square', note(-5), note(-5), .62, .06, at, { rise: .004, hold: .15, cut: 1300 }), tone('sine', note(-10), note(-10), .6, .05, at, { rise: .004, hold: .1 }), tone('triangle', note(0), note(0), .5, .035, at, { rise: .004, hold: .1 }), tone('sine', 150, 60, .1, .08, at, { rise: .002 }), air('lowpass', 1100, 260, .8, .1, .1, at, { rise: .002 })])),
  /** Out of turn. It would rather say nothing for a while. */
  wrong: cue(3, { gap: .4, echo: .4 }, tone('triangle', note(0), note(0) * .9, .34, .07, 0, { rise: .004, shake: [11, .6] }), tone('triangle', note(0) * 1.06, note(0) * .84, .5, .05, .02, { rise: .004, shake: [7, .6] }), air('lowpass', 460, 160, .8, .2, .07, 0, { rise: .003 })),
  /** It feels its way across, and holds. */
  beam: cue(3, { gap: .4, echo: .6 }, tone('sine', note(-2), note(3), .34, .06, 0, { rise: .12, shake: [19, .5] }), air('bandpass', 600, 2200, 1.6, .34, .05, 0, { rise: .28 }), ...[[-2, .035], [0, .04], [3, .035], [8, .014]].map(([step, g]) => tone('triangle', note(step), note(step), 1.4, g, .32, { rise: .02, hold: .4, shake: [6.2, .14] })), ...glass(.03, note(8), .9, .32)),
  'beam:off': cue(3, { gap: .4, echo: .4 }, tone('triangle', note(3), note(-3), .42, .07, 0, { rise: .003, shake: [23, .6] }), air('bandpass', 2000, 420, 1.4, .3, .05, 0, { rise: .003 })),
  /** Calibrating: two notes that rub against each other until they are one. */
  'repair:tune': cue(3, { gap: .5, echo: .3 }, tone('triangle', note(3), note(3), 1.35, .045, 0, { rise: .05, hold: .7 }), tone('triangle', note(3) * 1.055, note(3), 1.35, .045, 0, { rise: .05, hold: .7 }), ...clank(.045, 1.28, .9)),
  /** Wiring: click, click, click, and current. */
  'repair:wire': cue(3, { gap: .5, echo: .3 }, ...clank(.045, 0, 1.05), ...clank(.045, .2, 1.05), ...clank(.05, .4, .95), air('bandpass', 2600, 1500, 1.2, .09, .06, .55, { rise: .002, shake: [61, .9] }), tone('sawtooth', note(-5), note(-5), .7, .05, .58, { rise: .2, hold: .5, cut: 700 }), tone('sine', note(0), note(0), .7, .05, .58, { rise: .25, hold: .5 })),
  /** Testing the lamp: it flickers, and stays. */
  'repair:light': cue(3, { gap: .5, echo: .5 }, ...[[0, .05], [.13, .04], [.22, .09]].flatMap(([at, s]) => [tone('triangle', note(3), note(3), s, .05, at, { rise: .002, hold: .7 }), air('bandpass', 2300, 2000, 2, s, .03, at, { rise: .002, hold: .6 })]), ...[0, 3, 5, 7].map((step, i) => tone('triangle', note(step), note(step), 1.5, .042 - i * .005, .46 + i * .015, { rise: .02, hold: .35 })), ...glass(.034, note(10), 1, .48)),
  /** A bite out of the mountain, and what the mountain thinks of it. */
  quarry: cue(3, { gap: .8, echo: .45, stray: .03 }, ...motor(.1, 150, 88, .42), ...clank(.06, .3, .6), ...stone(.08, .3, .5), ...rubble(.13, .36, 7, .55), tone('sine', note(-8), note(-10), 1.2, .04, .55, { rise: .25, hold: .3 }), tone('triangle', note(-3), note(-5), 1.1, .065, .58, { rise: .3, hold: .3, shake: [5.6, .4] })),
  /** It gives way. */
  crack: cue(3, { gap: .8, echo: .5 }, ...stone(.08, 0, .8), ...rubble(.17, .05, 10, .9), ...splinter(.018, 6, .5, .02, 1200), tone('triangle', note(-3), note(-6), 1.3, .075, .2, { rise: .1, hold: .3, shake: [5.6, .4] })),
  /** Asleep. */
  snore: cue(2, { gap: 2, echo: .35, stray: .04 }, tone('sawtooth', note(-10), note(-9), 1.3, .05, 0, { rise: .8, cut: 820, shake: [21, .8] }), tone('triangle', note(-4), note(-5), 1.5, .045, 1.5, { rise: .3, hold: .2 }), air('bandpass', 680, 340, 1.2, 1.5, .09, 1.5, { rise: .25 })),
  /** Something has been heard in its sleep. */
  stir: cue(3, { gap: .7, echo: .45 }, tone('sine', note(-7), note(-9), .8, .05, 0, { rise: .1, hold: .3, shake: [13, .5] }), tone('triangle', note(-2), note(-4), .7, .065, 0, { rise: .12, hold: .3, shake: [13, .5] }), ...rubble(.12, .1, 5, .5)),
  /** Old Mountain puts a foot down, half a second after he has been asked to. */
  stomp: cue(3, { gap: .4, echo: .55 }, air('bandpass', 260, 900, 1, .5, .05, 0, { rise: .42 }), ...boom(.065, .5, .8, 76), ...stone(.06, .5, .7), ...rubble(.24, .54, 11, .9), air('bandpass', 1100, 420, .9, .22, .2, .5, { rise: .002 }), tone('triangle', note(-3), note(-4), 1.2, .1, .52, { rise: .02, hold: .25, shake: [5.6, .3] })),
  /** A stone child comes down, and finds its feet. */
  child: cue(3, { gap: .4, echo: .45 }, ...stone(.07, 0, .24), ...rubble(.04, .05, 4, .25), ...VOICE.shanya(note(5), note(5), .12, .05, .34, 0), ...VOICE.shanya(note(5), note(7), .22, .055, .52, 1)),
  /** Somebody leafs through old promissory notes and adds up the interest. */
  paper: cue(2, { gap: .6, echo: .2, stray: .03 }, ...[0, .3, .56].flatMap(at => [air('bandpass', 800, 2300, .9, .13, .055, at, { rise: .08 }), air('bandpass', 2600, 1500, 1, .07, .03, at + .12, { rise: .005 })]), ...[[8, .22], [8, .5], [7, .78]].flatMap(([step, at]) => VOICE.xianzhao(note(step), note(step), .1, .022, at, 0))),
  /** One look at the radar decides: this is what it is. */
  known: cue(3, { gap: .3, echo: .7 }, tone('sine', note(10), note(10), .5, .035, 0, { rise: .004 }), tone('sine', note(8), note(8), .1, .03, .3, { rise: .004, hold: .5 }), tone('sine', note(10), note(10), .16, .03, .41, { rise: .004, hold: .4 })),
  // ---- singing along: three times somebody begins the tune, and three times it wants an answer note by note
  'verse:1': cue(3, { gap: .4, echo: .5 }, ...[[3, .5, 0], [4, .24, .55], [2, .24, .82], [3, .8, 1.09]].flatMap(([step, s, at]) => hummed(note(step), note(step), s, .06, at, 0)), ...tap(.045, 330, 0), ...tap(.035, 392, .55), ...tap(.04, 370, .82)),
  'verse:2': cue(3, { gap: .4, echo: .5 }, ...[[4, .5, 0], [5, .24, .55], [3, .24, .82], [4, .8, 1.09]].flatMap(([step, s, at]) => hummed(note(step), note(step), s, .06, at, 0)), ...tap(.045, 330, 0), ...tap(.035, 392, .55), ...tap(.04, 370, .82)),
  'verse:3': cue(3, { gap: .4, echo: .5 }, ...[[1, .5, 0], [2, .24, .55], [0, .24, .82], [1, .8, 1.09]].flatMap(([step, s, at]) => hummed(note(step), note(step), s, .06, at, 0)), ...tap(.045, 330, 0), ...tap(.035, 392, .55), ...tap(.04, 370, .82)),
  /** The note that has been missing. */
  sung: cue(3, { gap: .4, echo: .65 }, ...hummed(note(0), note(0), 1.3, .06, 0, 0), ...hummed(note(5), note(5), 1.2, .035, .03, 0), ...hummed(note(2), note(2), 1.2, .03, .06, 0), ...bell(.026, note(5), 1.4, .02), ...tap(.05, 330, 0)),
  /** Nobody has joined in. It will come round again. */
  again: cue(3, { gap: .4, echo: .4 }, ...hummed(note(1), note(-2), .5, .045, 0, 0), ...tap(.04, 330, .55)),
  /** The notes of the song, one for each tower: dum, ting, hum. */
  'beat:circle': cue(3, { gap: .3, echo: .5 }, ...tap(.15, note(-2), 0, .3), tone('triangle', note(-5), note(-5) * .985, .55, .06, 0, { rise: .003 }), tone('triangle', note(0), note(0) * .985, .42, .045, 0, { rise: .003 })),
  'beat:triangle': cue(3, { gap: .3, echo: .6 }, ...bell(.06, note(8), 1.5, 0), tone('sine', note(3), note(3), .5, .02, 0, { rise: .003 })),
  'beat:square': cue(3, { gap: .3, echo: .5 }, ...tap(.05, 330, 0), ...[[0, .06], [-2, .04]].flatMap(([step, g]) => [tone('sine', note(step), note(step), 1.6, g, 0, { rise: .05, hold: .5 }), tone('triangle', note(step) * 2, note(step) * 2, 1.5, g * .3, 0, { rise: .06, hold: .45, shake: [29, .5] })]), tone('sawtooth', note(-5), note(-5), 1.5, .024, 0, { rise: .06, hold: .5, cut: 700 })),
  /** In time, and the right one: the shell knocks back. */
  caught: cue(2, { gap: .1, echo: .45 }, ...tap(.06, note(3), 0), ...tap(.075, note(5), .11, .1), ...glass(.024, note(8), .6, .12)),
  /** Light travels with the song, and arrives on the beat. */
  pulse: cue(1, { gap: .5, echo: .7 }, ...glass(.02, note(8), .9), tone('sine', note(0), note(0), 1.2, .045, 0, { rise: .1, hold: .3 }), tone('triangle', note(3), note(3), 1.1, .022, 0, { rise: .12, hold: .3 })),
  'seal:1': seal(0), 'seal:2': seal(1), 'seal:3': seal(2), 'seal:4': seal(3), 'seal:5': seal(4),
  // ---- what is to be seen in the long scenes
  /** Somebody knocks back. */
  'knock:answer': cue(3, { gap: .8, echo: .75 }, ...knocks(behind)),
  /** The queen, and the queen when the gate shut in front of her song: the third one never came. */
  'knock:queen': cue(3, { gap: .8, echo: .4 }, ...knocks(belly)), 'knock:stops': cue(3, { gap: .8, echo: .4 }, ...knocks(belly, KNOCKS.slice(0, 2))),
  /** Xiaohui: all three; a single one, to stand in for the queen; and twice in a row, but the second time there is one missing. */
  'knock:child': cue(3, { gap: .8, echo: .3 }, ...knocks(claw)), 'knock:one': cue(3, { gap: .4, echo: .3 }, ...claw(1, 0, 0)), 'knock:short': cue(3, { gap: .8, echo: .3 }, ...knocks(claw, [...KNOCKS, BAR * 1.5, BAR * 2])),
  /** Old Mountain: the one that was missing, and all of it. */
  'knock:stone': cue(3, { gap: .6, echo: .85 }, ...rock(1, 0, 0), ...rubble(.05, .2, 4, .6)), 'knock:fifth': cue(3, { gap: .8, echo: .85 }, ...knocks(rock), ...rubble(.05, .94, 4, .6)),
  hum: cue(2, { gap: 1.8, echo: .55 }, ...[[-2, .72, 0], [-1, .4, .55], [-3, .4, .82], [-2, 1.25, 1.09]].flatMap(([step, s, at]) => ring(step, step, s, .05, at)), tone('sine', note(-12), note(-12), 2.4, .05, 0, { rise: .5, hold: .6 })),
  /** A stone child does it for him, twice. It is not the same. */
  'hum:child': cue(3, { gap: .8, echo: .3 }, ...[0, .74].flatMap(at => [...hummed(note(5), note(5) * .985, .62, .06, at, 0), air('bandpass', 1250, 700, 3, .5, .02, at, { rise: .15 })])),
  /** The same tune, until it gives out: the last note does not come. */
  'hum:out': cue(3, { gap: 1.8, echo: .55 }, ...[[-2, -2, .78, 0], [-1, -1, .46, .58], [-3, -7, 1.35, .9]].flatMap(([from, to, s, at]) => ring(from, to, s, .05, at)), tone('sine', note(-12), note(-16), 2.3, .05, 0, { rise: .4, hold: .5 })),
  /** All five in one breath, and then the gate. */
  'lamps:out': cue(3, { gap: 1, echo: .6 }, ...[4, 3, 2, 1, 0].flatMap((step, i) => [tone('triangle', note(step), note(step - 4), .34, .07, i * .07, { rise: .004 }), air('bandpass', 1700, 420, 1.2, .2, .05, i * .07 + .02, { rise: .008 })]), tone('triangle', note(0), note(-7), 1.2, .06, .5, { rise: .03, hold: .15 }), tone('triangle', note(-5), note(-12), 1.3, .08, .5, { rise: .03, hold: .15 }), tone('sine', note(-10), note(-14), 1.2, .05, .5, { rise: .03, hold: .2 }), air('lowpass', 620, 90, .9, 1.1, .08, .5, { rise: .02 }), tone('sine', 150, 62, .12, .06, 1.42, { rise: .002 })),
  /** Everybody pushes: iron on stone, until it locks. */
  'lamps:turn': cue(3, { gap: 1, echo: .4 }, air('bandpass', 250, 330, 1.8, 1.65, .13, 0, { rise: .35, hold: .75, shake: [13, .55] }), air('bandpass', 900, 1200, 4, 1.6, .06, .02, { rise: .4, hold: .7, shake: [21, .8] }), tone('sawtooth', 62, 70, 1.62, .05, 0, { rise: .4, hold: .75, cut: 420, shake: [13, .4] }), ...clank(.05, 1.66, .5), ...thump(.1, 1.66)),
  /** The ring catches, piece after piece, all the way round. */
  'gate:lit': cue(3, { gap: 1, echo: .7 }, ...[[-10, .05], [-7, .05], [-5, .055]].map(([step, g], i) => tone('triangle', note(step), note(step), 3.6 - i * .1, g, i * .12, { rise: 1.5, hold: .62 })), tone('sawtooth', note(-5) * 1.004, note(-5), 3.3, .02, .2, { rise: 1.7, hold: .6, cut: 620 }), ...[-5, -3, -2, 0, -3, -2, 0, 1, -2, 0, 2, 3].map((step, i) => tone('triangle', note(step), note(step), 1.15, .045, .08 + i * .22, { rise: .1, hold: .2, cut: 1300 })), air('bandpass', 220, 760, .8, 2.9, .035, 0, { rise: 1.7, hold: .6 })),
  /** It has stood still for a thousand years: a spring lets go, the big hand moves, and then it simply goes on. */
  clock: cue(3, { gap: 1, echo: .35 }, ...clank(.05, 0, .62), tone('sine', note(13), note(13) * .99, .3, .012, .01, { rise: .002 }), tone('sine', 330, 262, .09, .07, .9, { rise: .002 }), ...[0, 1, 2, 3].flatMap(i => [air('bandpass', i % 2 ? 2500 : 3100, i % 2 ? 2100 : 2600, 4, .02, .11 - i * .012, i * .9, { rise: .001 }), tone('triangle', i % 2 ? 1180 : 1420, i % 2 ? 1120 : 1350, .035, .04 - i * .004, i * .9, { rise: .001 })])),
  /** A latch, and hinges that want oil. */
  door: cue(2, { gap: .5, echo: .3, stray: .03 }, ...clank(.035, 0, .55), tone('sawtooth', 84, 122, .36, .045, .07, { rise: .12, hold: .6, cut: 1500, shake: [31, .7] }), air('bandpass', 760, 1180, 9, .34, .1, .08, { rise: .12, hold: .6, shake: [37, .8] }), air('lowpass', 420, 180, .8, .4, .06, .03, { rise: .08 })),
  /** One match. Whether anything comes of it is seen later. */
  match: cue(2, { gap: .3, echo: .2, stray: .05 }, air('bandpass', 3000, 4700, 1.1, .15, .07, 0, { rise: .03, hold: .5, shake: [53, .7] }), air('lowpass', 2400, 700, .7, .36, .07, .13, { rise: .02 }), air('highpass', 5200, 4300, .8, .22, .02, .15, { rise: .01 })),
  /** Four thousand of them, and nobody is asleep any more. */
  eggs: cue(2, { gap: .05, echo: .35, stray: .05 }, ...Array.from({ length: 15 }, (_, i) => { const t = (i * .618 + .11) % 1, hz = 300 + (i * 379) % 420; return [tone('sine', hz * 1.12, hz * .84, .07, .05 + (i * 5 % 7) * .006, t * 1.5, { rise: .002 }), air('bandpass', 1500 + hz, 900 + hz, 2.6, .024, .05, t * 1.5, { rise: .001 })] }).flat()),
  /** China, put down with care. */
  cup: cue(2, { gap: .2, echo: .2, stray: .03 }, tone('sine', note(13), note(13), .13, .03, 0, { rise: .001 }), tone('sine', note(13) * 1.52, note(13) * 1.52, .08, .016, 0, { rise: .001 }), tone('sine', 230, 150, .07, .07, 0, { rise: .002 }), air('bandpass', 1900, 1200, 2, .016, .06, 0, { rise: .001 }), tone('sine', note(13), note(13), .1, .012, .085, { rise: .001 })),
  /** The water boils. */
  kettle: cue(2, { gap: 1, echo: .3, stray: .02 }, air('lowpass', 380, 620, .9, 1.3, .06, 0, { rise: .5, hold: .7, shake: [15, .5] }), tone('sine', note(8), note(13), 1.15, .035, .25, { rise: .55, hold: .75, shake: [6.5, .25] }), air('bandpass', note(8) * 2, note(13) * 2, 5, 1.1, .04, .28, { rise: .6, hold: .75 })),
  /** Two strokes. */
  pen: cue(1, { gap: .3, echo: .15, stray: .04 }, air('bandpass', 2000, 3100, 2.2, .15, .045, 0, { rise: .03, hold: .5 }), air('bandpass', 2900, 1900, 2.2, .12, .04, .24, { rise: .02, hold: .4 })),
  /** Old Mountain breathes out. He is asleep. */
  breath: cue(2, { gap: 1, echo: .35, stray: .04 }, tone('triangle', note(-4), note(-5), 1.4, .045, 0, { rise: .22, hold: .2 }), tone('sine', note(-9), note(-10), 1.4, .025, 0, { rise: .25, hold: .2 }), air('bandpass', 700, 340, 1.2, 1.4, .13, 0, { rise: .2 })),
  // ---- the endless watch
  /** Nobody is at the gate for the moment: the clock, a breath, the kettle. */
  rest: cue(3, { gap: 1, echo: .7 }, ...[-5, -2, 1, 3].map((step, i) => tone('triangle', note(step), note(step), 2, .036, i * .07, { rise: .35, hold: .4, cut: 1500 })), ...[.5, 1.5].map(at => air('bandpass', 1900, 1500, 7, .02, .06, at, { rise: .001 })), air('bandpass', 1500, 2100, 1.6, 1.1, .018, .5, { rise: .7 })),
  /** Three sheets are laid on the table. */
  choice: cue(3, { gap: .4, echo: .5 }, ...[3, 5, 7].flatMap((step, i) => [air('bandpass', 1100, 1900, 1, .08, .05, i * .16, { rise: .04 }), ...glass(.034, note(step), .7, .05 + i * .16)])),
  chosen: cue(3, { gap: .25, echo: .5 }, ...thump(.11), air('lowpass', 1500, 320, .8, .1, .06, 0, { rise: .002 }), ...[0, 3, 5].map((step, i) => tone('triangle', note(step), note(step), .8, .042, .05 + i * .03, { rise: .006, hold: .2 })), ...glass(.03, note(8), .9, .1)),
  /** The gate has held for another round number of waves. */
  milestone: cue(3, { gap: .5, echo: .65 }, ...boom(.05, 0, .5, 74), ...call(spoken, .04, 0, .1), ...[0, 2, 5].map(step => tone('triangle', note(step), note(step), 1.5, .036, 1.16, { rise: .02, hold: .3 })), ...bell(.034, note(5), 1.6, 1.16)),
} satisfies Record<string, Cue>
/** Everything there is to be heard besides the battle. */
export type SignId = keyof typeof SIGNS
export const isSign = (name: string): name is SignId => Object.hasOwn(SIGNS, name)

/** Brings each of them to the loudness meant for it; measured, because filtered noise is far quieter than its gain says. */
const TRIM: Partial<Record<SignId, number>> = {
  press: 2.55, go: 1.72, back: 1.63, on: .86, off: 2.38, error: 1.49, saved: 2.06, map: .97, node: 1.96, shut: 2.61, page: 2.71, shift: 1.36, earned: 1.34, claimed: 1.06,
  'radio:in': 1.16, 'radio:out': 1.22, 'lamp:human': 1.46, 'lamp:swarm': 1.38, 'lamp:radiant': 1.94, 'lamp:dark': 1.25, 'lamp:meteor': 1.63, lit: 1.1, unlit: 1.53, warning: 1.22, repelled: 1, loss: .78, shuttle: 1.02, ship: .76,
  arrived: 1.15, relay: 1.18, 'echo:circle': .88, 'echo:triangle': 3.29, 'echo:square': .98, wrong: 2.52, beam: 1.01, 'beam:off': 2.38, 'repair:tune': .93, 'repair:wire': 1.02, 'repair:light': .99, quarry: 1.55, crack: 1.49,
  snore: 1.14, paper: 4.01, stir: 1.09, stomp: 1.07, child: 1.28, known: 1.5, 'verse:1': .91, 'verse:2': .97, 'verse:3': 1.03, sung: 1.06, again: 1.2, 'beat:circle': 1.59, 'beat:triangle': 1.46, 'beat:square': 1.01, caught: 2.17,
  pulse: .81, 'seal:1': 1.43, 'seal:2': 1.37, 'seal:3': 1.39, 'seal:4': 1.37, 'seal:5': 1.23, rest: .83, choice: 1.87, chosen: .97, milestone: 1.15,
  knock: 1.07, 'knock:answer': .856, 'knock:queen': .907, 'knock:stops': .973, 'knock:child': 2.06, 'knock:one': 3.52, 'knock:short': 1.98, 'knock:stone': .823, 'knock:fifth': .717, 'knock:egg': 1.56,
  hum: .416, 'hum:child': .663, 'hum:out': .516, 'lamps:out': .77, 'lamps:turn': .951, 'gate:lit': .746, clock: 2.87, door: 2.01, match: 1.69, eggs: 1.95, cup: 2.37, kettle: .791, pen: 3.22, breath: .837,
}
for (const id of Object.keys(SIGNS) as SignId[]) (SIGNS[id] as Cue).trim = TRIM[id] ?? 1

// ---- playing --------------------------------------------------------------------------------------
const spokenBy = (voice: Exclude<Voice, 'narrator'>, mood: Mood, way: number) => `voice:${voice}:${mood}:${way}`
/** The list and all the voices in all their moods. */
export const BOOK: Readonly<Record<string, Cue>> = { ...SIGNS, ...Object.fromEntries((Object.keys(VOICE) as (keyof typeof VOICE)[]).flatMap(voice => (Object.keys(MOODS) as Mood[]).flatMap(mood => [0, 1].map(way => [spokenBy(voice, mood, way), utter(voice, mood, way)] as const)))) }
/** As loud as the battle, so the two can be mixed by what a sign is worth. */
export const LOUDNESS = .6
export interface How { /** Seconds until it is heard. */ after?: number; /** From left, -1, to right, 1. */ pan?: number; /** Quieter, down to 0, for what is far away. */ gain?: number }
/** Seconds it takes to fall silent. A low hum that is simply cut off would click. */
const FADE = .12
/** Players who come for the first sign and can be sent home without the others. */
class Band {
  private on: { players: Orchestra<string>; door: GainNode; out: AudioNode } | null = null
  /** On the press that wakes the sound as well. While muted or hidden nothing happens. */
  play(name: string, how: How = {}) { whenAudible(() => { this.now(name, how) }) }
  private now(name: string, { after = 0, pan = 0, gain = 1 }: How) {
    const now = gameAudio()
    if (this.on && this.on.out !== now?.output) this.dismiss()
    if (!now) return
    if (!this.on) { const door = now.audio.createGain(); door.connect(now.output); this.on = { players: new Orchestra<string>(now.audio, door, BOOK, LOUDNESS), door, out: now.output } }
    this.on.players.play(name, { pan, gain }, 1, now.audio.currentTime + after)
  }
  dismiss() {
    if (!this.on) return
    const { players, door } = this.on, now = players.audio.currentTime
    this.on = null
    door.gain.setValueAtTime(1, now); door.gain.linearRampToValueAtTime(0, now + FADE)
    setTimeout(() => { players.dispose(); door.disconnect() }, FADE * 1000 + 40)
  }
}
const band = new Band()
/** What is to be seen in a long scene has players of its own: they stop when the scene does, and the button that has stopped it is heard to the end. */
export const scenery = new Band()
/** Sends all players home. The next sign calls them again. */
export function dismiss() { band.dismiss(); scenery.dismiss() }
export function play(id: SignId, how: How = {}) { band.play(id, how) }

/** Everybody has said something this often, so nobody says the same thing twice in a row. */
const turns = new Map<Voice, number>()
/** In a long scene everybody stands in the same room, and nobody needs the radio. It says how many seconds a voice waits for whatever else belongs to its line; null is no voice at all, for somebody who knocks instead of speaking. */
let scene: (() => number | null) | null = null
export function inScene(wait: typeof scene) { scene = wait }
/** The call sign of whoever speaks, in the mood of the line. `first` is the first line of a message, which comes in over the radio. Whoever tells the story has none. */
export function speak(voice: Voice, { mood = 'calm', first = false, ...how }: How & { mood?: Mood; first?: boolean } = {}) {
  const wait = scene ? scene() : first ? .24 : 0
  if (voice === 'narrator' || wait === null) return
  const turn = turns.get(voice) ?? 0
  turns.set(voice, turn + 1)
  if (first && !scene) play('radio:in', how)
  band.play(spokenBy(voice, mood, turn % 2), { ...how, after: (how.after ?? 0) + wait })
}
/** The lamp of a people is lit. */
export const lampOf = (race: RaceId): SignId => `lamp:${race}`

// ---- pages ----------------------------------------------------------------------------------------
const usual = (button: Element): SignId => button.getAttribute('role') === 'switch' ? button.getAttribute('aria-checked') === 'true' ? 'off' : 'on' : button.classList.contains('fl-back') ? 'back' : button.classList.contains('df-go') ? 'go' : 'press'
/** Gives every button below an element its sound, so that no page has to think of it. `data-sign="page"` on a button or around it names another one, `data-sign=""` none, and
 * `data-sign="usual"` the one it would have had by itself. `within` leaves out whatever does not lie in one of these. Returns the way to stop. */
export function listen(root: HTMLElement, within?: string): () => void {
  const heard = ({ target }: Event) => {
    const button = target instanceof Element ? target.closest('button, a[href], [role="button"], summary') : null
    if (!button || !root.contains(button) || within && !button.closest(within)) return
    const named = button.closest<HTMLElement>('[data-sign]')?.dataset.sign, id = named === undefined || named === 'usual' ? usual(button) : named
    if (isSign(id)) play(id)
  }
  // Before the page answers: whatever it shows next may not have the button any more, and a switch would already stand the other way.
  root.addEventListener('click', heard, true)
  return () => { root.removeEventListener('click', heard, true) }
}
