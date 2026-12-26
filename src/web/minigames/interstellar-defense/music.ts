// The music of Five Lights. One piece plays at a time and the next one takes over on a beat. Every loop has two layers of the same
// length: the quiet one is always there, the full one joins in as a battle grows tense, or as the lamps are lit on the title page.
//
// `scripts/interstellar-score.ts` plays the score into the files that are loaded here. A piece is only fetched when it is wanted and
// somebody has touched the page, it is unpacked away from the main thread, and it is let go when another one has taken over.
// Muting, the first touch and hidden pages are dealt with by `challengeSound.ts`; the music only has a volume of its own.
import { gameAudio, subscribeChallengeSound } from '../../challengeSound'
import type { Battle } from './engine'
import type { Recording } from './score/files'
import type { PieceId } from './score/score'
import type { Side } from './types'

/** Played once, over the end of a battle. */
export type Phrase = 'won' | 'lost'
/** What plays on and on: the title page, a battle of each people, the last battles, and long scenes. */
export type Theme = Exclude<PieceId, Phrase>
/** What the music steps back for: somebody speaks, something enormous goes off, the battle is paused. */
export type Hush = 'speech' | 'blast' | 'pause'
/** How far it steps back, how quickly, and how slowly it returns. */
const HUSH: Readonly<Record<Hush, readonly [to: number, down: number, up: number]>> = { speech: [.5, .12, .7], blast: [.32, .02, .6], pause: [.4, .2, .4] }

/** Samples a second of what is kept in memory. The recordings end at 12 kHz, and a phone is glad of the rest. */
const RATE = 32000
/** Seconds over which the end of a loop is led into its start. */
const KNIT = .03
/** The full layer alone is as loud as the quiet one, so the quiet one steps back a little while both of them play. */
const levelOf = (layer: number, tension: number) => layer ? Math.sin(tension * Math.PI / 2) : 1 - .2 * tension
const share = (value: number) => Math.max(0, Math.min(1, value || 0))

/** The coder treats the end of a file and its start a little differently. Blended for a moment, the last sample of the loop is exactly the one that comes before the first. */
export function knit(x: Float32Array, start: number, end: number, n: number) {
  for (let i = 0; i < n; i++) { const w = .5 - .5 * Math.cos(Math.PI * (i + 1) / n); x[end - n + i] += (x[start - n + i] - x[end - n + i]) * w }
}

interface Loaded { recording: Recording; lead: number; buffers: readonly AudioBuffer[] }
/** One piece while it sounds. */
class Voice {
  /** The moment on the audio clock at which its first bar would have begun. */
  private readonly begun: number
  private readonly bus: GainNode; private readonly gains: GainNode[] = []; private readonly sources: AudioBufferSourceNode[] = []
  constructor(private readonly audio: AudioContext, out: AudioNode, readonly id: PieceId, private readonly loaded: Loaded, at: number, tension: number, when: number, fade: number) {
    const { recording: { seconds, once }, lead, buffers } = loaded
    this.begun = when - at; this.bus = audio.createGain(); this.bus.connect(out)
    this.bus.gain.setValueAtTime(0, audio.currentTime); this.bus.gain.setTargetAtTime(1, when, fade / 3)
    for (const [k, buffer] of buffers.entries()) {
      const source = audio.createBufferSource(), gain = audio.createGain()
      source.buffer = buffer; gain.gain.value = once ? 1 : levelOf(k, tension)
      if (!once) { source.loop = true; source.loopStart = lead; source.loopEnd = lead + seconds }
      source.connect(gain).connect(this.bus); source.start(when, lead + at)
      this.gains.push(gain); this.sources.push(source)
    }
    this.sources[0].onended = () => { this.drop() }
  }
  get over() { return this.begun + this.loaded.recording.seconds }
  /** Seconds into the piece. */
  at(now: number) { return Math.max(0, now - this.begun) % this.loaded.recording.seconds }
  nextBeat(now: number) { const { beat } = this.loaded.recording; return this.begun + Math.ceil((now - this.begun) / beat) * beat }
  lean(tension: number, seconds: number) { for (const [k, { gain }] of this.gains.entries()) gain.setTargetAtTime(levelOf(k, tension), this.audio.currentTime, seconds) }
  end(when: number, fade: number) {
    // The clock of a context that has been closed stands still, and so does everything on it.
    if (this.audio.state === 'closed') { this.drop(); return }
    this.bus.gain.setTargetAtTime(0, when, fade / 4)
    for (const source of this.sources) try { source.stop(when + fade * 1.5) } catch { /* It has ended by itself. */ }
  }
  private drop() { for (const node of [...this.sources, ...this.gains, this.bus]) node.disconnect(); this.sources[0].onended = null }
}

/** Where the music gets its sound card and its files from. */
export interface Host {
  ask: typeof gameAudio; watch: (update: () => void) => () => void
  files: () => Promise<{ FILES: Readonly<Record<PieceId, Recording>>; LEAD: number }>
  decode: (url: string, signal: AbortSignal) => Promise<AudioBuffer>
}
const BROWSER: Host = {
  ask: gameAudio,
  watch: update => { const off = subscribeChallengeSound(update); document.addEventListener('visibilitychange', update); return () => { off(); document.removeEventListener('visibilitychange', update) } },
  files: () => import('./score/files'),
  decode: async (url, signal) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(await (await fetch(url, { signal })).arrayBuffer()),
}

export class Music {
  private wanted: Theme | null = null; private fade = 2; private strain = 0; private loudness = .6; private closed = false
  private voice: Voice | null = null; private phrase: Voice | null = null
  /** Where a piece goes on after the page was hidden or the sound was off. */
  private left: { id: Theme; at: number } | null = null
  private desk: { audio: AudioContext; master: GainNode; dip: GainNode } | null = null
  private readonly ready = new Map<PieceId, Loaded>(); private readonly loading = new Set<PieceId>(); private readonly broken = new Set<PieceId>()
  /** Until when it steps back for what, on the audio clock. */
  private readonly hushed = new Map<Hush, number>()
  private readonly gone = new AbortController(); private readonly unwatch: () => void; private readonly timer: ReturnType<typeof setInterval>
  constructor(private readonly host: Host = BROWSER) {
    this.unwatch = host.watch(() => { this.update() })
    this.timer = setInterval(() => { this.update() }, 250)
  }
  /** What is playing or about to play. */
  get theme() { return this.wanted }
  /** Lets a theme take over within `fade` seconds; null fades to silence. The one that is playing just goes on. */
  play(theme: Theme | null, fade = 2) {
    if (theme === this.wanted) return
    this.wanted = theme; this.fade = Math.max(.05, fade)
    if (theme) this.broken.delete(theme)
    this.update()
  }
  /** The end of a battle: its theme gives way and the phrase is heard once. Whatever `play` asks for in the meantime waits until it has died away. */
  sting(phrase: Phrase) {
    this.wanted = null; this.left = null
    const { desk } = this, loaded = this.ready.get(phrase)
    if (!desk || !this.host.ask()) return
    if (!loaded) { const asked = performance.now(); void this.fetch(phrase).then(() => { if (this.ready.has(phrase) && !this.wanted && performance.now() - asked < 1500) this.sting(phrase) }); this.update(); return }
    const now = desk.audio.currentTime
    this.voice?.end(now, .7); this.phrase?.end(now, .2); this.voice = null
    this.phrase = new Voice(desk.audio, desk.dip, phrase, loaded, 0, 0, now + .12, .03)
  }
  /** From 0, nothing happens, to 1, everything is at stake. It grows quickly and dies down slowly. */
  get tension() { return this.strain }
  set tension(value: number) {
    const next = share(value)
    if (Math.abs(next - this.strain) < .01 && next % 1) return
    this.voice?.lean(next, next > this.strain ? 1.1 : 2.8); this.strain = next
  }
  /** From 0 to 1, as on a slider: half of it sounds about half as loud. */
  get volume() { return this.loudness }
  set volume(value: number) { this.loudness = share(value); const { desk } = this; desk?.master.gain.setTargetAtTime(this.loudness ** 2, desk.audio.currentTime, .05) }
  /** Steps back for so many seconds; for `Infinity` until it is called with 0. */
  hush(why: Hush, seconds = why === 'blast' ? .25 : 3) {
    const { desk } = this
    if (!desk || desk.audio.state === 'closed') { if (seconds === Infinity) this.hushed.set(why, seconds); else this.hushed.delete(why); return }
    const now = desk.audio.currentTime, { gain } = desk.dip
    this.hushed.set(why, seconds > 0 ? now + seconds : 0)
    for (const [key, until] of this.hushed) if (until <= now) this.hushed.delete(key)
    const level = (at: number) => { let low = 1; for (const [key, until] of this.hushed) if (until > at) low = Math.min(low, HUSH[key][0]); return low }
    gain.cancelScheduledValues(now); gain.setTargetAtTime(level(now), now, this.hushed.has(why) ? HUSH[why][1] : HUSH[why][2])
    for (const [key, until] of this.hushed) if (until < Infinity) gain.setTargetAtTime(level(until), until, HUSH[key][2])
  }
  /** Lets everything go. Afterwards it cannot be used any more. */
  close() {
    if (this.closed) return
    this.closed = true; this.unwatch(); clearInterval(this.timer); this.gone.abort(); this.rest(); this.ready.clear()
    const { desk } = this
    this.desk = null
    if (desk) setTimeout(() => { desk.dip.disconnect(); desk.master.disconnect() }, 200)
  }
  /** Nobody can hear it now: it remembers the place and stops. */
  private rest() {
    const { desk, voice, phrase } = this
    if (!desk) return
    const now = desk.audio.currentTime
    if (voice) { if (voice.id === this.wanted) this.left = { id: this.wanted, at: voice.at(now) }; voice.end(now, .06) }
    phrase?.end(now, .06); this.voice = this.phrase = null
  }
  private async fetch(id: PieceId) {
    if (this.loading.has(id) || this.ready.has(id) || this.broken.has(id)) return
    this.loading.add(id)
    try {
      const { FILES, LEAD } = await this.host.files(), recording = FILES[id], lead = recording.once ? 0 : LEAD, buffers = await Promise.all(recording.layers.map(url => this.host.decode(url, this.gone.signal)))
      if (this.closed) return
      if (!recording.once) for (const buffer of buffers) for (let c = 0; c < buffer.numberOfChannels; c++) { const rate = buffer.sampleRate; knit(buffer.getChannelData(c), Math.round(lead * rate), Math.round((lead + recording.seconds) * rate), Math.round(KNIT * rate)) }
      this.ready.set(id, { recording, lead, buffers })
    } catch { this.broken.add(id) /* The game goes on without it. */ } finally { this.loading.delete(id) }
    this.update()
  }
  /** Compares what should be heard with what is heard. Called several times a second and whenever something changes. */
  private update() {
    if (this.closed) return
    const heard = this.host.ask()
    if (!heard) { this.rest(); return }
    const { audio } = heard, now = audio.currentTime
    if (this.desk?.audio !== audio) {
      this.rest()
      const master = audio.createGain(), dip = audio.createGain()
      master.gain.value = this.loudness ** 2; dip.connect(master).connect(audio.destination); this.desk = { audio, master, dip }
      for (const [key, until] of this.hushed) if (until < Infinity) this.hushed.delete(key); else dip.gain.value = Math.min(dip.gain.value, HUSH[key][0])
    }
    const { wanted, voice, desk } = this
    if (this.phrase && now >= this.phrase.over - .4) this.phrase = null
    if (voice?.id === wanted) {
      // The end of a battle should not have to wait for a file.
      if (wanted && wanted !== 'front' && wanted !== 'scene' && voice.at(now) > 4) void this.fetch(this.ready.has('won') ? 'lost' : 'won')
      return
    }
    if (!wanted) { voice?.end(now, this.fade); this.voice = null; return }
    if (this.phrase) return
    const loaded = this.ready.get(wanted)
    if (!loaded) { void this.fetch(wanted); return }
    const when = voice ? voice.nextBeat(now + .03) : now + .05, at = this.left?.id === wanted ? this.left.at : 0
    voice?.end(when, this.fade)
    this.voice = new Voice(audio, desk!.dip, wanted, loaded, at, this.strain, when, voice ? this.fade : at ? .6 : .04)
    this.left = null
    for (const id of this.ready.keys()) if (id !== wanted && id !== 'won' && id !== 'lost') this.ready.delete(id)
  }
}

/** How tense a battle is for one side, from 0 to 1: how much is going on (`din` of the soundscape), how near the front has come to the own core, and how much of a core is left. It only looks. */
export function tensionOf(battle: Battle, side: Side, din: number): number {
  const left = (who: Side) => battle.sides[who].core.hp / battle.sides[who].core.max, near = side ? 1 - battle.front : battle.front
  if (battle.winner !== null) return 0
  return share(.55 * din + .5 * share((.42 - near) / .3) + .45 * (1 - left(side)) + .3 * share((.5 - left(side ? 0 : 1)) * 2))
}
