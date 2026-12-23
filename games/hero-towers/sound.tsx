import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../src/web/challengeSound'
import oath from './art/oath.mp3'
import siege from './art/siege.mp3'
import horn from './art/horn.mp3'

const key = 'hero-towers:beacons:music'
function musicEnabled() {
  try { return localStorage.getItem(key) !== 'off' } catch { return true }
}

// Keep the current track playing across menu changes. Browsers can require a real input to start audio.
export function useScore(playing: boolean, paused: boolean) {
  const [enabled, setEnabled] = useState(musicEnabled)
  const src = playing ? siege : oath
  const player = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    if (!enabled) return
    const music = new Audio(src)
    player.current = music
    music.loop = true
    music.volume = playing ? .42 : .32
    const play = () => {
      if (!document.hidden && music.paused) void music.play().catch(() => {})
    }
    const visibility = () => document.hidden ? music.pause() : play()
    play()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('click', play, true)
    window.addEventListener('keydown', play, true)
    return () => {
      player.current = null
      music.pause()
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('click', play, true)
      window.removeEventListener('keydown', play, true)
    }
  }, [src, enabled, playing])
  useEffect(() => {
    if (player.current) player.current.volume = paused ? .12 : playing ? .42 : .32
  }, [paused, playing, enabled])
  const toggle = () => {
    try { localStorage.setItem(key, enabled ? 'off' : 'on') } catch { /* Session only. */ }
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
