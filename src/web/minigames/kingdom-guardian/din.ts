// Plays the noise of the battlefield: marching feet, wings, fire and fighting under everything else, and on top of it a sound for
// each thing that happens. sounds.ts works them out, cues.ts says which belongs to what. It follows the shared sound switch of the games.
import { gameSoundEnabled } from '../../challengeSound'
import { clamp } from './rng'
import { LOOPS, NOISES, RATE, SOUNDS, make, type Cast, type Loop, type Noise, type Piece, type Sound } from './sounds'
import type { Made } from './sounds.worker'

/** How many sounds of a cast may be heard at once. */
export const STAGE: Record<Cast, number> = { crowd: 5, shot: 9, blast: 8, beast: 7, call: 6 }
/** Loudness of the loops when there is as much to hear as there can be. */
const BED: Record<Loop, number> = { feet: .62, wings: .6, fire: .5, fray: .8 }
/** Loudness of everything. The limiter that follows makes quiet sounds twice as loud, and `LIMITER.after` is what is left of that. */
const OUT = .9, LIMITER = { threshold: -15, knee: 10, ratio: 8, attack: .003, release: .16, after: .7 }
/** Guns, giants and falling bodies all rumble down there. Together they would push the limiter down on every blade, so they are held back a little. */
const RUMBLE = { frequency: 150, gain: -4 }
/** Milliseconds a picture that the page spends on working out sounds if nobody does it for it: on a panel, and in the middle of a battle. */
const AHEAD = 7, ASIDE = 1

/** The sounds are the same in every battle, so they are worked out once a visit, and are copied for the loudspeaker when they are first heard. */
const shelf = new Map<string, Float32Array | AudioBuffer>()
/** What is still to be worked out: the loops, one version of each sound, and then the other versions. */
let ahead: Piece[] | null = null
/** Works it out beside the page. Together the sounds take a phone some seconds, and the first pictures of a battle would falter. */
let helper: Worker | null = null

function prepare(startWorker?: () => Worker) {
  const list: Piece[] = [...LOOPS.map((k): Piece => [k, 0]), ...[0, 1, 2, 3, 4].flatMap(v => NOISES.filter(n => v < SOUNDS[n].many).map((n): Piece => [n, v]))]
  if (!startWorker) return list
  try {
    const worker = helper = startWorker(), end = () => { worker.terminate(); helper = null }
    // The answers come in the order of the list, so what is left of it is what the page has to do if the helper fails.
    worker.onmessage = ({ data: { piece, sound } }: MessageEvent<Made>) => {
      const key = piece.join('')
      if (!shelf.has(key)) shelf.set(key, sound)
      list.shift()
      if (!list.length) end()
    }
    worker.onerror = end
    worker.postMessage(list)
  } catch { helper?.terminate(); helper = null }
  return list
}

interface Player { source: AudioBufferSourceNode; gain: GainNode; /** How loud it is, beside the others of its cast. */ force: number }
interface Later { at: number; noise: Noise; loud: number; side: number; pitch: number }

export class Din {
  /** The browser entry bundles the worker inline so that the single HTML also works from file://. */
  constructor(private startWorker?: () => Worker) {}
  private audio?: AudioContext
  private out!: GainNode
  /** Loops and small sounds go through here. A giant's blow holds them down for a moment, which makes it larger. */
  private low!: GainNode
  private loops: Partial<Record<Loop, GainNode>> = {}
  private stage: Record<Cast, Player[]> = { crowd: [], shot: [], blast: [], beast: [], call: [] }
  /** When each sound may be heard again. */
  private free = new Map<Noise, number>()
  private turn = new Map<Noise, number>()
  private later: Later[] = []
  private hush = 0
  private hushed = 0
  private held = 0
  private woken = false
  private asked = -1e9

  /** Browsers only let sound start from a tap or a key. */
  wake() {
    this.woken = true
    if (!gameSoundEnabled()) return
    if (this.audio) { this.resume(this.audio); return }
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      const a = this.audio = new Audio(), out = this.out = a.createGain(), low = this.low = a.createGain(), limit = a.createDynamicsCompressor(), after = a.createGain(), rumble = a.createBiquadFilter()
      for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release'] as const) limit[k].value = LIMITER[k]
      out.gain.value = OUT
      after.gain.value = LIMITER.after
      low.connect(out)
      rumble.type = 'lowshelf'
      rumble.frequency.value = RUMBLE.frequency
      rumble.gain.value = RUMBLE.gain
      out.connect(rumble).connect(limit).connect(after).connect(a.destination)
      this.hushed = a.currentTime
      this.resume(a)
    } catch { this.audio = undefined }
  }
  /** A phone call interrupts the sound as well, so it is asked to go on again and again, but not with every picture. */
  private resume(a: AudioContext) {
    if (a.state === 'running' || performance.now() - this.asked < 400) return
    this.asked = performance.now()
    void a.resume().catch(() => {})
  }

  /** Has the sounds worked out before they are heard. Without a helper it does so itself, until `ms` milliseconds are over. */
  private rehearse(ms: number) {
    ahead ??= prepare(this.startWorker)
    if (!helper) for (const end = performance.now() + ms; ahead.length && performance.now() < end;) this.shelve(ahead.shift()!)
  }
  private shelve(piece: Piece) {
    const key = piece.join('')
    let d = shelf.get(key)
    if (!d) shelf.set(key, d = make(piece))
    return d
  }
  private take(...piece: Piece) {
    const d = this.shelve(piece)
    if (!(d instanceof Float32Array)) return d
    const buffer = this.audio!.createBuffer(1, d.length, RATE)
    buffer.getChannelData(0).set(d)
    shelf.set(piece.join(''), buffer)
    return buffer
  }

  /**
   * Call this for every picture. `on` is false while the battle is held: then nothing is heard. The levels, from 0 to 1, say how much of
   * each loop there is.
   */
  frame(on: boolean, levels: Partial<Record<Loop, number>> = {}) {
    if (gameSoundEnabled()) this.rehearse(on ? ASIDE : AHEAD)
    // The sound was switched on in the middle of the battle.
    if (on && !this.audio && this.woken) this.wake()
    const a = this.audio
    if (!a) return
    if (!on || !gameSoundEnabled() || document.hidden) {
      if (a.state !== 'running') return
      // It fades for a moment, because a sound that is cut off clicks.
      this.out.gain.setTargetAtTime(0, a.currentTime, .012)
      this.held ||= window.setTimeout(() => { this.held = 0; this.asked = -1e9; void a.suspend().catch(() => {}) }, 70)
      return
    }
    if (this.held) { clearTimeout(this.held); this.held = 0 }
    this.resume(a)
    const now = a.currentTime
    this.out.gain.setTargetAtTime(OUT, now, .02)
    this.hush *= Math.exp((this.hushed - now) * 3.4)
    this.hushed = now
    this.low.gain.setTargetAtTime(1 - .6 * this.hush, now, .03)
    for (const k of LOOPS) {
      const level = clamp(levels[k] ?? 0, 0, 1)
      // Loops take longest to work out, and nobody misses one for a moment.
      if (!this.loops[k] && (!level || helper && !shelf.has(k + 0))) continue
      const heard = this.loops[k] ??= this.run(k)
      heard.gain.setTargetAtTime(level * BED[k], now, .25)
    }
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].at <= now) { const [s] = this.later.splice(i, 1); this.play(s.noise, s.loud, s.side, s.pitch) }
  }
  private run(kind: Loop) {
    const a = this.audio!, source = a.createBufferSource(), gain = a.createGain()
    source.buffer = this.take(kind, 0)
    source.loop = true
    gain.gain.value = 0
    source.connect(gain).connect(this.low)
    source.start()
    return gain
  }

  /** `side` is -1 at the left edge of the picture and 1 at the right one; `pitch` below 1 makes a sound deeper and slower; `wait` is in seconds. */
  play(noise: Noise, loud = 1, side = 0, pitch = 1, wait = 0) {
    const a = this.audio, s: Sound = SOUNDS[noise]
    if (!a || a.state !== 'running' || !gameSoundEnabled() || loud < .05) return
    const now = a.currentTime
    if (wait > 0) { if (this.later.length < 40) this.later.push({ at: now + wait, noise, loud, side, pitch }); return }
    if (now < (this.free.get(noise) ?? 0)) return
    const cast = this.stage[s.cast], force = loud * 10 ** (s.db / 20)
    if (cast.length >= STAGE[s.cast]) {
      // A full stage takes somebody new only in place of somebody quieter.
      let meek = cast[0]
      for (const p of cast) if (p.force < meek.force) meek = p
      if (meek.force >= force) return
      cast.splice(cast.indexOf(meek), 1)
      meek.gain.gain.setTargetAtTime(0, now, .015)
      meek.source.stop(now + .08)
    }
    // Blows that fall in step sound like a machine, so the pause is never quite the same.
    this.free.set(noise, now + s.rest * (.75 + Math.random() * .9))
    // Never the same version twice in a row, unless the others are still being worked out.
    let turn = ((this.turn.get(noise) ?? Math.floor(Math.random() * s.many)) + 1 + Math.floor(Math.random() * Math.max(1, s.many - 1))) % s.many
    if (helper && !shelf.has(noise + turn)) turn = 0
    this.turn.set(noise, turn)
    const source = a.createBufferSource(), gain = a.createGain(), pan = side && a.createStereoPanner?.(), player = { source, gain, force }, bus = s.cast === 'crowd' || s.cast === 'shot' ? this.low : this.out
    source.buffer = this.take(noise, turn)
    source.playbackRate.value = pitch * (s.cast === 'call' ? 1 : .94 + Math.random() * .12)
    source.connect(gain)
    if (pan) { pan.pan.value = side; gain.gain.value = loud * Math.SQRT2; gain.connect(pan).connect(bus) } else { gain.gain.value = loud; gain.connect(bus) }
    cast.push(player)
    source.onended = () => { const i = cast.indexOf(player); if (i >= 0) cast.splice(i, 1); gain.disconnect(); if (pan) pan.disconnect() }
    source.start()
    this.hush = Math.max(this.hush, clamp((s.db + 24) / 7, 0, 1) * Math.min(1, loud))
  }
  /** How many sounds can be heard at the moment, without the loops. */
  get busy() { return Object.values(this.stage).reduce((n, cast) => n + cast.length, 0) }
  dispose() { if (this.held) clearTimeout(this.held); void this.audio?.close().catch(() => {}); this.audio = undefined }
}
