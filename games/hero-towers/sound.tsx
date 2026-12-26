import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../src/web/challengeSound'
import oath from './art/oath.mp3'
import siege from './art/siege.mp3'
import horn from './art/horn.mp3'
import { FINALE, LATE_SIEGE } from './art'
import { mine } from '../../src/web/minigames/hero-towers/realm'

const key = 'hero-towers:beacons:music'
function musicEnabled() {
  try { return localStorage.getItem(mine(key)) !== 'off' } catch { return true }
}

/** Seconds by which the end of a track runs into its own beginning. Both files stop at full volume, so starting them
 * over with a cut would be heard every minute. */
const OVERLAP = 2.4
/** Two players take turns with one track. */
function loopTrack(src: string) {
  const decks = [new Audio(src), new Audio(src)]
  decks[1].preload = 'none'
  let on = 0, level = 0
  const start = (deck: HTMLAudioElement) => void deck.play().catch(() => {})
  const mix = () => {
    const now = decks[on], next = decks[1 - on]
    // The length is unknown until the file has loaded; then nothing fades yet.
    const left = now.duration - now.currentTime, part = left < OVERLAP ? 1 - left / OVERLAP : 0
    if (part > 0 && next.paused && !now.paused) { next.currentTime = 0; start(next) }
    now.volume = level * Math.cos(part * Math.PI / 2)
    next.volume = level * Math.sin(part * Math.PI / 2)
    if (now.ended) { on = 1 - on; if (next.paused) start(next) }
  }
  const clock = window.setInterval(mix, 50)
  return {
    set volume(v: number) { level = v; mix() },
    play() { if (decks[on].paused) start(decks[on]) },
    pause() { for (const deck of decks) deck.pause() },
    stop() { window.clearInterval(clock); this.pause() },
  }
}

/** What a battle asks of the music: whether it lies in the second half of the campaign, and whether its last wave is on. */
export interface Stage { late: boolean; last: boolean }

// Keep the current track playing across menu changes. Browsers can require a real input to start audio.
export function useScore(battle: Stage | null, paused: boolean) {
  const [enabled, setEnabled] = useState(musicEnabled)
  const playing = !!battle, src = !battle ? oath : (battle.last && FINALE) || (battle.late && LATE_SIEGE) || siege
  const player = useRef<ReturnType<typeof loopTrack> | null>(null)
  useEffect(() => {
    if (!enabled) return
    const music = loopTrack(src)
    player.current = music
    music.volume = playing ? .42 : .32
    const play = () => { if (!document.hidden) music.play() }
    const visibility = () => document.hidden ? music.pause() : play()
    play()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('click', play, true)
    window.addEventListener('keydown', play, true)
    return () => {
      player.current = null
      music.stop()
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('click', play, true)
      window.removeEventListener('keydown', play, true)
    }
  }, [src, enabled, playing])
  useEffect(() => {
    if (player.current) player.current.volume = paused ? .12 : playing ? .42 : .32
  }, [paused, playing, enabled])
  const toggle = () => {
    try { localStorage.setItem(mine(key), enabled ? 'off' : 'on') } catch { /* Session only. */ }
    setEnabled(!enabled)
  }
  return { enabled, toggle }
}

let warning: HTMLAudioElement | undefined
export function warnBoss() {
  if (!gameSoundEnabled() || document.hidden) return
  warning ??= new Audio(horn)
  warning.volume = .72
  warning.currentTime = 0
  void warning.play().catch(() => {})
}

export function useEffects(playing: boolean, paused: boolean) {
  const enabled = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled)
  useEffect(() => {
    const stop = () => warning?.pause()
    if (!enabled || !playing || paused) stop()
    document.addEventListener('visibilitychange', stop)
    return () => document.removeEventListener('visibilitychange', stop)
  }, [enabled, playing, paused])
  return { enabled, toggle: toggleChallengeSound }
}

export function AudioButton({ music = false, zh, control }: {
  music?: boolean; zh: boolean; control: { enabled: boolean; toggle: () => void }
}) {
  const title = music ? (zh ? '配乐' : 'Music') : (zh ? '音效' : 'Sound effects')
  return <button className="round" aria-pressed={control.enabled} aria-label={title} title={title} onClick={control.toggle}>
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {music ? <path d="M8 4l13-2v14a4 3 0 1 1-2-2.6V7L10 8.5V18a4 3 0 1 1-2-2.6Z"/> : <>
        <path d="M2 9h4l6-5v16l-6-5H2Z"/>
        <path d="M15 8q4 4 0 8M18 5q7 7 0 14" strokeWidth="2" strokeLinecap="round" stroke="currentColor" fill="none"/>
      </>}
      {!control.enabled && <path d="M3 2l18 20" stroke="#ff7356" strokeWidth="2.5"/>}
    </svg>
  </button>
}
