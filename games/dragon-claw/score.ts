import { useEffect, useRef, useSyncExternalStore } from 'react'
import { gameAudio, gameSoundEnabled, setGameEffectsVolume, subscribeChallengeSound } from '../../src/web/challengeSound'
import title from './score/title.mp3'
import map from './score/map.mp3'
import battle from './score/battle.mp3'
import clash from './score/clash.mp3'
import won from './score/won.mp3'
import lost from './score/lost.mp3'

const tracks = { title, map, battle, clash, won, lost }
type Track = keyof typeof tracks

// Only decode the current cue. The single-file release provides all six as data URLs.
export function useScore(track:Track, music:number, effects:number) {
  const enabled = useSyncExternalStore(subscribeChallengeSound,gameSoundEnabled,gameSoundEnabled)
  const bus = useRef<GainNode | null>(null)
  const volume = useRef(music)
  useEffect(()=>setGameEffectsVolume(effects / 100),[effects])
  useEffect(()=>{
    volume.current = music
    const node = bus.current
    if (node) node.gain.setTargetAtTime(music / 100, node.context.currentTime, .04)
  },[music])
  useEffect(()=>{
    if (!enabled) return
    const request = new AbortController()
    let source:AudioBufferSourceNode | undefined, gain:GainNode | undefined
    let decoded:AudioBuffer | undefined, loading=false, finished=false
    const stop = () => {
      if (!source || !gain) return
      const s=source, g=gain
      source=undefined
      gain=undefined
      bus.current=null
      s.onended=()=>{s.disconnect();g.disconnect();s.onended=null}
      g.gain.setTargetAtTime(0,g.context.currentTime,.025)
      s.stop(g.context.currentTime+.12)
    }
    const update = async () => {
      const current = gameAudio()
      if (!current) { stop(); return }
      if (loading || source || finished || request.signal.aborted) return
      const { audio } = current
      if (!decoded) {
        loading = true
        try {
          const response = await fetch(tracks[track], {signal:request.signal})
          decoded = await audio.decodeAudioData(await response.arrayBuffer())
        } catch { finished=true }
        finally { loading=false }
        if (!decoded || request.signal.aborted || gameAudio()?.audio!==audio) return
      }
      const s=audio.createBufferSource(), g=audio.createGain()
      source=s
      bus.current=gain=g
      s.buffer=decoded
      s.loop=track!=='won' && track!=='lost'
      s.connect(g).connect(audio.destination)
      g.gain.value=volume.current/100
      s.onended=()=>{finished=true;s.disconnect();g.disconnect();s.onended=null;bus.current=null;source=undefined}
      s.start()
    }
    // AudioContext becomes available after the first pointer or keyboard gesture.
    void update()
    const timer=window.setInterval(update,240)
    document.addEventListener('visibilitychange',update)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);request.abort();stop()}
  },[track,enabled])
  return enabled
}
