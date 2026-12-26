// The music of Five Lights, written down as data. `scripts/interstellar-score.ts` plays it into the files next to this one; the game
// itself only loads those files, never this score.
//
// One tune for everybody. Its call has five notes, one for each lamp: 5 6 3 5 2, in the rhythm in which somebody knocks at the gate,
// long, short-short (咚、咚咚), and it stops where it should go on. Its last line, 2 3 1 2, never reaches the 1. Each people sings it in a
// key of its own, all of them made of the same seven notes, so any two pieces can fade into each other and the horns and
// radar pings of the battle, which are in D, are never out of tune.
//
//   front    the night watch. The tune in D, in three verses; where the last note belongs, somebody knocks, and nobody answers.
//   human    B minor, four beats, and a clock that ticks once a second. The keepers know what time it is.
//   swarm    E dorian, seven beats: 3 + 2 + 2 is the knock itself. One hum leaves holes, the other one fills them. Alone they sound wrong.
//   radiant  G lydian, three beats, glass and high strings. Coins are counted in fours, so the count agrees with the bar only every other time.
//   dark     F# phrygian. Three cogs with 3, 4 and 5 teeth mesh again after 60 sixteenths, which is one beat short of four bars: the last
//            page is missing. It turns up once, at the very end, and it is a D.
//   meteor   D over a deep hum. The same tune at three speeds at once: stones, a voice, and the mountain, which takes forty seconds for it.
//   finale   Everybody gets the beat he was missing from somebody else, so all of it fits into four. The tune reaches its last note.

export type Player =
  | 'lute' | 'run' | 'harp' | 'bass' | 'pad' | 'strings' | 'highstrings' | 'bows' | 'celli' | 'bell' | 'glass' | 'rim' | 'tongue' | 'shell' | 'tine' | 'bar' | 'slab' | 'boulder' | 'drum' | 'door' | 'skin' | 'tick' | 'sand'
  /** These sing whole lines. */
  | 'hum' | 'voices' | 'mountain'
export type PieceId = 'front' | 'human' | 'swarm' | 'radiant' | 'dark' | 'meteor' | 'finale' | 'scene' | 'won' | 'lost'
/** 0 is always there, 1 joins in: when a battle grows tense, or as the lamps are lit on the front page. */
export type Layer = 0 | 1
export interface Part {
  on: Player
  layer: Layer
  /** Loudness while it plays, in LUFS, against the other parts of the piece. */
  level: number
  /** From left, -1, to right, 1. */
  pan?: number
  /** How much of it goes into the room. */
  room?: number
  /** The notes, from a bar on; see `read`. */
  play: Readonly<Record<number, string>>
}
export interface Piece {
  /** The note its people come home to, and all the notes they use. */
  home: string; notes: string
  /** Notes from outside, in these bars only: a shadow, or a light. */
  strange?: Readonly<Record<string, readonly number[]>>
  bpm: number
  /** Beats of a bar, or of each bar. */
  beats: number | readonly number[]
  /** One chord a bar, low to high; `/` parts a bar into halves, `@3` says how many beats one lasts. */
  chords: readonly string[]
  parts: readonly Part[]
  /** The room: seconds until lows, middle and highs have died away, and until the first wall answers. */
  room: { low: number; mid: number; high: number; wait: number }
  /** Loudness of the whole, in LUFS: of the first layer alone for `front`, of both together elsewhere. */
  loud: number
  /** Decibels that everything above some 1800 Hz is lifted by in the end. */
  air: number
  /** Milliseconds by which a hand is early or late. Machines are not. */
  stray: number
  /** Played once, with its last sound left to die away for so many seconds. */
  once?: number
}

// ---- reading --------------------------------------------------------------------------------------
const STEPS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** 69 is the A of the tuning fork. */
export function pitch(name: string): number {
  const found = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!found) throw new Error('Not a note: ' + name)
  return (Number(found[3]) + 1) * 12 + STEPS[found[1]] + (found[2] === '#' ? 1 : found[2] === 'b' ? -1 : 0)
}
const LOUD: Readonly<Record<string, number>> = { pp: .3, p: .42, mp: .55, mf: .68, f: .82, ff: .95 }
export const beatsOf = ({ beats }: Pick<Piece, 'beats'>, bar: number) => typeof beats === 'number' ? beats : beats[(bar - 1) % beats.length]
/** Beats before a bar. */
export const start = (piece: Piece, bar: number) => { let n = 0; for (let b = 1; b < bar; b++) n += beatsOf(piece, b); return n }
export const lengthOf = (piece: Piece) => start(piece, piece.chords.length + 1) * 60 / piece.bpm
const number = (text: string) => { const [a, b] = text.split('/').map(Number); return b ? a / b : a }
/** The chords of a bar, and the beat of the bar each of them starts at. */
export function chordsOf(piece: Piece, bar: number): { at: number; s: number; notes: string[] }[] {
  const parts = piece.chords[bar - 1].split(' / '), all = beatsOf(piece, bar)
  let at = 0
  return parts.map(part => { const [notes, s] = part.split(' @'), long = s ? number(s) : all / parts.length, chord = { at, s: long, notes: notes.split(' ') }; at += long; return chord })
}
/** A note as it is played: beats from the start of the piece, how long, how high (`pitch`), how loud from 0 to 1, and its bar. */
export interface Written { at: number; s: number; note: number; v: number; bar: number }
/** Reads the notes of a part. What the signs mean:
 * `A4:1.5` a note and its beats (without them: as many as the last `/n` said, or one), `-` a rest, `~` the last note goes on, `|` the end of a bar,
 * `1` to `9` the notes of the chord that sounds just then, counted from below and going on an octave higher, `3+` and `1-` an octave up or down,
 * `124` three of them at once, `*` the whole chord, `!` louder, `?` softer, `pp` to `ff` how loud from here on, `<` on the way to the next of these. */
export function read(piece: Piece, part: Part): Written[] {
  const all: Written[] = []
  for (const [from, text] of Object.entries(part.play)) {
    let bar = Number(from), at = 0, unit = 1, v = LOUD.mf, ramp: { at: number; v: number; first: number } | null = null, last: Written[] = []
    const base = () => start(piece, bar), close = () => {
      const beats = beatsOf(piece, bar)
      if (Math.abs(at - beats) > .001) throw new Error(`${part.on} bar ${bar}: ${at} beats instead of ${beats}`)
      if (bar > piece.chords.length) throw new Error(`${part.on} plays beyond the last bar`)
      bar++; at = 0
    }
    for (const token of text.trim().split(/\s+/)) {
      if (token === '|') { close(); continue }
      if (token === '<') { ramp = { at: base() + at, v, first: all.length }; continue }
      if (token.startsWith('/')) { unit = number(token.slice(1)); continue }
      if (token in LOUD) {
        const next = LOUD[token], now = base() + at
        if (ramp) for (const o of all.slice(ramp.first)) o.v *= (ramp.v + (next - ramp.v) * (o.at - ramp.at) / (now - ramp.at || 1)) / ramp.v
        ramp = null; v = next; continue
      }
      const found = /^(\*|-|~|[1-9]+[+-]*|[A-G][#b]?\d)([!?]?)(?::([\d./]+))?$/.exec(token)
      if (!found) throw new Error(`${part.on} bar ${bar}: cannot read ${token}`)
      const [, what, stress, beats] = found, s = beats ? number(beats) : unit, here = base() + at
      if (what === '~') { for (const o of last) o.s += s }
      else if (what !== '-') {
        const chords = chordsOf(piece, bar), { notes } = chords.findLast(c => c.at <= at + .001)!
        const signs = [...what], up = 12 * (signs.filter(c => c === '+').length - signs.filter(c => c === '-').length)
        const tones = what === '*' ? notes.map(pitch) : /^\d/.test(what) ? signs.filter(c => c >= '1' && c <= '9').map(c => Number(c) - 1).map(k => pitch(notes[k % notes.length]) + 12 * Math.floor(k / notes.length) + up) : [pitch(what)]
        last = tones.map(note => ({ at: here, s, note, v: Math.min(1, v * (stress === '!' ? 1.28 : stress === '?' ? .68 : 1)), bar }))
        all.push(...last)
      }
      at += s
    }
    close()
  }
  return all.sort((a, b) => a.at - b.at || a.note - b.note)
}

// ---- writing --------------------------------------------------------------------------------------
/** The same bar again and again. */
const bars = (n: number, ...text: string[]) => Array.from({ length: n }, (_, i) => text[i % text.length]).join(' | ')
/** So many steps out of a figure that starts over whenever it is through. */
const round = (n: number, figure: string) => { const steps = figure.split(' '); return Array.from({ length: n }, (_, i) => steps[i % steps.length]).join(' ') }
/** Bar lines after every so many signs, wherever the figure is by then. */
const chunk = (text: string, n: number) => text.split(' ').map((sign, i) => i && i % n === 0 ? '| ' + sign : sign).join(' ')

/** The whole tune at home, in D: call, call with a higher answer, the same a step up, and a last line that does not come home. */
const TUNE = ['A4:1 B4:.5 F#4:.5 A4:2 | E4:3 -:1', 'A4:1 B4:.5 F#4:.5 A4:1 D5:1 | B4:2 A4:1 -:1', 'B4:1 D5:.5 A4:.5 B4:2 | F#4:3 -:1', 'E4:1 F#4:.5 D4:.5 E4:2'] as const

const front: Piece = {
  home: 'D', notes: 'D E F# G A B C#', strange: { Bb: [2], 'G#': [12, 18] }, bpm: 72, beats: 4, stray: 9, loud: -18.5, air: 4, room: { low: 3, mid: 2.7, high: 1.1, wait: .028 },
  chords: [
    // The lamp goes out for a bar and is lit again.
    'D3 A3 E4 F#4', 'D3 G3 Bb3 E4', 'B2 F#3 A3 D4', 'G2 D3 A3 B3', 'E3 B3 D4 G4', 'F#3 A3 C#4 E4', 'A2 G3 B3 D4', 'A2 E3 G3 C#4',
    // Somebody hums while he makes his round.
    'G2 D3 B3 F#4', 'G2 E3 A3 C#4', 'B2 F#3 A3 D4', 'G#2 E3 B3 E4', 'G2 D3 B3 F#4', 'E3 G3 B3 F#4', 'A2 F#3 A3 D4', 'A2 E3 G3 D4',
    // Once more, and this time the second bar is bright.
    'D3 A3 E4 F#4', 'D3 G#3 B3 E4', 'B2 F#3 A3 D4', 'G2 D3 A3 B3', 'E3 B3 D4 G4', 'F#3 A3 C#4 E4', 'A2 G3 B3 D4', 'D3 A3 D4 F#4',
  ],
  parts: [
    { on: 'pad', layer: 0, level: -28, room: .35, play: { 1: 'p ' + bars(8, '*:4'), 9: 'mp < ' + bars(4, '*:4') + ' | mf ' + bars(4, '*:4') + ' ', 17: 'mp ' + bars(7, '*:4') } },
    { on: 'bell', layer: 0, level: -22, pan: .08, room: .4, play: { 1: `mf ${TUNE[0]} | mp ${TUNE[1]} | mf ${TUNE[2]} | mp ${TUNE[3]} | C#4:3 -:1`,
      17: 'mf A4:1 B4:.5 F#4:.5 A4:2 | E5:3 -:1 | A4:1 B4:.5 F#4:.5 A4:1 D5:1 | F#5:1 E5:.5 D5:.5 B4:1 -:1 | B4:1 D5:.5 A4:.5 B4:2 | mp F#4:3 -:1 | E4:1 F#4:.5 D4:.5 E4:2' } },
    // It moves while the tune holds still, and holds still while the tune moves.
    { on: 'harp', layer: 0, level: -27, pan: -.22, room: .3, play: {
      1: '/.5 p ' + bars(6, '1 - - - 2 3 4 3+', '1 2 3 4 3+ 4 3 2') + ' | 1 - - - 2 3 4 3+ | 1 2 3 4 3 2 - -', 9: '/.5 mp ' + bars(7, '1 2 3 4 3 2 3 4', '1 3 2 4 3 4 2 3') + ' | 1 2 3 4 5 4 - -',
      17: '/.5 mp ' + bars(6, '1 2 3 4 5 4 3 2', '1 2 3 4 3+ 4 5 3') + ' | 1 - - - 2 3 4 3+' } },
    { on: 'hum', layer: 0, level: -23, pan: -.05, room: .35, play: { 9: 'mp D4:1.5 E4:.5 F#4:2 | E4:1 C#4:1 A3:2 | D4:1.5 E4:.5 < F#4:1 A4:1 | mf E4:3 -:1 | D4:1 F#4:.5 C#4:.5 D4:2 | B3:3 -:1 | mp A3:1 B3:.5 F#3:.5 A3:2 | E4:3 -:1' } },
    { on: 'strings', layer: 0, level: -28, pan: .2, room: .4, play: { 9: 'p B4:4 | A4:2 C#5:2 | < D5:4 | mf E5:2 B4:2 | F#5:4 | E5:4 | mp D5:4 | B4:2 G4:2 | p F#4:4 | G#4:4 | F#4:4 | G4:2 A4:2 | B4:4 | A4:4 | G4:4' } },
    { on: 'celli', layer: 0, level: -28, pan: -.1, room: .25, play: { 3: 'p B2:4 | G2:4 | E2:4 | F#2:4 | A2:4 | A2:4 | mp G2:4 | G2:4 | B2:4 | G#2:4 | G2:4 | E2:4 | A2:4 | A2:4 | D2:4 | D2:4 | B2:4 | G2:4 | E2:4 | F#2:4 | A2:4' } },
    { on: 'door', layer: 0, level: -29, pan: -.3, room: .55, play: { 24: 'mf A2:1 A2:.5 A2?:.5 -:2' } },
    // Five answers to the call, each in the voice of a people, and in the end the note that was missing.
    { on: 'lute', layer: 1, level: -27, pan: -.45, room: .3, play: { 2: 'p -:1 G4:1 G4:.5 G4:.5 -:1', 18: 'mp -:1 B4:1 B4:.5 B4:.5 -:1', 20: '-:1 D5:1 D5:.5 D5:.5 -:1', 22: '-:1 A4:1 A4:.5 A4:.5 -:1', 24: 'p -:2 mf D4:2' } },
    { on: 'tongue', layer: 1, level: -28, pan: .4, room: .3, play: { 4: 'mp -:1 D4:1 D4:.5 D4:.5 -:1', 18: '-:1.5 E4:1 E4:.5 E4:.5 -:.5', 20: '-:1.5 G4:1 G4:.5 G4:.5 -:.5', 22: '-:1.5 C#4:1 C#4:.5 C#4:.5 -:.5', 24: '-:2 D4:2' } },
    { on: 'glass', layer: 1, level: -29, pan: .25, room: .45, play: { 6: 'p -:1 C#5:1 C#5:.5 C#5:.5 -:1', 17: '/.5 pp ' + bars(6, '- 3+ 4+ - 3+ 2+ 4+ -', '- 4+ 3+ - 2+ 4+ 3+ -') + ' | - 3+ 4+ - 3+ 2+ - -', 24: 'mp -:2 D5:2' } },
    { on: 'tine', layer: 1, level: -30, pan: -.3, room: .3, play: { 8: 'mp -:1 G4:1 G4:.5 G4:.5 -:1', 18: '-:2 G#4:1 G#4:.5 G#4:.5', 20: '-:2 B4:1 B4:.5 B4:.5', 22: '-:2 E4:1 E4:.5 E4:.5', 24: '-:2 A4:2' } },
    { on: 'mountain', layer: 1, level: -27, room: .3, play: { 10: 'mp -:1 A2:3', 12: '-:1 E2:3', 14: '-:1 G2:3', 16: '-:1 A2:3 | D2:4 | ~:4 | B2:4 | G2:4 | E2:4 | F#2:4 | A2:4 | -:2 D2:2' } },
    { on: 'highstrings', layer: 1, level: -28, pan: .1, room: .45, play: { 9: 'p D5:4 | E5:4 | F#5:4 | G#5:4 | A5:4 | F#5:4 | ~:4 | E5:4 | < F#5:4 | mp G#5:4 | A5:4 | F#5:4 | G5:4 | < E5:4 | p D5:4 | -:2 mp F#5:2' } },
    { on: 'bell', layer: 1, level: -24, pan: .08, room: .5, play: { 24: 'mf -:2 D5:2' } },
    { on: 'pad', layer: 1, level: -27, room: .4, play: { 24: 'mp -:2 *:2' } },
  ],
}


const human: Piece = {
  home: 'B', notes: 'B C# D E F# G A', bpm: 120, beats: 4, stray: 6, loud: -20, air: 3, room: { low: 1.7, mid: 1.5, high: .8, wait: .016 },
  chords: [
    'B2 F#3 C#4 D4', 'B2 F#3 C#4 D4', 'B2 G3 C#4 E4', 'B2 G3 C#4 E4', 'G2 D3 B3 D4', 'G2 D3 B3 D4', 'F#2 D3 A3 D4', 'F#2 D3 A3 E4',
    'E2 B2 G3 D4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'B2 F#3 A3 D4', 'F#2 C#3 A3 E4', 'F#2 C#3 A3 E4', 'G2 D3 A3 B3', 'F#2 C#3 B3 E4',
    'G2 D3 B3 D4', 'A2 E3 C#4 E4', 'B2 F#3 D4 F#4', 'A2 F#3 C#4 F#4', 'G2 D3 B3 E4', 'A2 E3 C#4 E4', 'D3 A3 D4 F#4', 'F#2 C#3 B3 E4',
    'B2 F#3 C#4 D4', 'B2 F#3 C#4 D4', 'B2 G3 C#4 E4', 'B2 G3 C#4 E4', 'G2 D3 B3 D4', 'F#2 C#3 A3 E4', 'A2 E3 C#4 F#4', 'F#2 C#3 B3 E4',
  ],
  parts: [
    // One tick a second, whatever happens.
    { on: 'tick', layer: 0, level: -41, pan: .3, room: .25, play: { 1: bars(32, 'mf A5:2 E5:2') } },
    { on: 'run', layer: 0, level: -26, pan: -.3, room: .22, play: {
      1: '/.5 mp ' + bars(15, '1! 2 3 4! 3 2 4! 3', '1! 2 4 3! 2 3 4! 2') + ' | 1! 2 3 4! 3 2 3 4', 17: '/.5 mf ' + bars(8, '1! 3 4 3! 2 3 4! 3', '1! 3 4 5! 4 3 4! 2'), 25: '/.5 mp ' + bars(7, '1! 2 3 4! 3 2 4! 3', '1! 2 4 3! 2 3 4! 2') } },
    { on: 'lute', layer: 0, level: -21.5, pan: .12, room: .26, play: {
      1: 'mf F#4:2 G4:1 D4:1 | F#4:3 F#4?:.5 F#4?:.5 | C#4:4 | -:2 C#4?:1 C#4?:.5 C#4?:.5', 5: 'F#4:2 G4:1 D4:1 | F#4:2 B4:2 | G4:2 F#4:2 | -:2 A4?:1 A4?:.5 A4?:.5', 9: 'f G4:2 B4:1 F#4:1 | G4:3 G4?:.5 G4?:.5 | D4:4 | -:2 D4?:1 D4?:.5 D4?:.5',
      13: 'mp C#4:2 D4:1 B3:1 | C#4:3 C#4?:.5 C#4?:.5 | A3:4 | -:4', 17: 'mp G4:3 F#4:1 | A4:2 E4:2 | F#4:3 A4:1 | F#4:4 | G4:3 E4:1 | A4:2 C#5:2 | A4:3 F#4:1 | E4:2 F#4:2',
      25: 'mf F#4:2 G4:1 D4:1 | F#4:2 B4:2 | G4:2 B4:1 F#4:1 | G4:3 G4?:.5 G4?:.5 | F#4:2 G4:1 D4:1 | E4:4 | mp C#4:2 D4:1 B3:1 | C#4:4' } },
    { on: 'bass', layer: 0, level: -27, room: .1, play: { 1: 'mf ' + bars(24, '1:3 1?:1', '1:2 1?:2'), 25: bars(7, '1:3 1?:1', '1:2 1?:2') } },
    { on: 'pad', layer: 0, level: -31, room: .35, play: { 1: 'p 124:4 | 124:4 | ' + bars(14, '*:4') + ' | mp ' + bars(8, '*:4') + ' | p 124:4 | 124:4 | ' + bars(5, '*:4') } },
    // The second verse looks up from the clock.
    { on: 'strings', layer: 0, level: -26, pan: .15, room: .4, play: { 17: 'mp D5:3 C#5:1 | E5:2 C#5:2 | < D5:3 F#5:1 | mf C#5:4 | B4:3 A4:1 | C#5:2 E5:2 | F#5:3 E5:1 | mp C#5:2 B4:2' } },
    { on: 'door', layer: 0, level: -29, pan: -.4, room: .45, play: { 32: 'mf F#2:2 F#2:1 F#2?:1' } },
    // When it grows serious the drum takes up the knock, the bows push, and the tune is taken over by many.
    { on: 'drum', layer: 1, level: -25, room: .2, play: { 1: 'f ' + bars(28, 'B1!:2 B1:1 B1?:1', 'B1!:2 B1:1 B1?:1', 'B1!:2 B1:1 B1?:1', 'B1!:1.5 B1?:.5 B1:1 B1:.5 B1:.5') + ' | ' + bars(3, 'B1!:2 B1:1 B1?:1') + ' | B1!:2 mp B1:.5 B1:.5 < B1:.25 B1:.25 B1:.25 f B1:.25' } },
    { on: 'skin', layer: 1, level: -31, pan: .25, room: .2, play: { 1: '/.5 mf ' + bars(15, '- F#3? F#3 - F#3! - F#3? F#3', '- F#3? F#3 - F#3! - F#3 F#3?') + ' | - F#3 F#3 - F#3! F#3 F#3 F#3', 17: '/.5 ' + bars(8, '- F#3? F#3 F#3? F#3! - F#3? F#3', '- F#3? F#3 - F#3! F#3? F#3 F#3?'), 25: '/.5 ' + bars(7, '- F#3? F#3 - F#3! - F#3? F#3') + ' | /.25 pp - - - - F#3 F#3 F#3 F#3 < F#3 F#3 F#3 F#3 F#3 F#3 F#3 f F#3' } },
    { on: 'bows', layer: 1, level: -27, pan: .3, room: .25, play: {
      1: '/.5 mp ' + bars(2, '4! 4? 2? 4! 4? 2? 4! 2?') + ' | ' + bars(6, '3! 3? 4? 3! 3? 4? 3! 4?', '4! 4? 3? 4! 4? 3? 4! 3?'), 9: '/.5 mf ' + bars(8, '3! 3? 4? 3! 3? 4? 3! 4?', '4! 4? 3? 4! 4? 3? 4! 3?'),
      17: '/.25 mf ' + bars(8, '3! 3? 3? 3? 3 3? 4! 4? 4? 4? 4 4? 3! 3? 4 4?'), 25: '/.5 mf ' + bars(2, '4! 4? 2? 4! 4? 2? 4! 2?') + ' | ' + bars(5, '3! 3? 4? 3! 3? 4? 3! 4?', '4! 4? 3? 4! 4? 3? 4! 3?') } },
    { on: 'celli', layer: 1, level: -26, pan: -.15, room: .25, play: { 1: 'mp ' + bars(8, '1:4') + ' | mf ' + bars(16, '1:4') + ' | F#3:2 -:2 | F#3:2 G3:1 D3:1 | E3:4 | G3:2 B3:1 F#3:1 | G3:4 | A3:2 B3:1 F#3:1 | A3:4 | F#3:2 -:2' } },
    { on: 'strings', layer: 1, level: -25, pan: -.2, room: .35, play: {
      1: 'p -:4 | F#5:4 | E5:4 | G5:2 E5:2 | mp D5:4 | B4:2 D5:2 | A4:4 | A4:2 E5:2', 9: 'mf G5:2 B5:1 F#5:1 | G5:4 | D5:4 | F#5:2 D5:2 | C#5:2 D5:1 B4:1 | C#5:4 | mp A4:4 | < B4:4',
      17: 'f D5:3 C#5:1 | E5:2 C#5:2 | D5:3 F#5:1 | C#5:4 | B4:3 A4:1 | C#5:2 E5:2 | F#5:3 A5:1 | E5:2 C#5:2', 25: 'mf F#5:2 G5:1 D5:1 | F#5:2 B5:2 | G5:2 B5:1 F#5:1 | G5:4 | F#5:2 G5:1 D5:1 | E5:4 | mp C#5:2 D5:1 B4:1 | C#5:2 -:2' } },
    { on: 'voices', layer: 1, level: -28, pan: 0, room: .4, play: { 17: 'mf B4:4 | A4:4 | B4:4 | A4:4 | G4:4 | A4:4 | A4:4 | B4:2 F#4:2 | F#4:4 | D4:4 | E4:4 | C#4:4 | D4:4 | C#4:4 | E4:4' } },
  ],
}

/** Two children hum one tune: the first leaves out every note the second one sings. */
const HOLES = ['B3:3 -:2 G3:2 | -:3 F#3:4', 'B3:3 -:2 G3:2 | -:3 D4:4', 'D4:3 -:2 B3:2 | -:3 A3:4', 'F#3:3 -:2 E3:2 | -:3 D3:4'] as const
const FILLS = ['-:3 C#4:2 -:2 | B3:3 -:4', '-:3 C#4:2 -:2 | E4:3 -:4', '-:3 E4:2 -:2 | D4:3 -:4', '-:3 G3:2 -:2 | F#3:3 -:4'] as const
const swarm: Piece = {
  home: 'E', notes: 'E F# G A B C# D', bpm: 210, beats: 7, stray: 7, loud: -20, air: 3, room: { low: 1.3, mid: 1.2, high: .6, wait: .012 },
  chords: [
    'E2 B2 G3 D4', 'E2 B2 G3 D4', 'E2 C#3 A3 E4', 'E2 C#3 A3 E4', 'E2 B2 G3 D4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'B2 F#3 A3 D4',
    'G2 D3 B3 D4', 'G2 D3 B3 D4', 'A2 E3 A3 C#4', 'A2 E3 A3 C#4', 'B2 F#3 A3 D4', 'B2 F#3 A3 D4', 'C#3 E3 A3 E4', 'C#3 E3 A3 E4',
    'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'E2 C#3 A3 E4', 'E2 B2 G3 D4', 'G2 D3 B3 D4', 'F#2 D3 A3 D4', 'E2 B2 G3 D4', 'D3 A3 D4 F#4',
    'G2 D3 B3 D4', 'B2 F#3 A3 D4', 'A2 E3 A3 C#4', 'A2 D3 A3 D4', 'E2 B2 E3 B3', 'E2 B2 E3 B3', 'E2 B2 E3 B3', 'E2 B2 E3 B3',
  ],
  parts: [
    { on: 'tongue', layer: 0, level: -26, pan: -.15, room: .2, play: { 1: 'mf ' + bars(32, '1+!:3 3:2 3?:2', '1+!:3 3:2 4?:2', '1+!:3 3:2 3?:2', '1+!:3 3:1 3?:1 4:2') } },
    { on: 'shell', layer: 0, level: -31, pan: .35, room: .22, play: { 1: 'mp ' + bars(32, '- - B4? - E5 - B4?', '- - B4? - E5 - E5', '- - B4? - E5 - B4?', '- B4? B4 - E5 E5? B4') } },
    { on: 'hum', layer: 0, level: -22.5, pan: -.5, room: .3, play: { 1: `mf ${HOLES.join(' | ')}`, 17: `mf ${HOLES.join(' | ')} | ${HOLES[0]} | B3:3 -:2 G3:2 | -:3 F#4:4` } },
    { on: 'hum', layer: 0, level: -22.5, pan: .5, room: .3, play: { 9: `mf ${FILLS.join(' | ')}`, 17: `mf ${FILLS.join(' | ')} | ${FILLS[0]} | -:3 C#4:2 -:2 | E4:3 -:4` } },
    { on: 'bass', layer: 0, level: -26, room: .1, play: { 1: 'mf ' + bars(32, '1:5 1?:2', '1:3 1?:4') } },
    { on: 'pad', layer: 0, level: -31, room: .35, play: { 1: 'p 123:7 | 124:7 | *:7 | 134:7 | 123:7 | 124:7 | ' + bars(2, '*:7') + ' | 123:7 | 123:7 | ' + bars(6, '*:7') + ' | mp 123:7 | *:7 | *:7 | 124:7 | 123:7 | *:7 | 124:7 | *:7 | 123:7 | *:7 | *:7 | *:7 | p ' + bars(4, '*:7') } },
    // The other beat: twos that run on over the bar and meet it again only after two of them.
    { on: 'drum', layer: 1, level: -25, room: .15, play: { 1: 'f ' + bars(28, 'E2!:2 E2?:2 E2:2 E2?:1', '-:1 E2:2 E2?:2 E2:2') + ' | ' + bars(2, 'E2!:3 E2:2 E2:2') + ' | mp E2:3 E2:2 E2:2 | < E2:1 E2:1 E2:1 E2:1 E2:1 E2:1 f E2:1' } },
    { on: 'skin', layer: 1, level: -28, pan: -.3, room: .2, play: { 1: 'mf ' + bars(31, 'B3!:2 B3?:1 B3:2 B3:2', 'B3!:2 B3?:1 B3:1 B3?:1 B3:2') + ' | /.5 p < B3 B3 B3 B3 B3 B3 B3 B3 B3 B3 B3 B3 B3 f B3' } },
    { on: 'sand', layer: 1, level: -36, pan: .5, room: .15, play: { 1: 'mf ' + bars(32, '- B7 B7? - B7 - B7', '- B7? B7 - B7 B7? B7') } },
    { on: 'celli', layer: 1, level: -26, pan: .1, room: .2, play: { 1: 'mf ' + bars(16, '1:2.5 -:.5 1:1.5 -:.5 1:1.5 -:.5') + ' | f ' + bars(12, '1:2.5 -:.5 1:1.5 -:.5 1:1.5 -:.5') + ' | mp E2:7 | ~:7 | ~:7 | ~:7' } },
    { on: 'voices', layer: 1, level: -26, pan: 0, room: .35, play: { 9: 'mp D4:7 | B3:7 | C#4:7 | E4:7 | D4:7 | F#4:7 | E4:7 | C#4:7', 17: 'mf G4:7 | F#4:7 | E4:7 | G4:7 | G4:7 | F#4:7 | E4:7 | F#4:7 | < G4:7 | A4:7 | A4:7 | f D5:7 | p B3:7 | ~:7 | ~:7 | ~:7' } },
    { on: 'bows', layer: 1, level: -28, pan: .3, room: .2, play: { 17: '/.5 mf ' + bars(12, '3! 3? 4? 3? 3 4? 3! 3? 4 3? 4! 4? 3 3?', '4! 4? 3? 4? 4 3? 4! 4? 3 4? 3! 3? 4 4?') } },
    { on: 'highstrings', layer: 1, level: -28, pan: -.1, room: .4, play: { 17: 'mp B4:7 | D5:7 | C#5:7 | B4:7 | D5:7 | A4:7 | B4:7 | A4:7 | < B4:7 | D5:7 | E5:7 | mf F#5:7' } },
  ],
}

const radiant: Piece = {
  home: 'G', notes: 'G A B C# D E F#', bpm: 96, beats: 3, stray: 5, loud: -20, air: 1, room: { low: 2.4, mid: 2.6, high: 1.5, wait: .024 },
  chords: [
    'G2 D3 B3 D4', 'G2 E3 A3 C#4', 'E2 B2 G3 D4', 'G2 E3 A3 C#4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'A2 E3 A3 C#4', 'F#2 D3 A3 D4',
    'E2 B2 G3 D4', 'F#2 C#3 A3 E4', 'G2 D3 B3 D4', 'A2 E3 C#4 E4', 'B2 F#3 A3 D4', 'C#3 E3 A3 E4', 'D3 A3 D4 F#4', 'A2 E3 G3 D4',
    'G2 D3 B3 D4', 'G2 E3 A3 C#4', 'E2 B2 G3 D4', 'G2 E3 A3 C#4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'A2 E3 A3 C#4', 'F#2 D3 A3 D4',
    'E2 B2 G3 D4', 'D3 G3 B3 D4', 'C#3 E3 A3 E4', 'D3 A3 D4 F#4', 'G2 D3 A3 C#4', 'G2 D3 B3 D4', 'A2 E3 A3 C#4', 'A2 D3 F#3 D4',
  ],
  parts: [
    { on: 'glass', layer: 0, level: -28, pan: -.35, room: .4, play: { 1: '/.5 mp ' + chunk(round(48, '3+ 2+ 4+ 3+'), 6), 9: '/.5 mf ' + chunk(round(48, '2+ 4+ 3+ 4+'), 6), 17: '/.5 mp ' + chunk(round(48, '3+ 2+ 4+ 3+'), 6), 25: '/.5 p ' + chunk(round(42, '2+ - 4+ -'), 6) } },
    { on: 'glass', layer: 0, level: -23, pan: .15, room: .45, play: {
      1: 'mf D5:1 E5:.5 B4:.5 D5:1 | A4:3 | D5:1 E5:.5 B4:.5 D5:1 | G5:2 E5:1 | E5:1 G5:.5 D5:.5 E5:1 | B4:3 | A4:1 B4:.5 G4:.5 A4:1 | F#4:3', 17: 'mf D5:1 E5:.5 B4:.5 D5:1 | A5:3 | D5:1 E5:.5 B4:.5 D5:1 | G5:2 E5:1 | E5:1 G5:.5 D5:.5 E5:1 | B4:3 | A4:1 B4:.5 G4:.5 A4:1 | F#4:3',
      25: 'mp D5:2 E5:1 | B4:1 D5:2 | A4:3 | -:3 | A4:2 B4:1 | G4:1 A4:2 | F#4:3 | -:3' } },
    { on: 'rim', layer: 0, level: -27, pan: 0, room: .5, play: { 2: 'p A4:3 | -:3 | G5:2 E5:1 | -:3 | B4:3 | -:3 | F#4:3', 18: 'A5:3 | -:3 | G5:2 E5:1 | -:3 | B4:3 | -:3 | F#4:3', 25: 'mp D5:2 E5:1 | B4:1 D5:2 | A4:3 | ~:3 | A4:2 B4:1 | G4:1 A4:2 | F#4:3 | ~:3' } },
    { on: 'highstrings', layer: 0, level: -24.5, pan: .1, room: .4, play: { 9: 'mp B4:3 | C#5:3 | D5:2 E5:1 | < C#5:3 | mf F#5:3 | E5:3 | D5:2 A4:1 | mp B4:3' } },
    { on: 'pad', layer: 0, level: -30, room: .4, play: { 1: 'p ' + bars(8, '*:3') + ' | mp ' + bars(8, '*:3') + ' | p ' + bars(16, '*:3') } },
    { on: 'harp', layer: 0, level: -28, pan: -.1, room: .3, play: { 1: 'mp ' + bars(24, '1:3', '1:2 2?:1') + ' | p ' + bars(8, '1:3') } },
    // They count on, twice as fast, and somebody has to carry the sacks.
    { on: 'glass', layer: 1, level: -31, pan: .45, room: .35, play: { 1: '/.25 p ' + chunk(round(96, '4+ 3+ 5+ 3+ 2+'), 12), 9: '/.25 mp ' + chunk(round(96, '3+ 4+ 5+ 4+'), 12), 17: '/.25 mp ' + chunk(round(96, '4+ 3+ 5+ 3+ 2+'), 12) } },
    { on: 'drum', layer: 1, level: -26, room: .2, play: { 1: 'mf ' + bars(24, 'D2!:1 D2?:.5 D2?:1.5', 'D2!:1 D2:.5 D2:1.5') + ' | mp ' + bars(7, 'D2!:3') + ' | < D2:1 D2:1 mf D2:.5 D2:.5' } },
    { on: 'run', layer: 1, level: -27, pan: .25, room: .25, play: { 1: '/.5 mf ' + bars(24, '- 3 4? - 4 3?', '- 4 3? - 3+ 4?') + ' | mp ' + bars(8, '- 3 - - 4 -') } },
    { on: 'bows', layer: 1, level: -29, pan: -.3, room: .25, play: { 9: '/.5 mf ' + bars(16, '3! 3? 4? 3 4? 3?', '4! 4? 3? 4 3? 4?') } },
    { on: 'strings', layer: 1, level: -25, pan: -.15, room: .4, play: {
      1: 'p B4:3 | C#5:3 | < B4:3 | mp A4:3 | G4:3 | F#4:3 | E4:3 | A4:3', 9: 'mf G4:3 | A4:3 | B4:3 | A4:3 | D5:3 | C#5:3 | A4:3 | G4:3', 17: 'mf D5:1 E5:.5 B4:.5 D5:1 | < A5:3 | D5:1 E5:.5 B4:.5 D5:1 | f G5:2 E5:1 | E5:1 G5:.5 D5:.5 E5:1 | mf B4:3 | A4:1 B4:.5 G4:.5 A4:1 | F#4:3', 25: 'mp G4:3 | ~:3 | A4:3 | F#4:3 | C#5:3 | B4:3 | A4:3 | ~:3' } },
    { on: 'celli', layer: 1, level: -27, pan: .1, room: .3, play: { 1: 'mp ' + bars(8, '1:3') + ' | mf ' + bars(16, '1:3') + ' | p ' + bars(8, '1:3') } },
    { on: 'voices', layer: 1, level: -28, room: .45, play: { 17: 'mp G4:3 | E4:3 | G4:3 | C#4:3 | G4:3 | D4:3 | E4:3 | D4:3 | p B3:3 | ~:3 | C#4:3 | D4:3 | C#4:3 | D4:3 | C#4:3 | D4:3' } },
  ],
}

/** A cog that turns on over the bar lines: a hit every `step` beats, fifteen beats long, and then it waits for one that is not there. */
function cog(step: number, figure: string, bar: number, rest: string) {
  const signs = figure.split(' '), all: string[] = []
  let left = bar
  for (let k = 0; k < Math.round(15 / step); k++) {
    let s = step, sign = signs[k % signs.length]
    while (s > left + .001) { if (left > .001) { all.push(`${sign}:${left}`); s -= left; sign = sign === '-' ? '-' : '~' } all.push('|'); left = bar }
    all.push(`${sign}:${s}`); left -= s
  }
  return all.join(' ') + rest
}
/** The tune as the machines say it: what others hold, they repeat, a little softer every time. */
const pulses = (note: string, n: number) => Array.from({ length: n }, (_, i) => note + (i ? '?' : '') + ':.5').join(' ')
const SAID = [
  `C#5:1 D5:.5 A4:.5 ${pulses('C#5', 4)} ${pulses('G4', 4)} -:1 C#5:1 D5:.5 A4:.5 C#5:1 F#5:1 ${pulses('D5', 4)} C#5:1 -:1`,
  `D5:1 F#5:.5 C#5:.5 ${pulses('D5', 4)} ${pulses('A4', 4)} -:1 G4:1 A4:.5 F#4:.5 ${pulses('G4', 4)} ${pulses('E4', 6)} -:1`,
] as const
const dark: Piece = {
  home: 'F#', notes: 'F# G A B C# D E', bpm: 120, beats: [15, 15, 15, 15, 15, 15, 15, 16], stray: 0, loud: -20, air: 2, room: { low: 1, mid: .9, high: .6, wait: .009 },
  chords: [
    'F#2 C#3 A3 C#4 @7 / F#2 D3 G3 B3 @8', 'F#2 C#3 A3 C#4 @4 / F#2 D3 G3 B3 @3 / F#2 C#3 A3 C#4 @4 / B2 F#3 B3 D4 @4', 'B2 F#3 B3 D4 @4 / F#2 C#3 A3 C#4 @3 / E2 B2 G3 D4 @4 / A2 E3 A3 C#4 @4', 'D3 A3 D4 F#4 @7 / G2 D3 G3 B3 @8',
    'F#2 C#3 A3 E4 @4 / E2 B2 G3 D4 @3 / D3 A3 D4 F#4 @4 / B2 F#3 B3 D4 @4', 'G2 D3 B3 D4 @4 / A2 E3 A3 C#4 @3 / G2 D3 G3 B3 @4 / F#2 C#3 A3 C#4 @4', 'F#2 C#3 A3 C#4 @7 / F#2 D3 G3 B3 @8',
    // The sixteenth beat, which none of the cogs knows about.
    'E2 B2 G3 D4 @7 / A2 E3 A3 C#4 @8 / D3 A3 D4 F#4 @1',
  ],
  parts: [
    { on: 'tine', layer: 0, level: -29, pan: -.4, room: .2, play: { 1: 'mp ' + [...Array.from({ length: 6 }, (_, i) => cog(1, i % 3 === 2 ? '3+ 4 3 4' : '4 3 3+ 3 4', 15, '')), cog(1, 'C#5 D5 A4 C#5 G4', 15, ''), cog(1, '4 3 3+ 3 4', 15, ' -:1')].join(' | ') } },
    { on: 'bar', layer: 0, level: -30, pan: .4, room: .2, play: { 1: 'mf ' + [...Array.from({ length: 7 }, (_, i) => cog(1.25, i % 2 ? '1+ 3 2+ 3' : '1+ 2+ 3', 15, '')), cog(1.25, '1+ 2+ 3', 15, ' -:1')].join(' | ') } },
    { on: 'tine', layer: 0, level: -23, pan: 0, room: .25, play: { 2: `mf ${SAID[0]} | ${SAID[1]}`, 5: `mf ${SAID[0]} | ${SAID[1]}` } },
    { on: 'bass', layer: 0, level: -27, room: .08, play: { 1: 'mf ' + bars(8, '1!:2 1?:1 1?:1 1!:2 1?:1 1!:2 1?:1 1?:1 1!:2 1?:1 1?:1') + ' 1!:1' } },
    { on: 'pad', layer: 0, level: -31, room: .3, play: { 1: 'p *:7 *:8 | *:4 *:3 *:4 *:4 | *:4 *:3 *:4 *:4 | mp *:7 *:8 | p *:4 *:3 *:4 *:4 | *:4 *:3 *:4 *:4 | *:7 *:8 | *:7 *:8 -:1' } },
    { on: 'strings', layer: 0, level: -24, room: .5, play: { 8: 'mf -:15 *:1' } },
    { on: 'bell', layer: 0, level: -25, room: .5, play: { 8: 'mf -:15 D5:1' } },
    // The third cog, and the press underneath.
    { on: 'bar', layer: 1, level: -28, pan: .15, room: .2, play: { 1: 'mf ' + [...Array.from({ length: 6 }, (_, i) => cog(.75, i % 2 ? '3+! 4+ 3+ 2+' : '4+! 3+ 4+ 3+ 2+', 15, '')), cog(.75, 'C#6! D6 A5 C#6 G5', 15, ''), cog(.75, '4+! 3+ 4+ 3+ 2+', 15, ' -:1')].join(' | ') } },
    { on: 'skin', layer: 1, level: -25, room: .14, play: { 1: 'f ' + bars(8, 'F#2!:2 F#2:1 F#2?:1 F#2!:2 F#2:1 F#2!:2 F#2:1 F#2?:1 F#2!:2 F#2:.5 F#2:.5 F#2:1') + ' -:1' } },
    { on: 'skin', layer: 1, level: -30, pan: -.2, room: .12, play: { 1: 'mf ' + bars(8, round(30, '- C#4?:.5 - C#4:.5').replaceAll('-', '-:.5'), round(30, '- C#4?:.5 C#4?:.5 C#4:.5').replaceAll('-', '-:.5')) + ' -:1' } },
    { on: 'bows', layer: 1, level: -28, pan: .3, room: .15, play: { 1: 'mp ' + bars(3, round(30, '3! 3? 4? 3! 3? 4? 3? 4?').replaceAll(/(\S+)/g, '$1:.5')) + ' | mf ' + bars(5, round(30, '3! 3? 4? 4! 4? 3?').replaceAll(/(\S+)/g, '$1:.5')) + ' -:1' } },
    { on: 'celli', layer: 1, level: -26, pan: -.1, room: .2, play: { 1: 'mp 1:7 1:8 | 1:4 1:3 1:4 1:4 | 1:4 1:3 1:4 1:4 | mf 1:7 1:8 | 1:4 1:3 1:4 1:4 | 1:4 1:3 1:4 1:4 | 1:7 1:8 | 1:7 1:8 1-:1' } },
    { on: 'strings', layer: 1, level: -25, pan: .1, room: .3, play: { 3: 'mp B4:4 A4:3 G4:4 < E4:4 | mf F#5:4 E5:3 D5:4 B4:4 | C#5:1 D5:.5 A4:.5 C#5:2 G4:3 C#5:1 D5:.5 A4:.5 C#5:1 F#5:1 D5:2 C#5:2 | D5:1 F#5:.5 C#5:.5 D5:2 A4:3 G4:1 A4:.5 F#4:.5 G4:2 E4:4 | mp A4:7 B4:4 < D5:4 | f D5:4 B4:3 C#5:4 mp E4:4 -:1' } },
    { on: 'voices', layer: 1, level: -28, room: .35, play: { 4: 'mp A4:7 B4:8', 8: 'mp G4:7 A4:8 mf F#4:1' } },
  ],
}

const meteor: Piece = {
  home: 'D', notes: 'D E F# G A B C#', bpm: 48, beats: 4, stray: 16, loud: -20, air: 5, room: { low: 4.2, mid: 3.6, high: 1.4, wait: .036 },
  chords: [
    'D2 A2 F#3 A3', 'B1 B2 F#3 D4', 'D2 A2 E3 A3', 'D2 A2 F#3 A3', 'E2 B2 D3 B3', 'E2 B2 G3 D4', 'A1 E2 C#3 A3', 'A1 A2 E3 A3',
    'E2 B2 G3 B3', 'D2 A2 F#3 A3', 'E2 B2 D3 B3', 'A1 E2 C#3 A3', 'D2 A2 F#3 A3', 'G2 D3 B3 D4', 'A1 E2 C#3 G3', 'A1 E2 C#3 G3',
  ],
  parts: [
    // The tune once in eighty seconds. Nobody but a mountain has the patience.
    { on: 'mountain', layer: 0, level: -22.5, room: .35, play: { 1: 'mf A2:4 | B2:2 F#2:2 | A2:4 | ~:4 | E2:4 | ~:4 | ~:4 | -:4', 9: 'E2:4 | F#2:2 D2:2 | E2:4 | ~:4 | A1:4 | ~:4 | ~:4 | -:4' } },
    // Twice as slow as everybody else.
    { on: 'hum', layer: 0, level: -24, pan: -.15, room: .45, play: { 1: 'mp A3:2 B3:1 F#3:1 | A3:4 | E3:4 | ~:2 -:2 | A3:2 B3:1 F#3:1 | A3:2 D4:2 | B3:4 | A3:2 -:2 | mf B3:2 D4:1 A3:1 | B3:4 | F#3:4 | ~:2 -:2 | mp E3:2 F#3:1 D3:1 | E3:4 | C#3:4 | -:4' } },
    // And stones, for which it takes no longer than for us.
    { on: 'slab', layer: 0, level: -25, pan: .25, room: .5, play: { 2: 'mf -:2 A4:1 B4:.5 F#4:.5 | A4:2 E4:2 | -:4 | -:4 | -:2 A4:1 B4:.5 F#4:.5 | A4:1 D5:1 B4:1 A4:1 | -:4 | -:4 | -:2 B4:1 D5:.5 A4:.5 | B4:2 F#4:2 | -:4 | -:4 | -:2 E4:1 F#4:.5 D4:.5 | E4:2 C#4:2 | -:2 mp A3:1 A3?:.5 A3?:.5' } },
    { on: 'boulder', layer: 0, level: -27, pan: -.3, room: .4, play: { 1: 'mf ' + bars(16, 'D2!:4', '-:3 D2?:.5 D2?:.5', 'D2!:2.5 D2?:1.5', '-:4') } },
    { on: 'pad', layer: 0, level: -30, room: .4, play: { 1: 'p ' + bars(16, '234:4') } },
    // When it wakes up, the ground takes the beat.
    { on: 'drum', layer: 1, level: -24, room: .3, play: { 1: 'f ' + bars(15, 'D2!:2 D2:1 D2?:1', 'D2!:2 D2:1 D2?:.5 D2?:.5') + ' | D2!:2 mp D2:.5 D2:.5 < D2:.25 D2:.25 D2:.25 f D2:.25' } },
    { on: 'boulder', layer: 1, level: -28, pan: .4, room: .35, play: { 1: '/.5 mf ' + bars(16, '- - A2? - - A2 - A2?', '- A2? - A2 - - A2 A2?') } },
    { on: 'sand', layer: 1, level: -36, pan: -.4, room: .3, play: { 1: '/.25 mp ' + bars(16, '- - - - A4 A4? - A4? - - - - - A4? A4 A4?', '- - A4 A4? A4? - - - A4 - A4? A4? A4? - - -') } },
    { on: 'celli', layer: 1, level: -25, pan: .1, room: .3, play: { 1: 'mp A2:4 | B2:2 F#2:2 | A2:4 | F#2:4 | mf E2:4 | B2:4 | C#3:4 | A2:4 | B2:4 | A2:2 F#2:2 | B2:4 | A2:4 | F#2:4 | G2:4 | A2:4 | ~:4' } },
    { on: 'voices', layer: 1, level: -25, room: .45, play: { 1: 'mp F#4:4 | D4:4 | E4:4 | F#4:4 | mf E4:2 G4:2 | A4:2 D5:2 | C#5:4 | A4:4 | B4:2 D5:1 A4:1 | B4:4 | F#4:4 | E4:4 | mp F#4:4 | G4:4 | E4:4 | C#4:4' } },
    { on: 'harp', layer: 1, level: -29, pan: .3, room: .35, play: { 1: '/.25 mp ' + bars(16, '- 3+ 4+ 3+ - 3+ 4+ 5+ - 4+ 3+ 4+ - 3+ 4+ 3+', '- 4+ 3+ 4+ - 5+ 4+ 3+ - 3+ 4+ 5+ - 4+ 3+ 4+') } },
    { on: 'highstrings', layer: 1, level: -27, pan: -.2, room: .45, play: { 5: 'p B4:4 | D5:4 | E5:4 | ~:4 | mp G5:4 | F#5:4 | D5:4 | E5:4 | < F#5:4 | mf D5:4 | mp C#5:4 | E5:4' } },
  ],
}

/** The tune in one breath, and the note it has been looking for. */
const HOME = `${TUNE.slice(0, 3).join(' | ')} | ${TUNE[3]}`
const finale: Piece = {
  home: 'D', notes: 'D E F# G A B C#', strange: { 'G#': [20] }, bpm: 96, beats: 4, stray: 5, loud: -20, air: 3, room: { low: 2.4, mid: 2.2, high: 1.1, wait: .022 },
  chords: [
    'D3 A3 D4 F#4', 'C#3 E3 A3 E4', 'B2 F#3 A3 D4', 'G2 D3 A3 B3', 'E2 B2 G3 D4', 'F#2 D3 A3 D4', 'A2 E3 G3 D4', 'A2 E3 A3 C#4',
    'B2 F#3 A3 D4', 'A2 E3 A3 C#4', 'D3 A3 D4 F#4', 'G2 D3 B3 D4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'G2 D3 B3 E4', 'A2 E3 A3 C#4',
    'G2 D3 B3 D4', 'G2 E3 A3 C#4', 'B2 F#3 A3 D4', 'G#2 E3 B3 E4', 'G2 D3 B3 D4', 'E2 B2 G3 D4', 'A2 F#3 A3 D4', 'A2 E3 G3 D4',
    'F#2 C#3 A3 E4', 'E2 B2 G3 D4', 'D3 A3 D4 F#4', 'G2 D3 B3 D4', 'E2 B2 G3 D4', 'F#2 C#3 A3 C#4', 'G2 D3 B3 E4', 'A2 E3 A3 C#4',
    'D3 A3 D4 F#4', 'C#3 E3 A3 E4', 'B2 F#3 A3 D4', 'G2 D3 B3 D4', 'E2 B2 G3 D4', 'F#2 D3 A3 D4', 'G2 D3 G3 B3 / A2 E3 G3 D4', 'D2 A2 F#3 D4',
  ],
  parts: [
    // The keepers: a clock, a run, the tune.
    { on: 'tick', layer: 0, level: -41, pan: .35, room: .25, play: { 1: bars(40, 'mf A5:2 E5:2') } },
    { on: 'run', layer: 0, level: -27, pan: -.35, room: .25, play: { 1: '/.5 mf ' + bars(8, '1! 2 3 4! 3 2 4! 3', '1! 2 4 3! 2 3 4! 2'), 9: '/.5 mp ' + bars(24, '1! - 3 4! - 2 4! -', '1! - 4 3! - 3 4! -'), 33: '/.5 mf ' + bars(7, '1! 2 3 4! 3 2 4! 3', '1! 2 4 3! 2 3 4! 2') + ' | 1! 2 3 4 - - - -' } },
    { on: 'lute', layer: 0, level: -22, pan: .1, room: .28, play: { 1: `mf ${HOME} | C#4:3 -:1`, 33: `f ${HOME} | mf D4:4` } },
    { on: 'pad', layer: 0, level: -31, room: .4, play: { 1: 'p ' + bars(38, '*:4') + ' | *:2 *:2 | *:4' } },
    // The swarm: seven, and the mountain knocks where the eighth is missing.
    { on: 'tongue', layer: 0, level: -28, pan: -.15, room: .2, play: { 9: 'mf ' + bars(31, '1+!:1.5 3:1 3?:1 -:.5', '1+!:1.5 3:1 4?:1 -:.5') } },
    { on: 'boulder', layer: 0, level: -28, pan: 0, room: .35, play: { 9: 'mf ' + bars(31, '-:3.5 D2:.5') + ' | mf D2:1 D2:.5 D2:.5 -:2' } },
    { on: 'hum', layer: 0, level: -23, pan: -.45, room: .3, play: { 9: 'mf A4:1 -:.5 F#4:.5 -:2 | E4:3 -:1 | A4:1 -:.5 F#4:.5 -:1 D5:1 | -:2 A4:1 -:1 | B4:1 -:.5 A4:.5 -:2 | F#4:3 -:1 | E4:1 -:.5 D4:.5 -:2 | C#4:3 -:1', 33: 'mp F#4:4 | E4:4 | F#4:4 | G4:4 | G4:4 | A4:4 | G4:4 | F#4:4' } },
    { on: 'hum', layer: 0, level: -24, pan: .45, room: .3, play: { 9: 'mf -:1 B4:.5 -:.5 A4:2 | -:4 | -:1 B4:.5 -:.5 A4:1 -:1 | B4:2 -:2 | -:1 D5:.5 -:.5 B4:2 | -:4 | -:1 F#4:.5 -:.5 E4:2 | -:4' } },
    // The radiant: three, and one beat as a present.
    { on: 'glass', layer: 0, level: -28, pan: .4, room: .4, play: { 17: '/.5 mp ' + bars(22, '3+ 4+ 5+ 4+ 3+ 4+ - -', '4+ 3+ 5+ 3+ 4+ 5+ - -') + ' | 3+ 4+ - - 3+ 4+ - - | 3+ 4+ 5+ 4+ - - - -' } },
    { on: 'harp', layer: 0, level: -29, pan: -.1, room: .35, play: { 17: '/.5 mf ' + bars(22, '- - - - - - 2+ 3+') + ' | - - - - - - 2+ 3+ | 1 2 3 4 5 6 7 8' } },
    { on: 'highstrings', layer: 0, level: -23, pan: .05, room: .4, play: { 17: 'mp D5:1.5 E5:.5 F#5:2 | E5:1 C#5:1 A4:2 | D5:1.5 E5:.5 < F#5:1 A5:1 | mf E5:4 | D5:1 F#5:.5 C#5:.5 D5:2 | B4:4 | mp A4:1 B4:.5 F#4:.5 A4:2 | E5:3 -:1' } },
    // The machines: fifteen, and all the others wait for them with the sixteenth.
    { on: 'bar', layer: 0, level: -30, pan: -.4, room: .2, play: { 25: `mf ${cog(1.25, '1+ 2+ 3', 4, ' -:1')} | ${cog(1.25, '1+ 2+ 3', 4, ' -:1')} | ${cog(1.25, '1+ 2+ 3', 4, ' -:1')}` } },
    { on: 'bar', layer: 0, level: -30, pan: .3, room: .2, play: { 25: `mf ${cog(.75, '4+ 3+ 4+ 3+ 2+', 4, ' -:1')} | ${cog(.75, '3+ 4+ 3+ 2+', 4, ' -:1')} | ${cog(.75, '4+ 3+ 4+ 3+ 2+', 4, ' -:1')}` } },
    { on: 'tine', layer: 0, level: -23, pan: 0, room: .25, play: { 25: `mf A4:1 B4:.5 F#4:.5 ${pulses('A4', 4)} | ${pulses('E4', 6)} -:1 | A4:1 B4:.5 F#4:.5 A4:1 D5:1 | ${pulses('B4', 4)} A4:1 -:1 | B4:1 D5:.5 A4:.5 ${pulses('B4', 4)} | ${pulses('F#4', 6)} -:1 | E4:1 F#4:.5 D4:.5 ${pulses('E4', 4)} | ${pulses('C#4', 6)} -:1` } },
    { on: 'bell', layer: 0, level: -23, pan: .05, room: .45, play: { 28: 'mf -:3 D5:1 | -:4 | -:4 | -:4 | -:3 E5:1', 33: `f A4:1 B4:.5 F#4:.5 A4:2 | E5:3 -:1 | A4:1 B4:.5 F#4:.5 A4:1 D5:1 | F#5:1 E5:.5 D5:.5 B4:1 -:1 | B4:1 D5:.5 A4:.5 B4:2 | F#4:3 -:1 | E5:1 F#5:.5 D5:.5 E5:2 | D5:4` } },
    // The mountain. It has heard all of it, and it comes in when there is something to carry.
    { on: 'mountain', layer: 0, level: -24, room: .35, play: { 31: 'mp G2:4 | A2:4 | mf A2:2 B2:1 F#2:1 | A2:2 E2:2 | B2:2 D3:1 A2:1 | B2:2 G2:2 | E2:2 F#2:1 D2:1 | F#2:4 | G2:2 A2:2 | D2:4' } },
    { on: 'drum', layer: 1, level: -25, room: .2, play: { 1: 'mf ' + bars(8, 'D2!:2 D2:1 D2?:1') + ' | f ' + bars(24, 'D2!:1.5 D2?:.5 D2:1 D2:.5 D2:.5', 'D2!:2 D2:1 D2?:1') + ' | ' + bars(6, 'D2!:1.5 D2?:.5 D2:1 D2:.5 D2:.5') + ' | D2!:1 D2:1 mf < D2:.5 D2:.5 D2:.25 D2:.25 D2:.25 f D2:.25 | D2!:4' } },
    { on: 'skin', layer: 1, level: -31, pan: -.25, room: .2, play: { 9: '/.5 mf ' + bars(30, '- A3? A3 - A3! - A3? A3', '- A3? A3 A3? A3! - A3 A3?') + ' | /.25 p < A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 A3 f A3' } },
    { on: 'bows', layer: 1, level: -28, pan: .3, room: .22, play: { 9: '/.5 mf ' + bars(30, '3! 3? 4? 3! 3? 4? 3! 4?', '4! 4? 3? 4! 4? 3? 4! 3?') + ' | 3! 3? 3? 3 4! 4? 4? 4' } },
    { on: 'celli', layer: 1, level: -26, pan: -.1, room: .25, play: { 1: 'mp ' + bars(8, '1:4') + ' | mf ' + bars(30, '1:4') + ' | 1:2 1:2 | D2:4' } },
    { on: 'strings', layer: 1, level: -25, pan: -.15, room: .35, play: {
      1: 'p F#4:4 | E4:4 | F#4:4 | G4:2 D4:2 | mp B4:4 | A4:4 | < D5:4 | mf C#5:4', 9: 'mp D5:4 | C#5:4 | D5:4 | B4:4 | G4:4 | A4:4 | B4:4 | A4:4', 17: 'mf B4:4 | A4:4 | B4:2 D5:2 | B4:4 | B4:4 | G4:4 | F#4:4 | G4:4',
      25: 'mf C#5:4 | B4:4 | A4:4 | D5:4 | B4:4 | A4:4 | B4:4 | < C#5:4', 33: 'f A4:1 B4:.5 F#4:.5 A4:2 | E5:4 | A4:1 B4:.5 F#4:.5 A4:1 D5:1 | F#5:1 E5:.5 D5:.5 B4:2 | B4:1 D5:.5 A4:.5 B4:2 | F#5:4 | E5:1 F#5:.5 D5:.5 E5:2 | mf D5:4' } },
    { on: 'voices', layer: 1, level: -26, room: .4, play: { 17: 'mp G4:4 | E4:4 | F#4:4 | E4:4 | G4:4 | D4:4 | D4:4 | D4:4', 28: 'mf -:3 B4:1 | -:4 | -:4 | -:4 | -:3 A4:1', 33: 'f F#4:4 | E4:4 | F#4:4 | G4:4 | G4:4 | F#4:4 | G4:4 | mf A4:4' } },
    { on: 'highstrings', layer: 1, level: -27, pan: .2, room: .45, play: { 33: 'mf D5:4 | C#5:4 | D5:4 | B5:4 | G5:4 | A5:4 | B5:2 < A5:2 | f F#5:4' } },
  ],
}

/** For the long scenes: somebody talks, somebody else sees to the kettle. */
const scene: Piece = {
  home: 'B', notes: 'B C# D E F# G A', bpm: 60, beats: 4, stray: 14, loud: -23, air: 4, room: { low: 2.6, mid: 2.4, high: 1.1, wait: .026 },
  chords: [
    'B2 F#3 A3 D4', 'G2 D3 B3 D4', 'D3 A3 D4 F#4', 'A2 E3 A3 C#4', 'E2 B2 G3 D4', 'B2 F#3 A3 D4', 'G2 D3 A3 B3', 'F#2 C#3 B3 E4',
    'G2 D3 B3 F#4', 'A2 E3 C#4 E4', 'F#2 C#3 A3 E4', 'B2 F#3 A3 D4', 'E2 B2 G3 D4', 'A2 E3 G3 D4 / A2 E3 G3 C#4', 'D3 A3 D4 F#4', 'F#2 C#3 A3 E4',
  ],
  parts: [
    { on: 'harp', layer: 0, level: -26, pan: -.2, room: .35, play: { 1: '/1 mp 1 2 4 3 | 1 2 4 - | 1 2 4 3 | 1 2 4 - | 1 2 4 3 | 1 2 4 - | 1 2 4 3 | 1 2 4 - | /.5 1 2 3 4 5 4 3 2 | 1 2 3 4 5 4 3 - | 1 2 3 4 5 4 3 2 | 1 2 3 4 5 4 - - | /1 1 2 4 3 | 1 2 4 - | 1 2 4 3 | p 1 2 - -' } },
    { on: 'pad', layer: 0, level: -29, room: .4, play: { 1: 'p ' + bars(8, '*:4') + ' | mp ' + bars(4, '*:4') + ' | p *:4 | *:2 *:2 | *:4 | *:4' } },
    { on: 'lute', layer: 0, level: -23, pan: .15, room: .32, play: { 3: 'mp A4:1 B4:.5 F#4:.5 A4:2 | E4:4', 7: 'B4:1 D5:.5 A4:.5 B4:2 | F#4:4', 13: 'E4:1 F#4:.5 D4:.5 E4:2 | -:4' } },
    { on: 'hum', layer: 0, level: -26, pan: -.1, room: .4, play: { 5: 'mp -:1 G4:1 B4:.5 A4:.5 G4:1 | F#4:3 -:1', 13: '-:3 D4:1 | E4:2 C#4:2 | D4:4 | C#4:3 -:1' } },
    { on: 'strings', layer: 0, level: -26, pan: .1, room: .45, play: { 9: 'p D5:4 | C#5:3 E5:1 | < C#5:4 | mp D5:2 F#5:1 E5:1 | D5:4 | p B4:4 | A4:4 | ~:4' } },
    { on: 'celli', layer: 0, level: -29, pan: -.1, room: .3, play: { 5: 'p E2:4 | B2:4 | G2:4 | F#2:4 | G2:4 | A2:4 | F#2:4 | B2:4 | E2:4 | A2:4' } },
    { on: 'bell', layer: 0, level: -30, pan: .3, room: .6, play: { 15: 'p A4:1 B4:.5 F#4:.5 A4:2 | E4:2 -:2' } },
  ],
}

/** Whoever holds the gate hears the note for which the tune has been waiting all night, and somebody knocks back. */
const won: Piece = {
  home: 'D', notes: 'D E F# G A B C#', bpm: 104, beats: 4, stray: 5, loud: -17, air: 3, room: { low: 2.8, mid: 2.6, high: 1.3, wait: .024 }, once: 2.6,
  chords: ['D3 A3 D4 F#4 / G2 D3 B3 D4', 'A2 E3 G3 D4 / A2 E3 A3 C#4', 'D2 A2 F#3 D4'],
  parts: [
    { on: 'bell', layer: 0, level: -19, pan: .1, room: .4, play: { 1: 'f A4:1 B4:.5 F#4:.5 A4:1 D5:1 | E5:1 F#5:.5 D5:.5 E5:2 | D5:4' } },
    { on: 'strings', layer: 0, level: -21, pan: -.1, room: .4, play: { 1: 'mf A4:1 B4:.5 F#4:.5 A4:1 D5:1 | < E5:1 F#5:.5 D5:.5 E5:2 | f D5:3.5 -:.5' } },
    { on: 'highstrings', layer: 0, level: -24, pan: .2, room: .45, play: { 2: 'mf < G5:2 A5:2 | f F#5:3.5 -:.5' } },
    { on: 'voices', layer: 0, level: -24, room: .4, play: { 1: 'mf F#4:2 G4:2 | < G4:2 E4:2 | f F#4:3.5 -:.5' } },
    { on: 'harp', layer: 0, level: -24, pan: -.3, room: .3, play: { 1: '/.5 mf 1 2 3 4 1 2 3 4 | 1 2 3 4 1 2 3 4 | /.25 1 2 3 4 5 6 7 8 9:2' } },
    { on: 'celli', layer: 0, level: -24, room: .25, play: { 1: 'mf 1:2 1:2 | 1:4 | f D2:3.5 -:.5' } },
    { on: 'drum', layer: 0, level: -24, room: .3, play: { 1: 'f D2!:2 D2:1 D2:1 | D2!:2 mf < D2:.5 D2:.5 D2:.5 f D2:.5 | D2!:2 mf D2:1 D2:.5 D2:.5' } },
  ],
}
/** The call once more. Then one knock at the door, and nobody is left to knock twice. */
const lost: Piece = {
  home: 'B', notes: 'B C# D E F# G A', bpm: 69, beats: 4, stray: 10, loud: -20, air: 4, room: { low: 3.4, mid: 2.8, high: 1, wait: .03 }, once: 2.4,
  chords: ['B2 F#3 B3 D4', 'G2 D3 B3 E4 / F#2 C#3 F#3 B3'],
  parts: [
    { on: 'lute', layer: 0, level: -21, pan: .1, room: .4, play: { 1: 'mf F#4:1 G4:.5 D4:.5 F#4:2 | mp C#4:4' } },
    { on: 'celli', layer: 0, level: -24, room: .3, play: { 1: 'mf 1:4 | < 1:2 mp 1:1.5 -:.5' } },
    { on: 'strings', layer: 0, level: -26, pan: -.1, room: .45, play: { 1: 'mp D4:4 | B3:2 F#3:1.5 -:.5' } },
    { on: 'pad', layer: 0, level: -28, room: .4, play: { 1: 'mp *:4 | *:2 p *:2' } },
    { on: 'door', layer: 0, level: -25, pan: -.3, room: .6, play: { 2: 'f -:2 F#2:2' } },
  ],
}

export const SCORE: Readonly<Record<PieceId, Piece>> = { front, human, swarm, radiant, dark, meteor, finale, scene, won, lost }
