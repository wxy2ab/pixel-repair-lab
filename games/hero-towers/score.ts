// The music of Hero Towers. Kingdom Towers has its own, see games/kingdom-towers/music.ts.
import { useEffect, useRef } from 'react'
import oath from './art/oath.mp3'
import siege from './art/siege.mp3'
import { FINALE, LATE_SIEGE } from './art'
import type { Scene } from './edition'
import { useMusicSwitch } from './sound'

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

// Keep the current track playing across menu changes. Browsers can require a real input to start audio.
export function useScore({ battle, paused }: Scene) {
  const { enabled, toggle } = useMusicSwitch()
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
  return { enabled, toggle }
}
