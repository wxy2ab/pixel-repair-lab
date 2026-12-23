// The songs of the four season gods. Each of them has a tune, an instrument and a pace of its own, and all of them stay on
// the same five notes as everything else in the valley. The instruments are made on the spot as well.
export type Desk = { a: AudioContext; out: AudioNode; echo: AudioNode; hiss: AudioBuffer }
type Voice = (d: Desk, f: number, at: number, long: number, loud: number) => void
/** Something to be played `at` seconds after the song has begun. */
export type Beat = { at: number; play(d: Desk, t: number): void }

const SCALE = [0, 2, 4, 7, 9]
/** The pitch of a step on the five-note scale above `root`. */
export const hz = (step: number, root: number) => root * 2 ** ((Math.floor(step / 5) * 12 + SCALE[((step % 5) + 5) % 5]) / 12)

// ---- Instruments -----------------------------------------------------------------------------------------------------
/** A tone that swells up to `loud` within `soft` seconds and is gone after `long`; whatever it was made of is let go. */
function tone(d: Desk, kind: OscillatorType, f: number, at: number, long: number, loud: number, more: { soft?: number; hold?: number; through?: number; close?: number; bend?: number; sway?: number; wet?: number } = {}) {
  const { a } = d, o = a.createOscillator(), g = a.createGain(), soft = more.soft ?? .006, end = at + long; o.type = kind; o.frequency.value = f
  if (more.bend) { o.detune.setValueAtTime(more.bend, at); o.detune.linearRampToValueAtTime(0, at + .07) }
  g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + soft); if (more.hold) g.gain.setValueAtTime(loud, at + Math.max(soft, more.hold)); g.gain.exponentialRampToValueAtTime(.0001, end)
  let last: AudioNode = o; const made: AudioNode[] = [o, g]
  if (more.through) { const low = a.createBiquadFilter(); low.type = 'lowpass'; low.frequency.setValueAtTime(more.through, at); if (more.close) low.frequency.exponentialRampToValueAtTime(more.close, at + Math.min(.5, long)); last.connect(low); last = low; made.push(low) }
  if (more.sway) { const slow = a.createOscillator(), deep = a.createGain(); slow.frequency.value = 5.1; deep.gain.setValueAtTime(0, at); deep.gain.linearRampToValueAtTime(more.sway, at + Math.min(.7, long * .6)); slow.connect(deep); deep.connect(o.detune); slow.start(at); slow.stop(end); made.push(slow, deep) }
  last.connect(g); g.connect(d.out); if (more.wet) { const wet = a.createGain(); wet.gain.value = more.wet; g.connect(wet); wet.connect(d.echo); made.push(wet) }
  o.start(at); o.stop(end + .03); o.onended = () => { for (const n of made) n.disconnect() }
}
function breath(d: Desk, f: number, at: number, long: number, loud: number) {
  const { a } = d, s = a.createBufferSource(), band = a.createBiquadFilter(), g = a.createGain(); s.buffer = d.hiss; s.loop = true; band.type = 'bandpass'; band.frequency.value = f; band.Q.value = 2.4
  g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + .05); g.gain.exponentialRampToValueAtTime(loud * .3, at + Math.min(.25, long * .6)); g.gain.exponentialRampToValueAtTime(.0001, at + long); s.connect(band); band.connect(g); g.connect(d.out); s.start(at, Math.abs(f % 2)); s.stop(at + long + .03); s.onended = () => { s.disconnect(); band.disconnect(); g.disconnect() }
}
const box: Voice = (d, f, at, long, loud) => { tone(d, 'sine', f, at, long, loud, { wet: .8 }); if (f * 3 < 16_000) tone(d, 'sine', f * 3.01, at, long * .3, loud * .22) }
const harp: Voice = (d, f, at, long, loud) => { tone(d, 'triangle', f, at, long, loud, { bend: 22, wet: .5 }); tone(d, 'sawtooth', f, at, long * .5, loud * .3, { through: f * 7, close: f * 1.6 }) }
const flute: Voice = (d, f, at, long, loud) => { tone(d, 'triangle', f, at, long + .18, loud, { soft: .07, hold: long * .72, through: f * 2.4, sway: 9, bend: -38, wet: .5 }); breath(d, f * 2, at, long, loud * .16) }
const bamboo: Voice = (d, f, at, long, loud) => { tone(d, 'sine', f, at, long + .2, loud, { soft: .09, hold: long * .7, sway: 15, bend: -90, wet: .7 }); tone(d, 'triangle', f * 2, at, long * .8, loud * .16, { soft: .1, through: f * 4 }); breath(d, f * 1.5, at, long, loud * .42) }
const glass: Voice = (d, f, at, long, loud) => { tone(d, 'sine', f, at, long + 1.6, loud, { wet: 1 }); if (f * 2.756 < 15_000) tone(d, 'sine', f * 2.756, at, .9, loud * .2, { wet: .6 }); if (f * 5.404 < 15_000) tone(d, 'sine', f * 5.404, at, .35, loud * .08) }
/** Two tones that hardly differ, far in the background. */
const pad: Voice = (d, f, at, long, loud) => { for (const k of [.9975, 1.0025]) tone(d, 'triangle', f * k, at, long + 1.4, loud, { soft: Math.min(1.5, long * .4), hold: long * .7, through: 760 }) }
/** A large drum, struck softly far away. */
const drum = (d: Desk, at: number, loud: number) => { const { a } = d, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(104, at); o.frequency.exponentialRampToValueAtTime(56, at + .16); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + .75); o.connect(g); g.connect(d.out); o.start(at); o.stop(at + .8); o.onended = () => { o.disconnect(); g.disconnect() } }
/** The bamboo whistle of a kite that leans into the wind. */
const whistle = (d: Desk, f: number, at: number, long: number, loud: number) => { const { a } = d, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f * .86, at); o.frequency.exponentialRampToValueAtTime(f * 1.1, at + long * .4); o.frequency.exponentialRampToValueAtTime(f * .94, at + long); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + long * .45); g.gain.exponentialRampToValueAtTime(.0001, at + long); o.connect(g); g.connect(d.out); g.connect(d.echo); o.start(at); o.stop(at + long + .03); o.onended = () => { o.disconnect(); g.disconnect() } }

// ---- Scores ----------------------------------------------------------------------------------------------------------
type Line = { at: number; step: number; long: number }
/** Reads `2 3 5:2 -`: steps of the scale, each with its length in beats, and a dash for a rest. */
function read(score: string): Line[] { let at = 0; const out: Line[] = []; for (const word of score.split(/\s+/)) { const [step, n = '1'] = word.split(':'), long = +n; if (step !== '-') out.push({ at, step: +step, long }); at += long } return out }
type Song = { /** Seconds to a beat, and beats to a bar. */ beat: number; bar: number; root: number; voice: Voice; loud: number; lead: string; /** The step on which every bar rests, and what is plucked above it: beat and distance. */ ground: string; pluck: Voice; figure: readonly (readonly [beat: number, up: number])[]; soft: number; more(add: (at: number, play: Beat['play']) => void, s: Song): void }
const SONGS: readonly Song[] = [
  // Spring: a waltz for a flute, light as petals.
  { beat: .47, bar: 3, root: 392, voice: flute, loud: .086, pluck: harp, soft: .038, figure: [[0, 0], [1, 3], [2, 5]],
    lead: '2 3 5 4:1.5 3:.5 2 3 5 6 5:3 7 6 5 6:1.5 4:.5 3 2 3 1 5:3 5 7 8 7:1.5 6:.5 5 6 7 9 8:3 9 8 7 6:1.5 5:.5 4 3 5 6 5:4', ground: '0 -1 1 0 -1 1 -2 0 0 -1 1 -2 -1 1 -2 0',
    more: (add, s) => { for (const [i, n] of read('5 7 8 7:1.5 6:.5 5 6 7 9 8:3 9 8 7').entries()) if (i % 2 === 0) add((24 + n.at) * s.beat, (d, t) => box(d, hz(n.step + 5, s.root), t, 1.4, .022)) } },
  // Summer: a harp that climbs a little higher every time, a drum far away, and stars that come down.
  { beat: .42, bar: 4, root: 349, voice: harp, loud: .17, pluck: harp, soft: .056, figure: [[0, 0], [1.5, 3], [2.5, 5], [3.5, 3]],
    lead: '0:.5 2:.5 3:.5 5:.5 3 2 1:.5 3:.5 4:.5 6:.5 4 3 2:.5 4:.5 5:.5 7:.5 6 5 6:3 - 5:.5 7:.5 8:.5 10:.5 9 8 7:.5 8:.5 9:.5 7:.5 6 5 6 7:.5 6:.5 5 3 5:4 8:1.5 7:.5 6 7 5:1.5 6:.5 4 3 4 5 6 8 7:2 6 5 5:5', ground: '0 1 -1 -2 0 -1 1 0 -1 1 -2 -2 0',
    more: (add, s) => { for (let bar = 0; bar < 13; bar++) { add(bar * 4 * s.beat, (d, t) => drum(d, t, bar > 2 && bar < 9 ? .15 : .1)); if (bar === 3 || bar === 7 || bar === 11 || bar === 12) for (let i = 0; i < 9; i++) add((bar * 4 + 1.2) * s.beat + i * .075, (d, t) => box(d, hz(18 - i * 1 - (bar % 2), s.root), t, .8, .024 - i * .0014)) } } },
  // Autumn: a bamboo flute that slides from note to note, and the whistles of the kites.
  { beat: .55, bar: 4, root: 294, voice: bamboo, loud: .08, pluck: harp, soft: .038, figure: [[0, 0], [1, 3], [2.5, 5]],
    lead: '1:1.5 2:.5 4 5 4 2 1:2 4:1.5 5:.5 6 7 6:4 7 8:.5 7:.5 6 5 4 5:.5 4:.5 2:2 1 2 4 2 1:3 - 6:2 7 5 6:5', ground: '1 -1 -1 1 -1 1 -2 1 -1 1',
    more: (add, s) => { for (const [at, f, long] of [[2, 1040, 3.4], [9, 1310, 2.8], [15.5, 880, 3.8], [23, 1180, 3], [31, 1040, 3.6]] as const) add(at * s.beat, (d, t) => whistle(d, f, t, long, .012)) } },
  // Winter: bells of ice over one deep bowl, with a great deal of room between them.
  { beat: .64, bar: 4, root: 262, voice: glass, loud: .088, pluck: pad, soft: .028, figure: [[0, 0], [0, 3]],
    lead: '9:2 7 6 4:3 5 6:2 7 5 4:4 9:1.5 10:.5 9 7 11:3 9 7 6 5 6 4:5', ground: '-1 -1 1 -1 -1 2 1 -1',
    more: (add, s) => { for (const bar of [0, 2, 4, 6]) add(bar * 4 * s.beat, (d, t) => { for (const f of [110, 110.9]) tone(d, 'sine', f, t, 5, .05, { soft: .02 }) }); for (const [at, step] of [[3.5, 16], [6, 14], [6.5, 17], [10.5, 15], [13, 18], [13.5, 16], [14.5, 14], [19, 17], [22, 19], [22.5, 16], [23.5, 18], [27, 15], [29.5, 17], [30, 19], [31, 21]]) add(at * s.beat, (d, t) => box(d, hz(step, s.root), t, 1.1, .015)) } },
]
/** Everything that is heard when a god of the seasons is over the town, in order, and how many seconds it takes. */
export function songOf(god: number): { beats: Beat[]; long: number } {
  const s = SONGS[god], beats: Beat[] = [], add = (at: number, play: Beat['play']) => { beats.push({ at, play }) }, lead = read(s.lead), long = Math.max(...lead.map(n => n.at + n.long)) * s.beat
  for (const n of lead) add(n.at * s.beat, (d, t) => s.voice(d, hz(n.step, s.root), t, n.long * s.beat * (s.voice === harp ? 1.8 : .96), s.loud))
  for (const [i, step] of s.ground.split(' ').entries()) for (const [beat, up] of s.figure) add((i * s.bar + beat) * s.beat, (d, t) => s.pluck(d, hz(+step + up - 5, s.root), t, s.pluck === pad ? s.bar * s.beat : 1.5, s.soft * (up ? .8 : 1.1)))
  s.more(add, s); for (const [i, up] of [0, 2, 5].entries()) add(long + .1 + i * .09, (d, t) => box(d, hz(lead[lead.length - 1].step + up, s.root), t, 3, .038))
  return { beats: beats.sort((a, b) => a.at - b.at), long: long + 3 }
}
