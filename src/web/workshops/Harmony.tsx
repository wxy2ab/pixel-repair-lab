import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { HarmonyFrame } from '../../shared/workshops/harmony'
import type { SceneProps } from '../../shared/workshops/types'
import { gameSoundEnabled, subscribeChallengeSound } from '../challengeSound'
import { tr } from '../text'
import './harmony.css'

const beatTime = 0.55
type Playhead = { bars: HarmonyFrame['bars']; index: number; beat: number; solo: boolean }

function note(audio: AudioContext, midi: number, start: number, duration: number, melody: boolean) {
  const voice = audio.createOscillator()
  const volume = audio.createGain()
  voice.type = melody ? 'sine' : 'triangle'
  voice.frequency.value = 440 * 2 ** ((midi - 69) / 12)
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(melody ? 0.105 : 0.04, start + 0.018)
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  voice.connect(volume).connect(audio.destination)
  voice.start(start)
  voice.stop(start + duration)
}

// Sound is opt-in. Schedule on the Web Audio clock so a busy frame cannot delay a beat.
function useBand(bars: HarmonyFrame['bars']) {
  const enabled = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled)
  const active = useRef<AudioContext | null>(null)
  const timer = useRef(0)
  const [head, setHead] = useState<Playhead>()
  const [failed, setFailed] = useState(false)
  const stop = useCallback(() => {
    cancelAnimationFrame(timer.current)
    void active.current?.close().catch(() => {})
    active.current = null
    setHead(undefined)
  }, [])
  // Frames share one arrangement so replay can advance without interrupting the audio.
  useEffect(() => {
    const quiet = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', quiet)
    return () => {
      document.removeEventListener('visibilitychange', quiet)
      stop()
    }
  }, [bars, enabled, stop])

  async function listen(solo: boolean, only?: number) {
    stop()
    if (!gameSoundEnabled() || document.hidden) return
    setFailed(false)
    let audio: AudioContext | undefined
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      audio = new Audio()
      active.current = audio
      await audio.resume()
      if (audio !== active.current) return
      const first = only ?? 0
      const count = only === undefined ? bars.length : 1
      const start = audio.currentTime + 0.03
      for (let i = 0; i < count; i++) {
        const bar = bars[first + i]
        const at = start + i * beatTime * 2
        if (!solo) for (const midi of bar.chord.midi) note(audio, midi, at, beatTime * 1.92, false)
        for (const [beat, pitch] of bar.melody.entries()) note(audio, pitch.midi, at + beat * beatTime, beatTime * 0.96, true)
      }
      const clock = audio
      let previous = -1
      function update() {
        if (active.current !== clock) return
        const tick = Math.max(0, Math.floor((clock.currentTime - start) / beatTime))
        if (tick >= count * 2) return stop()
        if (tick !== previous) {
          previous = tick
          setHead({ bars, index: first + Math.floor(tick / 2), beat: tick % 2, solo })
        }
        timer.current = requestAnimationFrame(update)
      }
      update()
    } catch {
      if (audio && active.current !== audio) return
      stop()
      setFailed(true)
    }
  }
  return { enabled, head: head?.bars === bars ? head : undefined, failed, listen, stop }
}

function Stage({ beat }: { beat?: number }) {
  return <svg viewBox="0 0 420 74" className="harmony-stage" aria-hidden="true" shapeRendering="crispEdges">
    <rect width="420" height="74" fill="#2e2955" />
    {[0, 37, 74, 111, 245, 282, 319, 356, 393].map((x, i) =>
      <g key={x} transform={'translate(' + x + ' ' + (10 + i * 17 % 34) + ')'}>
        <rect width="34" height="60" fill="#1c2440" />
        <path d="M5 8h7v5H5zm16 0h7v5h-7zM5 20h7v5H5z" fill={i % 3 ? '#514668' : '#cb8c65'} />
      </g>)}
    <path d="M0 1l88 14 100-10 70 9L350 4l70 10" fill="none" stroke="#8385a8" strokeWidth="2" />
    {[22,54,86,118,150,182,214,246,278,310,342,374,406].map((x,i) =>
      <rect key={x} x={x-3} y={[5, 10, 14, 12, 9, 5, 8, 12, 12, 9, 5, 8, 11][i]} width="7" height="6" fill={beat === i % 2 ? '#fffac3' : i % 2 ? '#63ded0' : '#ef9c8b'} />)}
    <path d="M0 66H420" stroke="#efb27b" strokeWidth="4" />
    {[118,254].map((x,i) => <g key={x} transform={'translate(' + x + ' ' + (beat === i ? 17 : 20) + ')'}>
      <path d="M9 8h24v6h6v13h-6v5H9v-5H3V14h6zM19 1h4v8h-4z" fill={i ? '#ffc075' : '#78e0c3'}/>
      <path d="M10 14h22v12H10zM12 32h18v10H12z" fill="#15253b"/>
      <path d="M14 17h4v6h-4zm10 0h4v6h-4z" fill="#e5ffff" />
      <path d="M7 32h28v10H7z" fill={i ? '#c07275' : '#5192b8'} />
    </g>)}
    <path d="M91 54h95v11H91zM247 58h55v6h-55z" fill="#111c36"/>
    {Array.from({length:10},(_,i) => <rect key={i} x={94+i*9} y="56" width="7" height="6" fill={beat === i % 3 ? '#7bf4cb' : '#fff0d8'} />)}
    <path d="M244 40v24M237 64h14" fill="none" stroke="#acb9c6" strokeWidth="3"/>
    <path d="M239 36h13v7h-13z" fill="#f9d892" />
    {[0,1].map(i=><g key={i} transform={'translate('+(i?323:61)+' 36)'}>
      <rect width="29" height="28" fill="#536582"/><circle cx="14" cy="14" r="11" fill="#162337"/>
      <circle cx="14" cy="14" r={beat === i ? 7 : 4} fill="#a382b7"/>
    </g>)}
  </svg>
}

export function Harmony({ frame, locale }: SceneProps<HarmonyFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { bars, checked, ending, finished } = frame
  const { enabled, head, failed, listen, stop } = useBand(bars)
  const index = head?.index ?? Math.max(0, checked - 1)
  const { chord, melody, matches } = bars[index]
  const pitch = melody[head?.beat ?? 0]
  const fitted = bars.slice(0, checked).filter(bar => bar.matches).length
  return <section className="harmony-band" aria-label={t('街角排练台', 'Street rehearsal')}>
    <Stage beat={head?.beat} />
    <div className="harmony-player">
      <div className="harmony-buttons">
        <button type="button" disabled={!enabled} onClick={() => listen(true)}>{t('听旋律', 'Melody')}</button>
        <button type="button" disabled={!enabled} onClick={() => listen(false)}>{t('听合奏', 'Full band')}</button>
        <button type="button" disabled={!head} onClick={stop}>{t('停止', 'Stop')}</button>
      </div>
      {!enabled ? <p>{t('游戏音效已关闭。打开音效即可试听。', 'Turn on game sound to listen.')}</p>
        : failed && <p>{t('这台设备暂时无法播放声音，仍可看琴键配和弦。', 'Sound is unavailable. You can still match the keys visually.')}</p>}
      <div className="harmony-strip">
        {bars.map((part, i) => <button key={i} type="button" aria-current={i === index} disabled={!enabled}
          aria-label={t('试听第 ' + (i + 1) + ' 小节，和弦 ', 'Play bar ' + (i + 1) + ', chord ') + part.chord.name
            + t('，旋律 ', ', melody ') + part.melody.map(note => note.name).join(' ')
            + (i < checked ? part.matches ? t('，重拍匹配', ', downbeat fits') : t('，重拍不匹配', ', downbeat does not fit') : '')}
          onClick={() => listen(false, i)}>
          <span>{i+1} · <b>{part.chord.name}</b> {i < checked ? part.matches ? '✓' : '×' : ''}</span>
          <span>{part.melody.map((key, j) => <strong key={j} data-play={head?.index === i && head?.beat === j}>
            {key.name}{key.midi === 72 ? '′' : ''}
          </strong>)}</span>
        </button>)}
      </div>
      <p className="harmony-hint">{t('点小节试听。每格左边是重拍，右边是第二拍。', 'Tap a bar to listen. The first note is the downbeat.')}</p>
      <div className="harmony-legend">
        <b>{chord.name} · {chord.role[locale]} · {chord.notes.split('').join(' ')}</b>
        <span>{head?.beat ? t('第二拍', 'Beat 2') : t('重拍', 'Downbeat')} {pitch.name}{pitch.midi === 72 ? '′' : ''}</span>
      </div>
      <div className="harmony-keys" aria-hidden="true">
        {Array.from('CDEFGAB', (key,i) =>
          <div key={key} data-tone={chord.notes.includes(key)} data-black={i !== 2 && i !== 6}>
            {pitch.name === key && <i />}
            {key}
          </div>)}
      </div>
      <div className="harmony-caption">
        {head ? (head.solo ? t('旋律独奏', 'Melody alone') : t('乐队合奏', 'Full band')) + ' · ' + t('第 ' + (index+1) + ' 小节', 'Bar ' + (index+1))
          : finished ? t('重拍匹配 ', 'Matching downbeats ') + fitted + '/' + bars.length
            + (ending.length ? t(' · 实际结尾 ', ' · Played ending ') + bars.slice(-ending.length).map(b=>b.chord.name).join(' → ') : '')
          : !checked ? t('绿键标出和弦音，黄点标出旋律音。先找第一拍。', 'Green keys mark chord tones. The yellow dot marks the melody. Find beat one.')
            : t('第 ' + checked + ' 小节的重拍 ' + melody[0].name + (matches ? ' 在 ' : ' 不在 ') + chord.name + ' 和弦里。',
              'Bar ' + checked + ' starts on ' + melody[0].name + ', ' + (matches ? 'in' : 'outside') + ' the ' + chord.name + ' chord.')}
      </div>
    </div>
  </section>
}
