// The sound of the valley, made on the spot: water, rain, birds, crickets and a music box that never plays the same tune twice.
import { gameSoundEnabled, subscribeChallengeSound } from '../../challengeSound'
import { hz, songOf, type Beat } from './songs'

export type SoundMix = { music: number; air: number; effects: number; samples?: string }
export type Air = { nearby?: 'mill' | 'steps' | 'chime' | 'dock' | ''; bell?: boolean; night: number; rain: number; wind: number; winter: boolean; below: boolean; moving: boolean }
/** Steps of a five-note scale; every little signal in the game is a phrase of it. */
const CUES = { tap: [4], paint: [5, 7], carve: [9, 5], open: [2, 5], cast: [0, 2, 4, 7], rain: [7, 5, 4, 2, 0], sun: [0, 2, 4, 5, 7], breeze: [2, 4, 7, 9], spark: [5, 9, 12], thread: [0, 4, 2, 5], lamp: [0, 5, 7], song: [4, 5, 7, 5, 9, 7, 12], bloom: [0, 4, 5, 9, 11], raise: [0, 2, 5, 4, 7, 9], stage: [0, 2, 4, 7, 9, 12, 9, 12, 14, 16], boat: [-5, 0, 2, 4], star: [9, 12, 14, 17], bell: [-5, 2, 0, 4], grant: [2, 4, 5, 7, 9], gather: [7], build: [0, 0, 2, 4], built: [0, 2, 4, 7, 9, 12], level: [0, 4, 7, 9, 12, 14], hall: [-5, -3, 0, 2, 5], won: [0, 2, 4, 5, 7, 9, 12, 14], no: [0, -3], lantern: [4, 9], page: [4, 2],
  // A god of the seasons is on its way.
  gods: [0, 4, 7, 9, 12, 16, 14, 12],
  // Something has been laid on the altar, and the flame leaps up.
  pray: [-10, -5, 0, 2, 5, 7],
  // The great tree outgrows itself, and every good omen has a little tune of its own.
  form: [-10, -5, -3, 0, 2, 4, 5, 7, 9, 12, 14], goldfish: [7, 9, 8, 10, 7, 12], cranes: [9, 11, 10, 12, 11, 14], lotus: [0, 4, 2, 7, 5, 9], cat: [9, 9, 12, 9, 14, 14], turtle: [-10, -8, -5, -3, 0], phoenix: [0, 2, 4, 5, 7, 9, 10, 12, 14, 15], dragon: [-5, -3, 0, -2, 2, 4, 2, 5, 7, 5, 9, 12], islets: [3, 8, 7, 12, 10, 14] } as const
export type Cue = keyof typeof CUES
/** Seconds from note to note in phrases that take their time. */
const PACE: Partial<Record<Cue, number>> = { gods: .3, pray: .24, form: .13, goldfish: .12, cranes: .1, lotus: .2, cat: .11, turtle: .26, islets: .17 }

export class Sounds {
  private mix: SoundMix = { music: 1, air: 1, effects: 1 }
  private beds!: GainNode
  private music!: GainNode
  private actions!: GainNode
  private recording?: AudioBuffer
  private nextSound = 0
  private bell = false
  setMix(mix: SoundMix) {
    this.mix = mix
    if (this.audio) {
      this.beds.gain.value = mix.air
      this.music.gain.value = mix.music
      this.actions.gain.value = mix.effects
    }
  }
  private surroundings(s: Air, t: number) {
    const a = this.audio
    if (!this.recording || !a || !s.moving || !this.mix.air || s.below) return
    const bell = s.bell && !this.bell
    this.bell = !!s.bell
    if (!bell && t < this.nextSound) return
    const type = bell ? 'bell' : s.rain > .22 ? 'rain' : s.nearby
    if (!type) return
    const [offset, duration, level, delay] = {
      chime: [0, 3, .52, 16], mill: [15, 4.7, .33, 8], dock: [20, 4.8, .45, 8],
      steps: [25, 4.6, .17, 6], rain: [30, 4.95, .36, 5], bell: [35, 5, .28, 60]
    }[type]
    const source = a.createBufferSource(), fade = a.createGain()
    source.buffer = this.recording
    fade.gain.setValueAtTime(0, t).linearRampToValueAtTime(level, t + .18).setValueAtTime(level, t + duration - .4).linearRampToValueAtTime(0, t + duration)
    source.connect(fade).connect(this.beds)
    source.onended = () => { source.disconnect(); fade.disconnect() }
    source.start(t, offset, duration)
    this.nextSound = t + (bell ? 5 : delay)
  }
  private audio: AudioContext | null = null; private out!: GainNode; private echo!: DelayNode; private hiss!: AudioBuffer; private river!: GainNode; private rain!: GainNode; private breeze!: BiquadFilterNode; private next = 0; private chirp = 0; private step = 4; private left = 0; private pitch = 0
  /** Follows the sound switch of the site until the returned function is called. */
  attach() { const quit = subscribeChallengeSound(() => { if (gameSoundEnabled()) this.start(); else this.stop() }); return () => { quit(); this.stop() } }
  /** Call from a tap or a key: browsers keep quiet until then. */
  start() {
    if (!gameSoundEnabled()) return
    if (this.audio) { void this.audio.resume().catch(() => {}); return }
    try {
      const Kind = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Kind) return
      const a = this.audio = new Kind(), out = this.out = a.createGain(); out.gain.value = 0; out.gain.linearRampToValueAtTime(.8, a.currentTime + 2.5); out.connect(a.destination)
      this.beds = a.createGain(); this.music = a.createGain(); this.actions = a.createGain()
      for (const bus of [this.beds, this.music, this.actions]) bus.connect(out)
      this.setMix(this.mix)
      if (this.mix.samples && !this.recording) void fetch(this.mix.samples).then(r => r.arrayBuffer()).then(data => a.decodeAudioData(data)).then(buffer => { this.recording = buffer }).catch(() => {})
      this.echo = a.createDelay(1); this.echo.delayTime.value = .34; const back = a.createGain(); back.gain.value = .36; const soft = a.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1900; this.echo.connect(soft); soft.connect(back); back.connect(this.echo); soft.connect(this.music)
      const hiss = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = hiss.getChannelData(0), /* Its end runs over into its beginning, so that the river never stops for a moment. */ over = 6000; let b = 0; for (let i = 0; i < d.length + over; i++) { b = b * .96 + (Math.random() * 2 - 1) * .04; if (i < d.length) d[i] = b * 6 * Math.sqrt(Math.min(1, i / over)); else d[i - d.length] += b * 6 * Math.sqrt(1 - (i - d.length) / over) } this.hiss = hiss
      const bed = (kind: BiquadFilterType, f: number, q: number) => { const s = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain(); s.buffer = hiss; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; filter.type = kind; filter.frequency.value = f; filter.Q.value = q; gain.gain.value = 0; s.connect(filter).connect(gain).connect(this.beds); s.start(); return { gain, filter } }
      const river = bed('bandpass', 620, .5), rain = bed('highpass', 2600, .3); this.river = river.gain; this.breeze = river.filter; this.rain = rain.gain; this.next = a.currentTime + 2; this.chirp = a.currentTime + 3
    } catch { this.audio = null }
  }
  stop() { const a = this.audio; this.audio = null; this.song = null; void a?.close().catch(() => {}) }
  /** What is being sung: when it began, what is still to come, and its own volume. */
  private song: { from: number; beats: Beat[]; out: GainNode } | null = null
  get singing() { return !!this.song }
  /** The song of a god of the seasons. The music box is silent as long as it lasts. */
  sing(god: number, wait = 0) {
    const a = this.audio; if (!a || a.state !== 'running') return; this.hush(); const { beats, long } = songOf(god), out = a.createGain(); out.connect(this.music); this.song = { from: a.currentTime + wait, beats, out }; this.next = Math.max(this.next, a.currentTime + wait + long + 2); this.chirp = Math.max(this.chirp, a.currentTime + wait + long)
  }
  /** Whoever turns away does not go on hearing it. */
  hush() { const a = this.audio, s = this.song; this.song = null; if (!a || !s) return; s.out.gain.setTargetAtTime(0, a.currentTime, .45); setTimeout(() => s.out.disconnect(), 3000); this.next = this.chirp = a.currentTime + 3 }
  /** Only the next moment of a song is made in advance, so that its beginning does not hold up the picture. */
  private follow(t: number) { const s = this.song; if (!s) return; const desk = { a: this.audio!, out: s.out, echo: this.echo, hiss: this.hiss }; while (s.beats.length && s.from + s.beats[0].at < t + .9) { const b = s.beats.shift()!; b.play(desk, Math.max(t + .02, s.from + b.at)) } if (!s.beats.length) this.song = null }
  /** One note of the music box. */
  private note(f: number, at: number, loud: number, long = 1.5, bus = this.music) {
    const a = this.audio!; for (const [k, v, t] of [[1, 1, 1], [3.01, .22, .3], [5.4, .07, .12]] as const) if (f * k < 16_000) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud * v, at + .006); g.gain.exponentialRampToValueAtTime(.0001, at + long * t); o.connect(g); g.connect(bus); if (k === 1 && bus === this.music) g.connect(this.echo); o.start(at); o.stop(at + long * t + .05); o.onended = () => { o.disconnect(); g.disconnect() } }
  }
  /** Plays a phrase. An omen that has grown plays it with a second voice, later with a closing chord; at level 0 it only hums the first notes. */
  play(cue: Cue, level = 1) {
    const a = this.audio; if (!a || a.state !== 'running') return; const steps: readonly number[] = level ? CUES[cue] : CUES[cue].slice(0, 3), pace = PACE[cue] ?? .085, quick = cue === 'gather' || cue === 'tap'; if (cue === 'gather') { this.pitch = a.currentTime - this.left < .8 ? Math.min(9, this.pitch + 1) : 0; if (a.currentTime - this.left < .05) return; this.left = a.currentTime }
    if (cue === 'paint') for (let i = 0; i < 3; i++) this.swish(a.currentTime + .02 + i * .21, i % 2 ? 1500 : 1050, .19, .5)
    if (cue === 'carve') for (let i = 0; i < 4; i++) this.swish(a.currentTime + .02 + i * .15 + (i === 3 ? .06 : 0), 3100 + i * 160, .035, 1.5)
    const late = cue === 'paint' || cue === 'carve' ? .72 : 0
    steps.forEach((s, i) => { const at = a.currentTime + .01 + late + i * pace; this.note(hz(s + (cue === 'gather' ? this.pitch - 5 : 0), 523), at, quick ? .035 : .055, quick ? .5 : 1.3, this.actions); if (level > 1) this.note(hz(s - 5, 523), at, .025, 1.6, this.actions) })
    if (level > 2) for (const down of [0, 2, 5]) this.note(hz(steps[steps.length - 1] - down, 523), a.currentTime + .01 + steps.length * pace + .12, .04, 2.6, this.actions)
  }
  /** Follows the hour and the weather; call it a few times a second. */
  update(s: Air) {
    const a = this.audio; if (!a || a.state !== 'running') return; const t = a.currentTime, to = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, .9)
    to(this.river.gain, (s.winter ? .02 : .05) + s.wind * .05); to(this.breeze.frequency, s.below ? 260 : 520 + s.wind * 500); to(this.rain.gain, s.rain * (s.below ? .02 : .11) * (s.winter ? .15 : 1)); to(this.out.gain, s.moving ? .8 : .45)
    this.surroundings(s, t); this.follow(t); if (!s.moving) { this.next = Math.max(this.next, t + 1); return }
    if (t > this.chirp - .3) {
      if (s.night > .6 && !s.winter && s.rain < .3) { for (let i = 0; i < 4; i++) this.peep(4300 + Math.random() * 160, 4300, this.chirp + i * .062, .03, .006); this.chirp = t + 1 + Math.random() * 2.4 }
      else if (s.night < .3 && s.rain < .3) { const f = 2300 + Math.random() * 1700; for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) this.peep(f * (1 + Math.random() * .2), f * (.8 + Math.random() * .5), this.chirp + i * .13, .08, .009); this.chirp = t + (s.winter ? 7 : 2.5) + Math.random() * 6 } else this.chirp = t + 2
    }
    // The tune wanders up and down the scale and rests between phrases.
    if (t > this.next - .4) {
      const root = s.below ? 196 : s.night > .5 ? 220 : s.winter ? 247 : 262, n = 3 + Math.floor(Math.random() * 5), beat = s.night > .5 ? .52 : .4; let at = this.next
      for (let i = 0; i < n; i++) { this.step = Math.max(0, Math.min(11, this.step + [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)])); this.note(hz(this.step, root), at, .03, 2.4); if (!i || Math.random() < .2) this.note(hz(this.step - 5, root), at, .018, 3); at += beat * (Math.random() < .3 ? 2 : 1) }
      this.next = at + 3 + Math.random() * 6
    }
  }
  /** A stroke of a brush, or, when it is very short, a tap of a chisel. */
  private swish(at: number, f: number, long: number, loud: number) { const a = this.audio!, s = a.createBufferSource(), filter = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.hiss; filter.type = 'bandpass'; filter.Q.value = long < .1 ? 7 : 1.1; filter.frequency.setValueAtTime(f, at); filter.frequency.linearRampToValueAtTime(f * (long < .1 ? .9 : 1.6), at + long); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + long * .3); g.gain.exponentialRampToValueAtTime(.0001, at + long); s.connect(filter).connect(g).connect(this.actions); s.start(at, .5 + Math.random()); s.stop(at + long + .02) }
  private peep(from: number, to: number, at: number, long: number, loud: number) { const a = this.audio!, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + long * .3); g.gain.exponentialRampToValueAtTime(.0001, at + long); o.connect(g).connect(this.beds); o.start(at); o.stop(at + long + .02); o.onended = () => { o.disconnect(); g.disconnect() } }
  sleep(on: boolean) { const a = this.audio; if (a) void (on ? a.suspend() : a.resume()).catch(() => {}) }
}
