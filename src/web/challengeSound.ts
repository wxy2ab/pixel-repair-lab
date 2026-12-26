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
  // Heroes and monsters of Hero Towers: hooves, wing beats, a choir, a gate between stars, breaking ice, a thread that is plucked,
  // earth that opens, feet that jump aside, a call to do so.
  hooves: [0, .09, .2, .31, .4, .51, .62].flatMap((at, i): Voice[] => [['triangle', i % 2 ? 118 : 96, 46, .1, .1, at], ['noise', 760, 170, .06, .055, at]]),
  wings: [0, .19, .38].flatMap((at): Voice[] => [['noise', 420, 1350, .1, .07, at], ['noise', 1100, 240, .12, .06, at + .09]]),
  choir: [392, 494, 587, 784].map((hz, i): Voice => ['sine', hz, hz * 1.003, 1 - i * .12, .042 - i * .006, i * .07]),
  portal: [['sine', 170, 690, .42, .06], ['triangle', 340, 1240, .36, .03, .05], ['sine', 1480, 1120, .3, .022, .26]],
  shatter: [['noise', 6200, 1500, .16, .09], ['sine', 2350, 2100, .12, .03], ['sine', 3120, 2800, .16, .024, .05], ['sine', 1760, 1500, .14, .026, .1]],
  pluck: [['triangle', 880, 858, .16, .05], ['triangle', 1320, 1290, .2, .032, .045]],
  grave: [['sine', 92, 61, .6, .1], ['noise', 340, 1150, .42, .035, .05], ['triangle', 233, 196, .5, .03, .16]],
  scatter: [['noise', 1900, 620, .07, .055], ['noise', 1500, 480, .08, .05, .075], ['triangle', 210, 140, .06, .03, .08]],
  shout: [['sawtooth', 262, 214, .08, .032], ['sawtooth', 330, 236, .13, .036, .1], ['noise', 1500, 900, .1, .022, .1]],
  // What the newcomers get up to: a fuse, a shell that claps shut, a mouthful, something soft that parts, a hammer on iron, a swarm,
  // a purse that runs away, an hourglass turned over, a crowd that hits the ground.
  hiss: [['noise', 5200, 3100, .42, .05], ['noise', 2600, 1900, .3, .025, .1]],
  snap: [['noise', 2600, 700, .05, .08], ['triangle', 430, 150, .07, .07, .015]],
  gulp: [['sine', 330, 95, .13, .085], ['sine', 120, 250, .09, .05, .12]],
  squelch: [['noise', 800, 180, .12, .07], ['sine', 260, 90, .14, .06], ['sine', 180, 340, .08, .04, .1]],
  rivet: [['triangle', 1480, 1390, .12, .045], ['triangle', 2210, 2100, .07, .03], ['noise', 3600, 1300, .035, .07]],
  buzz: [['sawtooth', 196, 208, .42, .026], ['sawtooth', 233, 221, .4, .022, .03]],
  thief: [['sine', 1760, 1318, .07, .045], ['sine', 1318, 988, .08, .04, .06], ['noise', 2400, 800, .09, .04, .02]],
  rewind: [['sine', 330, 990, .3, .04], ['triangle', 990, 330, .22, .03, .26]],
  thud: [['sine', 104, 42, .2, .1], ['noise', 520, 120, .16, .08], ['sine', 88, 40, .18, .07, .11], ['noise', 460, 110, .14, .055, .12]],
} satisfies Record<string, Voice[]>

export type GameSoundCue = keyof typeof sounds
const game = typeof document !== 'undefined' ? document.documentElement.dataset.game : undefined
const independent = game === 'horde-rush' || game === 'dragon-claw' || game === 'star-claw' || game === 'firefly-glen'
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
  boom: .12, zap: .1, coin: .07, slash: .08, roar: .8, horn: .6, splash: .3, steam: .2, bell: .4,
  hooves: .5, wings: .35, choir: .5, portal: .22, shatter: .08, pluck: .1, grave: .18, scatter: .3, shout: .7,
  hiss: .4, snap: .12, gulp: .25, squelch: .16, rivet: .14, buzz: .6, thief: .15, rewind: .3, thud: .35 }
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
