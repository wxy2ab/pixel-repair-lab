import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { newSkyRun, SKY_RUN_SECONDS, SKY_SHIELDS, skyLane, skyScore, stepSkyRun, type SkyRun } from './sky-runner-rules'
import { skyRenderer } from './sky-runner-scene'
import './sky-runner.css'

const bestKey = 'pixel-repair-lab:minigames:sky-runner:best'
function readout(r: SkyRun) {
  return { phase: r.phase, lane: r.lane, remaining: Math.ceil(r.course ? r.course.finish - r.distance : SKY_RUN_SECONDS - r.elapsed), shields: SKY_SHIELDS - r.hits,
    coins: r.coins, distance: Math.floor(r.distance), score: skyScore(r), boosting: r.boost > 0 }
}
function storedBest(key: string) { try { return Math.max(0, Number(localStorage.getItem(key)) || 0) } catch { return 0 } }

export default function SkyRunner({ locale, level, onComplete }: { locale: Locale; level?: number; onComplete?: () => void }) {
  const zh = locale === 'zh', t = (chinese: string, english: string) => zh ? chinese : english
  const [initialRun] = useState(() => newSkyRun(level))
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef(initialRun), pointer = useRef<number | null>(null)
  const course = initialRun.course
  const recordKey = level ? bestKey + ':' + level : bestKey
  const completed = useRef(onComplete)
  useEffect(() => { completed.current = onComplete }, [onComplete])
  const wake = useRef<() => void>(() => {})
  const [view, setView] = useState(() => readout(live.current)), [best, setBest] = useState(() => storedBest(recordKey))
  const running = view.phase === 'running', paused = view.phase === 'paused', ready = view.phase === 'ready'
  const ended = view.phase === 'lost' || view.phase === 'won'
  const laneNames = zh ? ['左道', '中道', '右道'] : ['Left lane', 'Middle lane', 'Right lane']
  function begin() {
    if (live.current.phase === 'running') return
    if (live.current.phase !== 'paused') live.current = newSkyRun(level)
    live.current.phase = 'running'; pointer.current = null
    setView(readout(live.current)); wake.current()
    canvas.current?.focus({ preventScroll: true })
  }
  function pause() {
    if (live.current.phase !== 'running') return
    live.current.phase = 'paused'; pointer.current = null
    setView(readout(live.current)); wake.current()
  }
  function steer(index: number) {
    const r = live.current, lane = skyLane(index)
    if (r.phase !== 'running' || r.lane === lane) return
    r.lane = lane; setView(readout(r))
  }
  function steerPointer(e: PointerEvent<HTMLCanvasElement>) {
    const bounds = e.currentTarget.getBoundingClientRect()
    steer(3 * (e.clientX - bounds.left) / bounds.width)
  }
  function keyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    switch (e.key.toLowerCase()) {
      case 'arrowleft': case 'a':
        e.preventDefault(); if (!e.repeat) steer(live.current.lane - 1); break
      case 'arrowright': case 'd':
        e.preventDefault(); if (!e.repeat) steer(live.current.lane + 1); break
      case ' ': case 'enter':
        e.preventDefault()
        if (!e.repeat) { if (live.current.phase === 'running') pause(); else begin() }
        break
      case 'escape': case 'p':
        e.preventDefault()
        if (!e.repeat) { if (live.current.phase === 'paused') begin(); else pause() }
    }
  }
  useEffect(() => {
    const field = canvas.current
    if (!field) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frameId = 0, previous = 0, lastUi = 0
    const scene = skyRenderer(field, () => scene.render(live.current, motion.matches, 0))
    function resize() {
      if (!field) return
      const size = field.getBoundingClientRect(), density = Math.min(2, window.devicePixelRatio || 1)
      field.width = Math.max(1, Math.round(size.width * density)); field.height = Math.max(1, Math.round(size.height * density))
      scene.render(live.current, motion.matches, 0)
    }
    function tick(now: number) {
      frameId = 0
      const r = live.current
      if (r.phase !== 'running') { previous = 0; scene.render(r, motion.matches, 0); return }
      const dt = previous ? Math.min(.1, Math.max(0, (now - previous) / 1000)) : 0
      previous = now
      const event = r.eventAt
      stepSkyRun(r, dt)
      scene.render(r, motion.matches, dt)
      if (r.eventAt !== event) playGameSound(r.lastEvent === 'coin' ? 'pick' : r.lastEvent === 'boost' ? 'upgrade' : 'hit')
      if (r.phase !== 'running') {
        playGameSound(r.phase === 'won' ? 'win' : 'lose')
        if (r.phase === 'won') completed.current?.()
        const record = Math.max(storedBest(recordKey), skyScore(r))
        setBest(old => Math.max(old, record))
        try { localStorage.setItem(recordKey, String(record)) } catch {}
        setView(readout(r)); previous = 0; return
      }
      if (now - lastUi > 110 || r.eventAt !== event) { setView(readout(r)); lastUi = now }
      frameId = requestAnimationFrame(tick)
    }
    wake.current = () => {
      previous = 0
      if (!frameId) frameId = requestAnimationFrame(tick)
    }
    const hide = () => { if (document.hidden) pause() }
    const observer = new ResizeObserver(resize)
    observer.observe(field); resize()
    window.addEventListener('blur', pause); document.addEventListener('visibilitychange', hide)
    return () => {
      observer.disconnect(); scene.dispose(); cancelAnimationFrame(frameId); wake.current = () => {}
      window.removeEventListener('blur', pause); document.removeEventListener('visibilitychange', hide)
    }
  }, [recordKey])
  const overlay = ready ? t('准备起跑', 'Ready to ride') : paused ? t('已暂停', 'Run paused')
    : view.phase === 'won' ? t('抵达天际', 'Skyline reached') : view.shields ? t('金币未收齐', 'Coin goal missed') : t('护盾耗尽', 'Shields depleted')
  return <section className="sky-runner" data-testid="sky-runner" data-phase={view.phase} data-lane={view.lane}>
    <div className="sr-viewport">
      <canvas ref={canvas} tabIndex={0} aria-label={t('天际赛道，左右方向键换道', 'Sky track, left and right arrow keys change lanes')}
        onKeyDown={keyDown}
        onPointerDown={e => {
          if (e.button !== 0 || pointer.current !== null || live.current.phase !== 'running') return
          pointer.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId)
          e.currentTarget.focus({ preventScroll: true }); steerPointer(e)
        }}
        onPointerMove={e => { if (pointer.current === e.pointerId) steerPointer(e) }}
        onPointerUp={e => { if (pointer.current === e.pointerId) pointer.current = null }}
        onLostPointerCapture={e => { if (pointer.current === e.pointerId) pointer.current = null }}
        onPointerCancel={e => { if (pointer.current === e.pointerId) pointer.current = null }} />
      <div className="sr-hud">
        <span className="sr-lives" aria-label={t('剩余护盾 ', 'Shields remaining: ') + view.shields}>
          <b aria-hidden="true">{'♥'.repeat(view.shields)}<i>{'♡'.repeat(SKY_SHIELDS - view.shields)}</i></b>
        </span>
        <strong className="sr-time">{view.remaining}<small>{course ? ' m' : ' s'}</small></strong>
        <span className="sr-coins" aria-label={t('金币 ', 'Coins: ') + view.coins}><b aria-hidden="true">●</b> {view.coins}{course && ' / ' + course.coinGoal}</span>
      </div>
      {running && view.boosting && <span className="sr-boost">{t('加速中', 'Boost active')}</span>}
      {running && <button type="button" className="sr-pause" onClick={pause}>{t('暂停', 'Pause')}</button>}
      {!running && <div className="sr-overlay" role="group" aria-label={overlay}>
        <strong>{overlay}</strong>
        {ended && <span>{view.distance} m · {t('得分 ', 'Score ')}{view.score}</span>}
        <button type="button" onClick={begin}>{paused ? t('继续', 'Resume') : ready ? t('开始滑行', 'Start run') : t('再跑一局', 'Play again')}</button>
      </div>}
    </div>
    <div className="sr-controls">
      <div className="sr-readout"><div><span>{t('距离', 'Distance')}</span><strong>{view.distance} <small>m</small></strong></div>
        <div><span>{t('得分', 'Score')}</span><strong>{view.score}</strong></div>
        <div><span>{t('最高分', 'Best')}</span><strong>{best}</strong></div></div>
      <p>{course ? t(`在 ${course.finish} 米赛道收集至少 ${course.coinGoal} 枚金币，保住护盾冲过终点。`,
        `Collect at least ${course.coinGoal} coins and cross the ${course.finish} m finish line with a shield left.`)
        : t('滑过三条霓虹赛道，坚持 60 秒抵达终点。避开路障和无人机，每次碰撞损失一格护盾。',
        'Ride the three neon lanes for 60 seconds. Barriers and drones cost one shield on impact.')}</p>
      <p>{t('点按或拖到目标车道，也可用 ← → 或 A / D 换道。金币加 10 分，闪电提供 4 秒加速。',
        'Tap or drag to a lane, or steer with ← → or A / D. Coins add 10 points. Lightning boosts speed for four seconds.')}</p>
      <div className="sr-lanes" role="group" aria-label={t('选择车道', 'Choose lane')}>
        {laneNames.map((name, i) => <button type="button" key={i} aria-pressed={view.lane === i} disabled={!running}
          onClick={() => { steer(i); canvas.current?.focus({ preventScroll: true }) }}>{name}</button>)}
      </div>
    </div>
  </section>
}
