// Plays the music: one piece at a time, going round without a seam until another takes its place.
import type { Change, Piece } from './score'

/** A recording that begins at 0, and from `end` on goes back to `start` for ever. `enter` lists where its parts begin. */
export interface Track { url: string; start: number; end: number; enter: readonly number[] }
interface Voice { piece: Piece; node: AudioBufferSourceNode; gain: GainNode; /** When it sets in, and at which second of the recording. */ at: number; from: number }

/** There is nothing above 16 kHz in the files, and unpacked they take a third less memory this way. */
const RATE = 32000
/** Loudness of the music, and the share that is left of it while a battle stands still. */
const LEVEL = .3, HUSH = .35
/** Seconds after which a piece that did not come is asked for again, and after how many such tries in a row the band gives up: the
 * line may only be down for a while, but some browsers cannot read the files at all. */
const RETRY = 15, TRIES = 4
/** Browsers keep a page silent until its visitor has touched something. */
const TOUCHES = ['pointerup', 'touchend', 'keydown', 'click']

export class Band {
  private piece: Piece | null = null; private voice: Voice | null = null; private audio: AudioContext | null = null; private bus!: GainNode
  private readonly sheets = new Map<Piece, Promise<AudioBuffer | null>>()
  /** The second at which each piece was broken off. */
  private readonly left = new Map<Piece, number>()
  private turn = 0; private wanted = false; private quiet = false; private sleep = 0; private misses = 0
  constructor(private readonly tracks: Readonly<Record<Piece, Track>>) {}

  /** Whether there is to be music at all. Without it nothing is fetched. */
  set on(on: boolean) {
    if (on === this.wanted) return
    this.wanted = on
    if (on && !this.audio && !this.open()) return
    this.breathe()
    if (on && this.piece && !this.voice) void this.start(this.piece, .1)
  }
  /** Softer, because the battle stands still. */
  set hushed(quiet: boolean) { if (quiet !== this.quiet) { this.quiet = quiet; this.breathe() } }

  play({ to, out, wait }: Change) {
    this.piece = to; this.stop(this.wanted ? out : 0)
    if (this.wanted && this.audio) void this.start(to, wait)
  }
  /** Has a piece fetched and unpacked before it is needed. No more than two are kept that way, since each takes some forty megabytes. */
  ready(piece: Piece): Promise<AudioBuffer | null> | null {
    const { audio, sheets } = this; if (!audio || !this.wanted) return null
    let sheet = sheets.get(piece)
    if (!sheet && this.misses < TRIES) {
      for (const old of sheets.keys()) if (old !== this.piece && sheets.size > 1) sheets.delete(old)
      sheet = fetch(this.tracks[piece].url).then(answer => answer.arrayBuffer()).then(file => audio.decodeAudioData(file)).then(ready => { this.misses = 0; return ready }, () => { this.misses++; window.setTimeout(() => sheets.delete(piece), RETRY * 900); return null })
      sheets.set(piece, sheet)
    }
    return sheet ?? null
  }

  private open() {
    try {
      const audio = this.audio = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' }), bus = this.bus = audio.createGain()
      bus.gain.value = 0; bus.connect(audio.destination)
    } catch { return false }
    for (const touch of TOUCHES) window.addEventListener(touch, () => { if (this.audio!.state !== 'running') this.breathe() }, true)
    document.addEventListener('visibilitychange', () => this.breathe())
    return true
  }
  /** The clock of the music only runs while somebody listens, so that every piece goes on where it was. */
  private breathe() {
    const { audio, bus } = this; if (!audio) return
    const awake = this.wanted && !document.hidden
    clearTimeout(this.sleep)
    bus.gain.setTargetAtTime(awake ? LEVEL * (this.quiet ? HUSH : 1) : 0, audio.currentTime, awake ? .15 : .05)
    if (awake) void audio.resume().catch(() => {}); else this.sleep = window.setTimeout(() => void audio.suspend().catch(() => {}), 250)
  }
  private async start(piece: Piece, wait: number) {
    const audio = this.audio!, turn = ++this.turn, due = audio.currentTime + wait, sheet = await this.ready(piece)
    if (turn !== this.turn) return
    if (!sheet) { if (this.misses < TRIES) window.setTimeout(() => { if (turn === this.turn && this.wanted) void this.start(piece, 0) }, RETRY * 1000); return }
    const { start, end } = this.tracks[piece], from = this.entry(piece), at = Math.max(audio.currentTime + .05, due), node = audio.createBufferSource(), gain = audio.createGain()
    node.buffer = sheet; node.loop = true; node.loopStart = start; node.loopEnd = end; node.connect(gain).connect(this.bus)
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + .01); node.start(at, from)
    this.voice = { piece, node, gain, at, from }
  }
  private stop(out: number) {
    const { audio, voice } = this; this.turn++; this.voice = null; if (!audio || !voice) return
    const { piece, node, gain, at, from } = voice, now = audio.currentTime, heard = now - at
    if (heard <= 0) { node.stop(); return }
    const { start, end } = this.tracks[piece], place = from + heard; this.left.set(piece, place < end ? place : start + (place - end) % (end - start))
    // Whoever turns the page during the first notes does not want to hear them out.
    const fade = Math.min(out, Math.max(.2, heard)); gain.gain.cancelScheduledValues(now); gain.gain.setTargetAtTime(0, now, fade / 4); node.stop(now + fade * 1.3)
  }
  /** A piece that comes back goes on with its next part, so that all of it is heard in the end. */
  private entry(piece: Piece) { const at = this.left.get(piece); return at === undefined ? 0 : this.tracks[piece].enter.find(part => part > at - 4) ?? 0 }
}
