// Plays synthesized cues: a handful of layered tones and filtered noise each, through one bus with a little echo and a
// limiter, placed left and right, with the unimportant ones giving way when too much goes on.
interface Shape {
  /** Seconds until full strength, and the share of its length a layer stays there before it dies away. */
  rise?: number; hold?: number
  /** A tremble: how often per second and how deep, 0 to 1. Fast ones growl. */
  shake?: readonly [hz: number, depth: number]
  /** Lowpass over a tone, to take the edge off a sawtooth. */
  cut?: number
}
export interface Layer extends Shape { wave: OscillatorType | BiquadFilterType; noise: boolean; from: number; to: number; q: number; s: number; g: number; at: number }
export const tone = (wave: OscillatorType, from: number, to: number, s: number, g: number, at = 0, shape: Shape = {}): Layer => ({ wave, noise: false, from, to, q: 0, s, g, at, ...shape })
export const air = (wave: BiquadFilterType, from: number, to: number, q: number, s: number, g: number, at = 0, shape: Shape = {}): Layer => ({ wave, noise: true, from, to, q, s, g, at, ...shape })
export interface Cue {
  layers: readonly Layer[]
  /** 3 is always heard, 0 is the first to go when it gets crowded. */
  rank: 0 | 1 | 2 | 3
  /** The same cue again only after so many seconds. */
  gap: number
  /** Share sent to the echo. */
  echo: number
  /** Brings it to the loudness meant for it; measured, because filtered noise is far quieter than its gain says. */
  trim: number
  /** How far its pitch strays from one time to the next. */
  stray: number
}
/** A texture that runs for ever: bands of noise, each swelling and fading at its own pace. */
export type Bed = readonly (readonly [type: BiquadFilterType, hz: number, q: number, gain: number, beat: number, depth: number])[]
export interface Place { pan: number; gain: number }
export const HERE: Place = { pan: 0, gain: 1 }
/** Left and right follow the screen; what lies outside a zoomed view is heard from further away. */
export function placeOn(sx: number, sy: number, width: number, height: number): Place {
  const u = sx / width * 2 - 1, v = sy / height * 2 - 1, off = Math.max(0, Math.abs(u) - 1, Math.abs(v) - 1)
  return { pan: Math.max(-1, Math.min(1, u)) * .65, gain: 1 / (1 + off * 2.2) }
}
/** The same for somebody in the middle of it: `dx` and `dy` lead from the ear to the sound, `yaw` is where one looks, 0 towards the top of the field. */
export function placeAround(dx: number, dy: number, yaw: number): Place {
  const d = Math.hypot(dx, dy)
  return { pan: (dx * Math.cos(yaw) + dy * Math.sin(yaw)) / Math.max(12, d) * .75, gain: Math.max(.1, 1 / (1 + (d / 48) ** 2)) }
}
/** Voices at once before cues of each rank are turned away. */
const ROOM = [30, 48, 74, 150] as const

/** Plays cues on any audio clock, the speakers' or an offline one. */
export class Orchestra<Name extends string> {
  private readonly bus: GainNode; private readonly send: GainNode; private readonly limiter: DynamicsCompressorNode; private readonly ceiling: WaveShaperNode; private readonly master: GainNode
  private readonly hiss: AudioBuffer
  private readonly last = new Map<Name, number>()
  private readonly ends: number[] = []
  private readonly beds = new Map<string, { gain: GainNode; pan: StereoPannerNode | null; stop: () => void }>()
  constructor(readonly audio: BaseAudioContext, readonly out: AudioNode, private readonly book: Record<Name, Cue>, loudness = .7) {
    this.bus = audio.createGain(); this.send = audio.createGain(); this.limiter = audio.createDynamicsCompressor(); this.ceiling = audio.createWaveShaper(); this.master = audio.createGain()
    // The other games play single short tones; the battle should not jump out at whoever comes from them.
    this.master.gain.value = loudness
    // Transients slip past the limiter; they are rounded off instead of clipping.
    this.ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < .5 ? a : .5 + .38 * Math.tanh((a - .5) / .38)) })
    const { threshold, ratio, knee, attack, release } = this.limiter
    threshold.value = -15; ratio.value = 7; knee.value = 10; attack.value = .003; release.value = .22
    this.hiss = this.noise(2, () => 1)
    const echo = audio.createConvolver(), damp = audio.createBiquadFilter()
    echo.buffer = this.noise(1.7, t => (1 - t) ** 3 * .5); damp.type = 'lowpass'; damp.frequency.value = 3000
    this.bus.connect(this.limiter); this.send.connect(echo).connect(damp).connect(this.limiter); this.limiter.connect(this.ceiling).connect(this.master).connect(this.out)
  }
  private noise(seconds: number, shape: (t: number) => number) {
    const n = Math.ceil(this.audio.sampleRate * seconds), buffer = this.audio.createBuffer(1, n, this.audio.sampleRate), data = buffer.getChannelData(0)
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * shape(i / n)
    return buffer
  }
  /** Voices sounding or booked at a moment. */
  voices(now = this.audio.currentTime) {
    for (let i = this.ends.length - 1; i >= 0; i--) if (this.ends[i] <= now) this.ends.splice(i, 1)
    return this.ends.length
  }
  /** Returns whether it was let through. `pace` shortens the pauses inside a cue when the battle runs faster. */
  play(name: Name, { pan, gain }: Place = HERE, pace = 1, when = this.audio.currentTime) {
    const { audio } = this, { layers, rank, gap, echo, trim, stray } = this.book[name], last = this.last.get(name)
    if (last !== undefined && when - last < gap || this.voices(when) + layers.length > ROOM[rank] || gain < .03) return false
    this.last.set(name, when)
    // Never twice quite the same.
    const pitch = 2 ** ((Math.random() * 2 - 1) * stray * 1.44), level = audio.createGain(), wet = audio.createGain(), side = audio.createStereoPanner?.()
    level.gain.value = gain * trim * (rank === 3 ? 1 : .88 + Math.random() * .24); wet.gain.value = echo
    if (side) { side.pan.value = pan; level.connect(side).connect(this.bus); side.connect(wet) } else { level.connect(this.bus); level.connect(wet) }
    wet.connect(this.send)
    let left = layers.length
    for (const layer of layers) this.voice(layer, level, when + layer.at / pace, pitch, () => { if (!--left) { level.disconnect(); side?.disconnect(); wet.disconnect() } })
    return true
  }
  private voice({ wave, noise, from, to, q, s, g, rise = .006, hold = 0, shake, cut }: Layer, into: AudioNode, at: number, pitch: number, done: () => void) {
    const { audio } = this, envelope = audio.createGain(), chain: AudioNode[] = [envelope], end = at + s
    const swing = (p: AudioParam) => { p.setValueAtTime(from * pitch, at); p.exponentialRampToValueAtTime(to * pitch, end) }
    let source: AudioScheduledSourceNode, tail: AudioNode
    if (noise) {
      const player = audio.createBufferSource(), filter = audio.createBiquadFilter()
      player.buffer = this.hiss; player.loop = true; filter.type = wave as BiquadFilterType; filter.Q.value = q; swing(filter.frequency)
      player.start(at, Math.random() * 1.9); source = player; tail = player.connect(filter); chain.push(filter)
    } else {
      const oscillator = audio.createOscillator()
      oscillator.type = wave as OscillatorType; swing(oscillator.frequency); oscillator.start(at); source = oscillator; tail = oscillator
      if (cut) { const filter = audio.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cut; tail = tail.connect(filter); chain.push(filter) }
    }
    const { gain } = envelope, top = at + Math.min(rise, s * .9)
    // Silent until it starts: left at 1, a gain lets the very first sample through as a click.
    gain.value = 0; gain.setValueAtTime(.0001, at); gain.exponentialRampToValueAtTime(g, top)
    if (hold) gain.setValueAtTime(g, Math.max(top, at + s * hold))
    gain.exponentialRampToValueAtTime(.0001, end)
    tail.connect(envelope)
    let last: AudioNode = envelope, tremor: OscillatorNode | null = null
    if (shake) {
      const beat = audio.createGain(), depth = audio.createGain()
      tremor = audio.createOscillator(); tremor.frequency.value = shake[0]; depth.gain.value = shake[1] / 2; beat.gain.value = 1 - shake[1] / 2
      tremor.connect(depth).connect(beat.gain); tremor.start(at); tremor.stop(end); last = envelope.connect(beat); chain.push(beat, depth)
    }
    last.connect(into); source.stop(end); this.ends.push(end)
    source.onended = () => { source.disconnect(); tremor?.disconnect(); for (const node of chain) node.disconnect(); done() }
  }
  /** Keeps a texture running at a level; 0 is silence. */
  murmur(name: string, bed: Bed, level: number, pan = 0, when = this.audio.currentTime) {
    const { audio } = this
    let one = this.beds.get(name)
    if (!one) {
      if (!level) return
      const gain = audio.createGain(), stops: AudioScheduledSourceNode[] = [], side = audio.createStereoPanner?.() ?? null
      gain.gain.value = 0
      bed.forEach(([type, hz, q, g, beat, depth], n) => {
        const player = audio.createBufferSource(), filter = audio.createBiquadFilter(), part = audio.createGain(), slow = audio.createOscillator(), swell = audio.createGain()
        player.buffer = this.hiss; player.loop = true; player.playbackRate.value = .8 + n * .17; filter.type = type; filter.frequency.value = hz; filter.Q.value = q; part.gain.value = g
        slow.frequency.value = beat; swell.gain.value = g * depth; slow.connect(swell).connect(part.gain)
        player.connect(filter).connect(part).connect(gain); player.start(when, n * .31); slow.start(when); stops.push(player, slow)
      })
      if (side) gain.connect(side).connect(this.bus); else gain.connect(this.bus)
      this.beds.set(name, one = { gain, pan: side, stop: () => { for (const s of stops) { s.stop(); s.disconnect() } gain.disconnect(); side?.disconnect() } })
    }
    one.gain.gain.setTargetAtTime(level, when, level ? .35 : .16)
    one.pan?.pan.setTargetAtTime(pan, when, .5)
  }
  /** Ends everything that runs on by itself. */
  still() { for (const { stop } of this.beds.values()) stop(); this.beds.clear() }
  dispose() { this.still(); for (const node of [this.bus, this.send, this.limiter, this.ceiling, this.master]) node.disconnect() }
}
