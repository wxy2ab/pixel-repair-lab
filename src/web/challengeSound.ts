import type { ArenaEvent } from '../shared/advanced'
import type { GridSnapshot, Warehouse } from '../shared/types'
import { warehousePushDestination } from '../shared/warehouse'

// Short synthesized sounds keep the games playable offline without audio downloads.
type Voice = [wave: OscillatorType | 'noise', fromHz: number, toHz: number, seconds: number, gain: number, delay?: number]
const sounds = {
  step: [['triangle', 146, 78, .055, .045]],
  push: [['noise', 1400, 450, .14, .095], ['triangle', 155, 65, .12, .075, .025]],
  blocked: [['triangle', 112, 53, .10, .10]],
  undo: [['sine', 440, 280, .12, .065]],
  arrival: [['triangle', 160, 75, .08, .07], ['sine', 740, 740, .13, .07, .035], ['sine', 988, 988, .16, .065, .105]],
  complete: [523, 659, 784, 1047].map((hz, i): Voice => ['sine', hz, hz, .20, .07, i * .09]),
  pickup: [['sine', 660, 1050, .12, .065]],
  jump: [['triangle', 240, 580, .13, .065]],
  slide: [['noise', 2200, 520, .12, .085]],
  shift: [['triangle', 390, 235, .075, .055]],
  pulse: [['triangle', 780, 130, .095, .075]],
  guard: [['sine', 310, 440, .14, .065]],
  hit: [['noise', 1300, 160, .15, .12], ['triangle', 162, 55, .16, .09]],
} satisfies Record<string, Voice[]>

export type ChallengeCue = keyof typeof sounds
const key = 'pixel-repair-lab:challenge-sound'
const oldKey = 'pixel-repair-lab:warehouse-sound'
function readEnabled(fallback = true) {
  try { return (localStorage.getItem(key) ?? localStorage.getItem(oldKey)) !== 'off' } catch { return fallback }
}
let enabled = readEnabled()
let context: AudioContext | undefined
let output: GainNode | undefined
let noise: AudioBuffer | undefined
let resuming: Promise<void> | undefined
let lastCue: ChallengeCue | undefined
let lastAt = -1
const listeners = new Set<() => void>()
const activationEvents = ['pointerup', 'touchend', 'keydown', 'click']
export const challengeSoundEnabled = () => enabled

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
      output.connect(context.destination)
    }
    if (context.state !== 'running' && !resuming) {
      const audio = context
      resuming = audio.resume().catch(() => {}).finally(() => { if (context === audio) resuming = undefined })
    }
  } catch { /* The visual feedback also works on devices without audio. */ }
}

function releaseAudio() {
  output?.disconnect()
  output = undefined
  void context?.close().catch(() => {})
  context = undefined
  noise = undefined
  resuming = undefined
  lastCue = undefined
}

function setEnabled(next: boolean) {
  enabled = next
  if (!enabled) releaseAudio()
  for (const update of listeners) update()
}

export function toggleChallengeSound() {
  setEnabled(!enabled)
  try { localStorage.setItem(key, enabled ? 'on' : 'off') } catch { /* This visit still uses the setting. */ }
  if (enabled) { arm(); playChallengeSound('pickup') }
}

function syncPreference(event: StorageEvent) {
  if (!event.key || event.key === key || event.key === oldKey) setEnabled(readEnabled(enabled))
}

export function subscribeChallengeSound(update: () => void) {
  if (!listeners.size) {
    setEnabled(readEnabled(enabled))
    window.addEventListener('storage', syncPreference)
    for (const name of activationEvents) window.addEventListener(name, arm, true)
  }
  listeners.add(update)
  return () => {
    listeners.delete(update)
    if (!listeners.size) {
      window.removeEventListener('storage', syncPreference)
      for (const name of activationEvents) window.removeEventListener(name, arm, true)
      // The fullscreen toolbar can replace the inline control in the same commit.
      queueMicrotask(() => { if (!listeners.size) releaseAudio() })
    }
  }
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
      noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .2), audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    source = audio.createBufferSource()
    source.buffer = noise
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
  source.onended = () => { source.disconnect(); filter?.disconnect(); envelope.disconnect() }
  source.start(at)
  source.stop(at + duration)
}

export function playChallengeSound(cue: ChallengeCue | undefined) {
  if (!cue || !enabled || !context || !output || document.hidden) return
  const audio = context, bus = output
  const voices = sounds[cue]
  const requestedAt = performance.now()
  function play() {
    if (!enabled || output !== bus || document.hidden || audio.state !== 'running' || performance.now() - requestedAt > 200) return
    if (lastCue === cue && audio.currentTime - lastAt < .06) return
    lastCue = cue
    lastAt = audio.currentTime
    for (const voice of voices) playVoice(audio, bus, voice)
  }
  if (audio.state === 'running') play()
  else if (resuming) void resuming.then(play)
}

export function gridMoveCue(before: GridSnapshot, after: GridSnapshot, warehouse?: Warehouse): ChallengeCue | undefined {
  if (before.player.x === after.player.x && before.player.y === after.player.y) return
  const box = warehousePushDestination(before, after)
  if (!box) return 'step'
  return warehouse?.targets.some(target => target.x === box.x && target.y === box.y) ? 'arrival' : 'push'
}

export function arenaTurnCue(events: ArenaEvent[]): ChallengeCue | undefined {
  const player = events.find(event => event.actorId === 'player')
  if (!player) return
  if (player.blocked) return 'blocked'
  if (player.itemId) return 'pickup'
  if (player.action === 'shoot') return 'pulse'
  if (player.action === 'guard') return 'guard'
  if (player.action === 'move') return 'step'
}
