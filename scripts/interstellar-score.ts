// Plays the score of Interstellar Defense into the files the game loads. The same score always gives the same files.
//   node --import tsx scripts/interstellar-score.ts [front human …]     plays pieces and stores them in `score/`, all of them without a name
//   node --import tsx scripts/interstellar-score.ts check [front …]      measures the stored files: length, size, loudness, peaks, seams
// Needs ffmpeg with libopus. `OUT=<folder>` keeps what has been played as raw samples there as well, for spectrograms.
import { spawnSync } from 'node:child_process'
import { statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lengthOf, read, SCORE, type Layer, type Part, type Piece, type PieceId, type Player } from '../src/web/minigames/interstellar-defense/score/score'
import { dice, PLAYERS, RATE, reverberate, SINGERS, Tape, type Tone } from './interstellar-band'

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '../src/web/minigames/interstellar-defense/score')
/** Seconds that every file goes on before its loop starts and after it ends. The coder needs a run-up, and the player knits the ends together. */
export const LEAD = .25
/** Whatever is held rather than struck: when a chord keeps a note, nobody plays it again. */
const HELD = new Set<Player>(['pad'])
/** Below this there is nothing but mud, unless one is there for the low notes. */
const CLEAR: Partial<Record<Player, number>> = { pad: 130, strings: 180, highstrings: 260, harp: 80, lute: 110, run: 70, hum: 110, voices: 140, glass: 260, bell: 200, rim: 200, tine: 150, bar: 120, slab: 120, tongue: 90, shell: 180, tick: 250, sand: 900, bows: 80 }

// ---- measuring ------------------------------------------------------------------------------------
type Coefficients = readonly [b0: number, b1: number, b2: number, a1: number, a2: number]
function filter(x: Float32Array, [b0, b1, b2, a1, a2]: Coefficients): Float32Array {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v }
  return y
}
/** Everything below a pitch goes, twelve decibels an octave. */
const highpass = (hz: number): Coefficients => { const w = 2 * Math.PI * hz / RATE, alpha = Math.sin(w) / Math.SQRT2, a0 = 1 + alpha, c = Math.cos(w); return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - alpha) / a0] }
/** A shelf over the highs. */
const shelf = (hz: number, db: number): Coefficients => { const A = 10 ** (db / 40), w = 2 * Math.PI * hz / RATE, c = Math.cos(w), s = Math.sin(w) / Math.SQRT2 * 2 * Math.sqrt(A) / 1, a0 = A + 1 - (A - 1) * c + s; return [A * (A + 1 + (A - 1) * c + s) / a0, -2 * A * (A - 1 + (A + 1) * c) / a0, A * (A + 1 + (A - 1) * c - s) / a0, 2 * (A - 1 - (A + 1) * c) / a0, (A + 1 - (A - 1) * c - s) / a0] }
const both = (tape: Tape, how: Coefficients) => { const out = new Tape(tape.n); out.l.set(filter(tape.l, how)); out.r.set(filter(tape.r, how)); return out }
/** Integrated loudness after ITU-R BS.1770, with both gates, so rests do not count. */
export function loudness({ l, r, n }: Tape): number {
  const ear = (x: Float32Array) => filter(filter(x, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585]), [1, -2, 1, -1.99004745483398, .99007225036621])
  const a = ear(l), b = ear(r), hop = RATE / 10, sums: number[] = []
  for (let from = 0; from + hop <= n; from += hop) { let p = 0; for (let i = from; i < from + hop; i++) p += a[i] ** 2 + b[i] ** 2; sums.push(p / hop) }
  const blocks = sums.slice(3).map((_, i) => (sums[i] + sums[i + 1] + sums[i + 2] + sums[i + 3]) / 4), db = (p: number) => -.691 + 10 * Math.log10(p), mean = (list: number[]) => list.reduce((x, y) => x + y, 0) / list.length
  const heard = blocks.filter(p => db(p) > -70)
  if (!heard.length) return -99
  const gate = db(mean(heard)) - 10
  return db(mean(heard.filter(p => db(p) > gate)))
}
const peakOf = ({ l, r }: Tape) => { let top = 0; for (const x of [l, r]) for (const v of x) top = Math.max(top, Math.abs(v)); return top }
const db = (x: number) => 20 * Math.log10(x)

// ---- playing --------------------------------------------------------------------------------------
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
/** What sounds after the last bar belongs to the first one: that is why the loops have no seam. */
function wrap(tape: Tape, n: number): Tape {
  const out = new Tape(n)
  for (let i = 0; i < tape.n; i++) { out.l[i % n] += tape.l[i]; out.r[i % n] += tape.r[i] }
  return out
}
function tones(piece: Piece, part: Part, seed: number): Tone[] {
  const beat = 60 / piece.bpm, roll = dice(seed), pan = part.pan ?? 0, written = read(piece, part), kept: typeof written = []
  for (const o of written) {
    const same = HELD.has(part.on) && kept.findLast(p => p.note === o.note && Math.abs(p.at + p.s - o.at) < .001)
    if (same) { same.s += o.s; same.v = Math.max(same.v, o.v) } else kept.push({ ...o })
  }
  return kept.map(({ at, s, note, v }) => ({ at: Math.max(0, at * beat + (roll() * 2 - 1) * piece.stray / 1000), s: s * beat, hz: hz(note), v: Math.max(.08, Math.min(1, v * (1 + (roll() * 2 - 1) * (piece.stray ? .09 : 0)))), pan }))
}
export function perform(piece: Piece, name: string, tell?: (line: string) => void): { layers: Tape[]; seconds: number } {
  const seconds = lengthOf(piece), n = Math.round(seconds * RATE), tail = Math.max(piece.room.low, piece.room.mid) + 5, whole = piece.once ? n + Math.round(piece.once * RATE) : n, layers = [new Tape(whole), new Tape(whole)]
  for (const [k, part] of piece.parts.entries()) {
    const seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) + k * 7919, line = tones(piece, part, seed), roll = dice(seed + 1)
    let dry = new Tape(n + Math.round(tail * RATE))
    if (SINGERS[part.on]) SINGERS[part.on]!(dry, line, roll); else for (const tone of line) PLAYERS[part.on]!(dry, tone, roll)
    if (CLEAR[part.on]) dry = both(dry, highpass(CLEAR[part.on]!))
    const wet = part.room ? reverberate(dry, piece.room, part.room, 11) : dry
    if (part.room) for (let i = 0; i < wet.n; i++) { wet.l[i] += dry.l[i]; wet.r[i] += dry.r[i] }
    const out = piece.once ? cut(wet, whole) : wrap(wet, n), gain = 10 ** ((part.level - loudness(out)) / 20), into = layers[part.layer]
    for (let i = 0; i < whole; i++) { into.l[i] += out.l[i] * gain; into.r[i] += out.r[i] * gain }
    tell?.(`  ${part.on.padEnd(12)} ${part.layer}  ${String(line.length).padStart(4)} notes  ${part.level} LUFS  peak ${db(peakOf(out) * gain).toFixed(1)} dB`)
  }
  if (piece.air) for (const [k, layer] of layers.entries()) layers[k] = brighten(layer, piece.air, !piece.once)
  const sum = new Tape(whole), only = name === 'front'
  for (const layer of only ? layers.slice(0, 1) : layers) for (let i = 0; i < whole; i++) { sum.l[i] += layer.l[i]; sum.r[i] += layer.r[i] }
  const gain = 10 ** ((piece.loud - loudness(sum)) / 20)
  for (const layer of layers) for (const x of [layer.l, layer.r]) for (let i = 0; i < whole; i++) x[i] *= gain
  return { layers, seconds }
}
/** Lifts the highs a little. A loop is filtered from a little before its start, so that its ends still meet. */
function brighten(tape: Tape, air: number, loop: boolean): Tape {
  const before = loop ? RATE / 5 : 0, out = new Tape(tape.n)
  for (const [from, to] of [[tape.l, out.l], [tape.r, out.r]]) {
    const x = new Float32Array(before + tape.n)
    x.set(from.subarray(tape.n - before)); x.set(from, before)
    to.set(filter(x, shelf(1800, air)).subarray(before))
  }
  return out
}
/** The end of a piece that is played once: whatever still sounds fades away. */
function cut(tape: Tape, n: number): Tape {
  const out = new Tape(n), fade = RATE * 1.5
  for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / fade); out.l[i] = tape.l[i] * e; out.r[i] = tape.r[i] * e }
  return out
}

// ---- files ----------------------------------------------------------------------------------------
/** Kilobits a second for each layer. The tunes are soft and have next to nothing above 12 kHz, so that is where the coder stops. */
const BITS = 30
const run = (tool: string, args: string[], input?: Buffer) => { const { status, stdout, stderr } = spawnSync(tool, args, { input, maxBuffer: 1 << 30 }); if (status) throw new Error(tool + ': ' + stderr); return { stdout, text: String(stderr) } }
const fileOf = (id: PieceId, layer: number) => join(FOLDER, `${id}-${layer}.ogg`)
const layersOf = (piece: Piece) => ([0, 1] as Layer[]).filter(layer => piece.parts.some(part => part.layer === layer))
/** A loop goes on for a moment before its start and after its end, a phrase that is played once does not. */
export const leadOf = (piece: Piece) => piece.once ? 0 : LEAD
function store(id: PieceId, layer: number, tape: Tape) {
  const lead = Math.round(leadOf(SCORE[id]) * RATE), all = tape.n + 2 * lead, samples = new Float32Array(all * 2)
  for (let i = 0; i < all; i++) { const k = (i - lead + tape.n) % tape.n; samples[i * 2] = tape.l[k]; samples[i * 2 + 1] = tape.r[k] }
  const raw = Buffer.from(samples.buffer)
  if (process.env.OUT) writeFileSync(join(process.env.OUT, `${id}-${layer}.f32`), raw)
  // Without the phase trick of the coder nothing goes missing on a telephone with one loudspeaker.
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', BITS + 'k', '-vbr', 'on', '-application', 'audio', '-frame_duration', '60', '-cutoff', '12000', '-apply_phase_inv', '0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', fileOf(id, layer)], raw)
}
/** The list of the files, which is all the game ever loads of this. */
function list() {
  const all = (Object.entries(SCORE) as [PieceId, Piece][]).flatMap(([id, piece]) => layersOf(piece).map(layer => ({ id, layer, name: id + layer })))
  const lines = (Object.entries(SCORE) as [PieceId, Piece][]).map(([id, piece]) => `  ${id}: { seconds: ${lengthOf(piece) + (piece.once ?? 0)}, beat: ${60 / piece.bpm}, ${piece.once ? 'once: true, ' : ''}layers: [${layersOf(piece).map(layer => id + layer).join(', ')}] },`)
  writeFileSync(join(FOLDER, 'files.ts'), `// Written by scripts/interstellar-score.ts from score.ts; change the score and play it again instead of editing this list.
${all.map(({ id, layer, name }) => `import ${name} from './${id}-${layer}.ogg?url'`).join('\n')}
import type { PieceId } from './score'

/** Seconds of the end of a loop that a file has before its start, and of its start after its end. */
export const LEAD = ${LEAD}
export interface Recording { /** Without what comes before and after. */ seconds: number; /** Seconds of a beat. */ beat: number; /** Played once and not in a loop. */ once?: true; layers: readonly string[] }
export const FILES: Readonly<Record<PieceId, Recording>> = {
${lines.join('\n')}
}
`)
}

// ---- checking -------------------------------------------------------------------------------------
function decode(file: string): Tape {
  const { stdout } = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-']), all = new Float32Array(stdout.buffer, stdout.byteOffset, stdout.byteLength >> 2), tape = new Tape(all.length >> 1)
  for (let i = 0; i < tape.n; i++) { tape.l[i] = all[i * 2]; tape.r[i] = all[i * 2 + 1] }
  return tape
}
/** Between samples a wave can rise higher than on them: four times as many show where. */
function truePeak(tape: Tape): number {
  const taps = [0, .25, .5, .75].map(part => Float64Array.from({ length: 25 }, (_, i) => { const x = Math.PI * (i - 12 - part); return (x ? Math.sin(x) / x : 1) * (.5 + .5 * Math.cos(x / 13)) }))
  let top = 0
  for (const x of [tape.l, tape.r]) for (let i = 12; i < tape.n - 13; i++) if (Math.abs(x[i]) > top * .6) for (const tap of taps) { let y = 0; for (let k = 0; k < 25; k++) y += x[i + k - 12] * tap[k]; top = Math.max(top, Math.abs(y)) }
  return top
}
function check(ids: PieceId[]) {
  let bytes = 0
  for (const id of ids) {
    const piece = SCORE[id], lead = Math.round(leadOf(piece) * RATE), n = Math.round((lengthOf(piece) + (piece.once ?? 0)) * RATE), sum = new Tape(n), rows: string[] = []
    for (const layer of layersOf(piece)) {
      const file = fileOf(id, layer), tape = decode(file), size = statSync(file).size
      bytes += size
      if (tape.n < n + 2 * lead) throw new Error(`${file} is too short: ${tape.n} samples instead of ${n + 2 * lead}`)
      // What comes after the end has to be what comes after the start.
      let off = 0, power = 0
      if (lead) for (let i = -RATE / 20; i < RATE / 20; i++) for (const x of [tape.l, tape.r]) { off += (x[lead + n + i] - x[lead + i]) ** 2; power += x[lead + i] ** 2 }
      const loop = new Tape(n)
      loop.l.set(tape.l.subarray(lead, lead + n)); loop.r.set(tape.r.subarray(lead, lead + n))
      for (let i = 0; i < n; i++) { sum.l[i] += loop.l[i]; sum.r[i] += loop.r[i] }
      rows.push(`${layer}: ${loudness(loop).toFixed(1)} LUFS ${db(truePeak(loop)).toFixed(1)} dBTP ${(size / 1024).toFixed(0)} KB${lead ? ` seam ${(10 * Math.log10(off / power)).toFixed(0)} dB` : ''}`)
    }
    console.log(`${id.padEnd(8)} ${(n / RATE).toFixed(1).padStart(6)} s   ${rows.join('   ')}${rows.length > 1 ? `   together ${loudness(sum).toFixed(1)} LUFS ${db(truePeak(sum)).toFixed(1)} dBTP` : ''}`)
  }
  console.log(`${(bytes / 1e6).toFixed(2)} MB`)
}

function main(args: string[]) {
  const all = Object.keys(SCORE) as PieceId[], look = args[0] === 'check', ids = (args.length > (look ? 1 : 0) ? args.slice(look ? 1 : 0) : all) as PieceId[]
  if (look) { check(ids); return }
  for (const id of ids) {
    const piece = SCORE[id], t0 = performance.now()
    if (!piece) throw new Error('No such piece: ' + id)
    console.log(id)
    const { layers } = perform(piece, id, console.log)
    for (const layer of layersOf(piece)) store(id, layer, layers[layer])
    console.log(`  ${((performance.now() - t0) / 1000).toFixed(1)} s`)
  }
  list(); check(ids)
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2))
