// The noise of the battlefield: the rumble of thousands of feet under everything else, and short bursts for clashes, shots
// and blasts. All of it is synthesized, and it follows the shared sound switch of the games.
import { gameSoundEnabled } from '../../challengeSound'
import { clamp } from './rng'

type Wave = OscillatorType | 'noise'
type Voice = [wave: Wave, from: number, to: number, seconds: number, gain: number, delay?: number]
const VOICES = {
  clash: [['noise', 2600, 700, .05, .05], ['triangle', 1500, 900, .05, .016]],
  thud: [['noise', 900, 140, .12, .1], ['sine', 120, 52, .16, .12]],
  arrow: [['noise', 4200, 1200, .09, .045]],
  heavy: [['noise', 3000, 500, .13, .06], ['triangle', 420, 120, .1, .03]],
  bolt: [['sawtooth', 1500, 260, .1, .022], ['noise', 5200, 1500, .09, .04]],
  gun: [['noise', 1100, 90, .26, .16], ['sine', 128, 38, .28, .17]],
  boom: [['noise', 800, 45, .5, .2], ['sine', 88, 28, .5, .22]],
  flame: [['noise', 900, 420, .3, .035]],
  frost: [['noise', 5200, 1800, .26, .045], ['sine', 1700, 900, .2, .012]],
  light: [['sine', 760, 1180, .16, .028], ['sine', 1520, 1900, .12, .014, .03]],
  smash: [['noise', 1900, 220, .22, .14], ['triangle', 210, 70, .18, .09]],
  slam: [['noise', 1300, 80, .24, .2], ['sine', 104, 34, .32, .24]],
  stomp: [['noise', 700, 38, .55, .26], ['sine', 74, 23, .62, .32], ['noise', 2200, 300, .14, .06, .02]],
  swing: [['noise', 2600, 420, .2, .08], ['sine', 150, 60, .14, .08, .05]],
  whoosh: [['noise', 420, 2200, .32, .05]],
  drum: [['sine', 128, 58, .2, .15], ['noise', 420, 120, .09, .05], ['sine', 128, 58, .16, .1, .17]],
  grave: [['sawtooth', 210, 92, .5, .018], ['noise', 700, 180, .5, .05]],
  hack: [['noise', 1500, 340, .06, .07], ['triangle', 230, 105, .07, .06]],
  glass: [['noise', 6200, 1400, .3, .07], ['sine', 2300, 1250, .26, .03], ['sine', 3100, 1700, .22, .02, .05]],
  roar: [['sawtooth', 96, 44, .7, .045], ['noise', 520, 90, .7, .07]],
} satisfies Record<string, Voice[]>
export type Noise = keyof typeof VOICES
/** Shortest pause between two of the same sound. */
const REST: Partial<Record<Noise, number>> = { slam: .16, hack: .12, clash: .055, arrow: .09, heavy: .12, bolt: .11, flame: .24, thud: .09, boom: .1, gun: .1, roar: 1.6, stomp: .16, swing: .14, whoosh: .16, drum: .7, grave: .5, light: .12, frost: .2 }

export class Din {
  private audio?: AudioContext
  private out?: GainNode
  private feet?: GainNode
  private wind?: GainNode
  private hiss?: AudioBuffer
  private last = new Map<string, number>()
  private busy = 0

  /** Browsers only let sound start from a tap or a key. */
  wake() {
    if (!gameSoundEnabled() || this.audio) { if (this.audio?.state === 'suspended' && gameSoundEnabled()) void this.audio.resume().catch(() => {}); return }
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      const a = this.audio = new Audio(), out = this.out = a.createGain()
      out.gain.value = .9
      out.connect(a.destination)
      const rate = a.sampleRate, hiss = this.hiss = a.createBuffer(1, rate, rate), h = hiss.getChannelData(0)
      for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1
      this.feet = this.loop(tramp(a), 1200)
      this.wind = this.loop(hiss, 700)
      void a.resume().catch(() => {})
    } catch { this.audio = undefined }
  }
  private loop(buffer: AudioBuffer, cut: number) {
    const a = this.audio!, source = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain()
    source.buffer = buffer; source.loop = true
    filter.type = 'lowpass'; filter.frequency.value = cut
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(this.out!)
    source.start()
    return gain
  }
  /** `ground` and `air` are how many runners are on the screen; nothing is heard while the battle stands still. */
  frame(running: boolean, ground: number, air: number) {
    const a = this.audio
    if (!a) return
    const on = running && gameSoundEnabled() && !document.hidden
    if (!on && a.state === 'running') { this.feet!.gain.value = this.wind!.gain.value = 0; void a.suspend().catch(() => {}); return }
    if (on && a.state === 'suspended') void a.resume().catch(() => {})
    if (!on) return
    this.feet!.gain.setTargetAtTime(.62 * clamp(ground / 700, 0, 1) ** .6, a.currentTime, .25)
    this.wind!.gain.setTargetAtTime(.02 * clamp(air / 120, 0, 1), a.currentTime, .4)
  }
  play(noise: Noise, loud = 1) {
    const a = this.audio
    if (!a || a.state !== 'running' || !gameSoundEnabled() || loud < .06) return
    const last = this.last.get(noise)
    if (last !== undefined && a.currentTime - last < (REST[noise] ?? .06) || this.busy > 26) return
    this.last.set(noise, a.currentTime)
    const pitch = .88 + Math.random() * .24
    for (const [wave, from, to, seconds, gain, delay = 0] of VOICES[noise] as Voice[]) {
      const at = a.currentTime + delay, env = a.createGain(), end = at + seconds
      env.gain.setValueAtTime(.0001, at)
      env.gain.exponentialRampToValueAtTime(gain * loud, at + Math.min(.012, seconds * .2))
      env.gain.exponentialRampToValueAtTime(.0001, end)
      env.connect(this.out!)
      let source: AudioScheduledSourceNode
      if (wave === 'noise') {
        const s = a.createBufferSource(), f = a.createBiquadFilter()
        s.buffer = this.hiss!; s.loop = true
        f.type = 'lowpass'
        f.frequency.setValueAtTime(from * pitch, at)
        f.frequency.exponentialRampToValueAtTime(to * pitch, end)
        s.connect(f).connect(env)
        source = s
      } else {
        const o = a.createOscillator()
        o.type = wave
        o.frequency.setValueAtTime(from * pitch, at)
        o.frequency.exponentialRampToValueAtTime(to * pitch, end)
        o.connect(env)
        source = o
      }
      this.busy++
      source.onended = () => { this.busy--; env.disconnect() }
      if (source instanceof AudioBufferSourceNode) source.start(at, Math.random() * .5)
      else source.start(at)
      source.stop(end + .02)
    }
  }
  dispose() { void this.audio?.close().catch(() => {}); this.audio = undefined }
}

/** Four seconds of footfalls, no two alike, that run on without a seam. */
function tramp(a: AudioContext) {
  const rate = Math.min(24000, a.sampleRate), n = rate * 4, buffer = a.createBuffer(1, n, rate), d = buffer.getChannelData(0)
  for (let k = 0; k < 340; k++) {
    const at = Math.floor(Math.random() * n), f = 48 + Math.random() * 70, loud = .05 + Math.random() ** 3 * .2, long = rate * (.05 + Math.random() * .06), grit = Math.random() * .5
    for (let i = 0; i < long * 3; i++) {
      const fade = Math.exp(-i / long * 2.6) * Math.min(1, i / 60)
      d[(at + i) % n] += loud * fade * (Math.sin(i / rate * f * 6.2832) + (Math.random() - .5) * grit * Math.exp(-i / long * 5))
    }
  }
  return buffer
}
