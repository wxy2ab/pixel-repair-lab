import { useEffect } from 'react'
import road from './art/road.mp3'
import guard from './art/guard.mp3'
import boss from './art/boss.mp3'

const score = { road, guard, boss }
let active = false
let current: HTMLAudioElement | undefined
let playing: keyof typeof score | undefined
const fading = new Map<HTMLAudioElement, number>()

// Unlock playback in a real gesture. Crossfade on a scene change, never advance during a pause.
export function useScore(scene: keyof typeof score, enabled: boolean, paused: boolean) {
  useEffect(() => {
    const stop = () => {
      current?.pause()
      for (const [track, timer] of fading) {
        clearInterval(timer)
        track.pause()
      }
      fading.clear()
    }
    function sync() {
      if (!active || !enabled || paused || document.hidden) return stop()
      if (!current || scene !== playing) {
        const old = current
        if (old && !old.paused) {
          const timer = window.setInterval(() => {
            old.volume = Math.max(0, old.volume - .025)
            if (old.volume === 0) {
              old.pause()
              clearInterval(timer)
              fading.delete(old)
            }
          }, 45)
          fading.set(old, timer)
        }
        current = new Audio(score[scene])
        current.loop = true
        current.volume = scene === 'road' ? .41 : .30
        playing = scene
      }
      if (current.paused) void current.play().catch(() => { active = false })
    }
    function start() { active = true; sync() }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pointerup', start)
    window.addEventListener('keydown', start)
    window.addEventListener('click', start)
    return () => {
      window.removeEventListener('click', start)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pointerup', start)
      window.removeEventListener('keydown', start)
    }
  }, [scene, enabled, paused])
}
