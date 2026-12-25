// Short synthesized sounds keep the games playable offline without audio downloads.
type Voice = [wave: OscillatorType | 'noise', fromHz: number, toHz: number, seconds: number, gain: number, delay?: number]
const glass = (hz: number): Voice[] => [['sine', hz, hz, .75, .055], ['sine', hz * 2.76, hz * 2.75, .3, .019], ['triangle', hz * 2, hz * 2, .12, .016]]
const sounds = {
  walk: [['triangle', 146, 78, .055, .045]],
  push: [['noise', 1400, 450, .14, .095], ['triangle', 155, 65, .12, .075, .025]],
  blocked: [['triangle', 112, 53, .10, .10]],
  undo: [['sine', 440, 280, .12, .065]],
  stuck: [['noise', 1050, 160, .13, .09], ['triangle', 156, 92, .13, .08], ['triangle', 105, 61, .14, .075, .14]],
  park: [['triangle', 160, 75, .08, .07], ['sine', 740, 740, .13, .07, .035], ['sine', 988, 988, .16, .065, .105]],
  win: [523, 659, 784, 1047].map((hz, i): Voice => ['sine', hz, hz, .20, .07, i * .09]),
  lose: [392, 330, 262].map((hz, i): Voice => ['sine', hz, hz, .22, .065, i * .15]),
  pick: [['sine', 660, 1050, .12, .065]],
  jump: [['triangle', 240, 580, .13, .065]],
  slide: [['noise', 2200, 520, .12, .085]],
  dodge: [['triangle', 390, 235, .075, .055]],
  towerMove: [['triangle', 105, 85, .06, .052], ['noise', 510, 240, .05, .05, .065]],
  pulse: [['triangle', 780, 130, .095, .075]],
  frost: [['noise', 2600, 660, .17, .09], ['sine', 1120, 740, .18, .05]],
  burst: [['noise', 1400, 115, .22, .12], ['sine', 122, 40, .23, .11]],
  arc: [['sawtooth', 760, 270, .07, .04], ['square', 530, 980, .075, .025, .075]],
  prism: [['sine', 380, 970, .10, .065], ['triangle', 1120, 360, .16, .058, .08]],
  build: [['noise', 1300, 210, .065, .09], ['sine', 330, 330, .1, .065, .035], ['sine', 495, 495, .15, .065, .12]],
  upgrade: [392, 523, 784].map((hz, i): Voice => ['sine', hz, hz, .18, .07, i * .075]),
  intercept: [['noise', 2200, 170, .115, .085], ['sine', 290, 105, .1, .07]],
  leak: [['triangle', 510, 330, .15, .09], ['triangle', 405, 215, .17, .075, .14]],
  shoot: [['triangle', 780, 130, .095, .075], ['noise', 1350, 290, .075, .04]],
  scan: [['sine', 540, 890, .10, .06], ['sine', 940, 740, .09, .045, .10]],
  activate: [['noise', 1500, 500, .043, .06], ['triangle', 350, 535, .085, .055]],
  action: [['triangle', 400, 315, .065, .05]],
  guard: [['sine', 310, 440, .14, .065]],
  hit: [['noise', 1300, 160, .15, .12], ['triangle', 162, 55, .16, .09]],
  boom: [['noise', 900, 55, .4, .15], ['sine', 92, 34, .42, .13]],
  zap: [['sawtooth', 1500, 320, .09, .04], ['noise', 4200, 900, .08, .05]],
  roar: [['sawtooth', 118, 52, .65, .06], ['noise', 620, 110, .6, .08], ['triangle', 84, 60, .5, .07, .08]],
  coin: [['sine', 988, 1318, .08, .045], ['sine', 1318, 1760, .1, .04, .06]],
  slash: [['noise', 3400, 650, .1, .07]],
  drum: [['sine', 132, 48, .3, .13], ['noise', 620, 90, .12, .06], ['sine', 132, 50, .34, .12, .17], ['noise', 620, 90, .12, .05, .17]],
  horn: [['triangle', 220, 233, .32, .07], ['triangle', 330, 349, .42, .06, .26]],
  // Struck glass in four pitches, for a tune that is told by ear; bronze; water; steam.
  chime1: glass(523), chime2: glass(659), chime3: glass(784), chime4: glass(1047),
  bell: [['sine', 196, 195, 1.5, .062], ['sine', 392, 390, 1.1, .04], ['sine', 470, 468, .8, .028], ['sine', 588, 586, .6, .023], ['triangle', 1176, 1170, .2, .022]],
  splash: [['noise', 2600, 320, .5, .12], ['noise', 900, 130, .7, .085, .09]],
  steam: [['noise', 4600, 2100, .55, .06]],
} satisfies Record<string, Voice[]>

export type GameSoundCue = keyof typeof sounds
const game = typeof document !== 'undefined' ? document.documentElement.dataset.game : undefined
const independent = game === 'horde-rush' || game === 'dragon-claw' || game === 'firefly-glen'
const key = independent ? game + ':' + (location.protocol === 'file:' ? 'offline' : 'web') + ':sound' : 'pixel-repair-lab:challenge-sound'
const oldKey = 'pixel-repair-lab:warehouse-sound'
const gameKey = 'pixel-repair-lab:game-sound'
function readEnabled(fallback = true) {
  if (independent) {
    try { return localStorage.getItem(key) !== 'off' } catch { return fallback }
  }
  try { return (localStorage.getItem(key) ?? localStorage.getItem(gameKey) ?? localStorage.getItem(oldKey)) !== 'off' } catch { return fallback }
}
let enabled = readEnabled()
let context: AudioContext | undefined
let output: GainNode | undefined
let volume = 1
export function setGameEffectsVolume(value: number) {
  volume = Math.max(0, Math.min(1, value))
  if (output) output.gain.value = volume
}
let noise: AudioBuffer | undefined
let resuming: Promise<void> | undefined
const lastPlayed = new Map<GameSoundCue, number>()
const activeVoices = new Set<AudioScheduledSourceNode>()
const cooldowns: Partial<Record<GameSoundCue, number>> = { walk: .075, towerMove: .25, shoot: .09, hit: .09, intercept: .12, leak: .18, blocked: .10,
  boom: .12, zap: .1, coin: .07, slash: .08, roar: .8, horn: .6, splash: .3, steam: .2, bell: .4 }
const listeners = new Set<() => void>()
const activationEvents = ['pointerup', 'touchend', 'keydown', 'click']
export const gameSoundEnabled = () => enabled

function arm() {
  if (!enabled || document.hidden) return
  try {
    if (!context) {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      context = new Audio()
    }
    if (!output) {
      output = context.createGain()
      output.gain.value = volume
      output.connect(context.destination)
    }
    if (context.state !== 'running' && !resuming) {
      const audio = context
      resuming = audio.resume().catch(() => {}).finally(() => { if (context === audio) resuming = undefined })
    }
  } catch { /* The visual feedback also works on devices without audio. */ }
}

function releaseAudio() {
  silence()
  output?.disconnect()
  output = undefined
  void context?.close().catch(() => {})
  context = undefined
  noise = undefined
  resuming = undefined
}

function silence() {
  for (const source of activeVoices) {
    try { source.stop() } catch { /* The voice already ended. */ }
  }
  activeVoices.clear()
  lastPlayed.clear()
}

function onVisibility() {
  if (document.hidden) silence()
}

function setEnabled(next: boolean) {
  enabled = next
  if (!enabled) releaseAudio()
  for (const update of listeners) update()
}

export function toggleChallengeSound() {
  setEnabled(!enabled)
  try { localStorage.setItem(key, enabled ? 'on' : 'off') } catch { /* This visit still uses the setting. */ }
  if (enabled) { arm(); playGameSound('pick') }
}

function syncPreference(event: StorageEvent) {
  if (!event.key || event.key === key || event.key === gameKey || event.key === oldKey) setEnabled(readEnabled(enabled))
}

export function subscribeChallengeSound(update: () => void) {
  if (!listeners.size) {
    setEnabled(readEnabled(enabled))
    window.addEventListener('storage', syncPreference)
    document.addEventListener('visibilitychange', onVisibility)
    for (const name of activationEvents) window.addEventListener(name, arm, true)
  }
  listeners.add(update)
  return () => {
    listeners.delete(update)
    if (!listeners.size) {
      window.removeEventListener('storage', syncPreference)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const name of activationEvents) window.removeEventListener(name, arm, true)
      // The fullscreen toolbar can replace the inline control in the same commit.
      queueMicrotask(() => { if (!listeners.size) releaseAudio() })
    }
  }
}

/** The shared output, for a game that mixes its own sounds; null while muted, hidden or before the first press. */
export function gameAudio(): { audio: AudioContext; output: GainNode } | null {
  return enabled && context?.state === 'running' && output && !document.hidden ? { audio: context, output } : null
}

/** Runs now, or as soon as the press that wakes the sound has taken effect. */
export function whenAudible(run: () => void) {
  const asked = performance.now()
  if (context?.state === 'running') run()
  else if (resuming) void resuming.then(() => { if (performance.now() - asked < 400) run() })
}

function playVoice(audio: AudioContext, bus: GainNode, [wave, from, to, duration, volume, delay = 0]: Voice) {
  const at = audio.currentTime + delay
  const envelope = audio.createGain()
  envelope.gain.setValueAtTime(.0001, at)
  envelope.gain.exponentialRampToValueAtTime(volume, at + .008)
  envelope.gain.exponentialRampToValueAtTime(.0001, at + duration)
  envelope.connect(bus)
  let source: AudioBufferSourceNode | OscillatorNode
  let filter: BiquadFilterNode | undefined
  if (wave === 'noise') {
    if (!noise) {
      noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .3), audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    source = audio.createBufferSource()
    source.buffer = noise
    source.loop = true // Booms and roars outlast the sample.
    filter = audio.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(from, at)
    filter.frequency.exponentialRampToValueAtTime(to, at + duration)
    source.connect(filter).connect(envelope)
  } else {
    source = audio.createOscillator()
    source.type = wave
    source.frequency.setValueAtTime(from, at)
    source.frequency.exponentialRampToValueAtTime(to, at + duration)
    source.connect(envelope)
  }
  activeVoices.add(source)
  source.onended = () => { source.onended = null; activeVoices.delete(source); source.disconnect(); filter?.disconnect(); envelope.disconnect() }
  source.start(at)
  source.stop(at + duration)
}

export function playGameSound(cue: GameSoundCue | undefined) {
  if (!cue || !enabled || !context || !output || document.hidden) return
  const audio = context, bus = output
  const voices = sounds[cue]
  const requestedAt = performance.now()
  const play = () => {
    if (!enabled || output !== bus || document.hidden || audio.state !== 'running' || performance.now() - requestedAt > 200) return
    const last = lastPlayed.get(cue)
    if (last !== undefined && audio.currentTime - last < (cooldowns[cue] ?? .045)) return
    if (activeVoices.size >= 20 && cue !== 'win' && cue !== 'lose') return
    lastPlayed.set(cue, audio.currentTime)
    for (const voice of voices) playVoice(audio, bus, voice)
  }
  if (audio.state === 'running') play()
  else if (resuming) void resuming.then(play)
}
