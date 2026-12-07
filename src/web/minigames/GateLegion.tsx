import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { createLegionRun, steerLegion, stepLegion, type LegionRun } from './gate-legion-rules'
import { loadLegionArt, paintLegion, type LegionArt } from './gate-legion-scene'
import './gate-legion.css'

function snapshot(run: LegionRun, paused: boolean) {
  return { phase: run.phase, army: run.army, enemies: run.enemies, gates: run.gates, lane: run.x < 180 ? 'left' : 'right',
    entering: run.enteringArmy, paused }
}
export default function GateLegion({ locale, level, onComplete }: { locale: Locale; level?: number; onComplete?: () => void }) {
  const [game] = useState(() => ({ run: createLegionRun(level), paused: false }))
  const [view, setView] = useState(() => snapshot(game.run, false))
  const canvas = useRef<HTMLCanvasElement>(null), art = useRef<LegionArt | undefined>(undefined)
  const pointer = useRef<number | null>(null), draw = useRef(() => {}), lastFrame = useRef<number | undefined>(undefined)
  const helpId = useId()
  const sync = useCallback(() => setView(snapshot(game.run, game.paused)), [game])
  const pause = useCallback(() => {
    if (game.paused || !['march', 'battle'].includes(game.run.phase)) return
    game.paused = true; pointer.current = null; lastFrame.current = undefined
    sync(); draw.current()
  }, [game, sync])

  useEffect(() => {
    const node = canvas.current, p = node?.getContext('2d')
    if (!node || !p) return
    const images = art.current ??= loadLegionArt()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const frameAt = (now: number) => {
      frame = 0
      const run = game.run, oldPhase = run.phase, oldArmy = run.army, oldGates = run.gates
      const running = !game.paused && !document.hidden && (oldPhase === 'march' || oldPhase === 'battle')
      if (running) {
        stepLegion(run, Math.min(.1, (now - (lastFrame.current ?? now)) / 1000))
        lastFrame.current = now
      } else lastFrame.current = undefined
      if (oldGates !== run.gates) playGameSound(run.army < oldArmy ? 'hit' : 'pick')
      if (oldPhase !== run.phase) {
        if (run.phase === 'won') onComplete?.()
        if (run.phase === 'battle') playGameSound('burst')
        if (run.phase === 'won' || run.phase === 'lost') playGameSound(run.phase === 'won' ? 'win' : 'lose')
      }
      if (oldArmy !== run.army || oldPhase !== run.phase || oldGates !== run.gates) sync()
      paintLegion(p, images, run, locale, motion.matches)
      if (!game.paused && !document.hidden && (run.phase === 'march' || run.phase === 'battle')) wake()
    }
    function wake() { if (!frame) frame = requestAnimationFrame(frameAt) }
    const resize = () => {
      const { width, height } = node.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
      node.width = Math.max(1, Math.round(width * dpr)); node.height = Math.max(1, Math.round(height * dpr))
      wake()
    }
    const onVisibility = () => { if (document.hidden) pause(); else wake() }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    for (const image of Object.values(images)) image.addEventListener('load', wake)
    window.addEventListener('blur', pause); document.addEventListener('visibilitychange', onVisibility)
    motion.addEventListener('change', wake)
    draw.current = wake; resize()
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); draw.current = () => {}; lastFrame.current = undefined
      for (const image of Object.values(images)) image.removeEventListener('load', wake)
      window.removeEventListener('blur', pause); document.removeEventListener('visibilitychange', onVisibility)
      motion.removeEventListener('change', wake)
    }
  }, [game, locale, pause, sync, onComplete])
  function begin() {
    game.run = createLegionRun(level); game.run.phase = 'march'; game.paused = false
    lastFrame.current = undefined; pointer.current = null
    playGameSound('activate'); sync(); draw.current(); canvas.current?.focus({ preventScroll: true })
  }
  function resume() {
    game.paused = false; lastFrame.current = undefined; sync(); draw.current(); canvas.current?.focus({ preventScroll: true })
  }
  function steer(x: number) {
    if (game.paused) return
    if (game.run.phase === 'ready') begin()
    if (game.run.phase !== 'march') return
    const old = game.run.x < 180
    steerLegion(game.run, x)
    if (old !== (game.run.x < 180)) sync()
    draw.current()
  }
  function pointerX(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return (e.clientX - box.left) * 360 / box.width
  }
  function press(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0 || game.paused || (game.run.phase !== 'ready' && game.run.phase !== 'march')) return
    e.preventDefault(); steer(pointerX(e)); pointer.current = e.pointerId
    e.currentTarget.focus({ preventScroll: true }); e.currentTarget.setPointerCapture(e.pointerId)
  }
  function release(e: PointerEvent<HTMLCanvasElement>) { if (e.pointerId === pointer.current) pointer.current = null }
  function keyboard(e: KeyboardEvent<HTMLElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const key = e.key.toLowerCase()
    if (['a', 'd', 'arrowleft', 'arrowright'].includes(key) && !game.paused && ['ready', 'march'].includes(game.run.phase)) {
      e.preventDefault(); steer(key === 'a' || key === 'arrowleft' ? 110 : 250)
    } else if (!e.repeat && (key === 'escape' || (key === ' ' && e.target === canvas.current))) {
      e.preventDefault()
      if (game.paused) resume()
      else if (game.run.phase === 'march' || game.run.phase === 'battle') pause()
      else if (key === ' ') begin()
    }
  }
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const active = view.phase === 'march' || view.phase === 'battle'
  const ended = view.phase === 'won' || view.phase === 'lost'
  const result = view.phase === 'won' ? t('攻下营地', 'Camp captured') : view.entering ? t('敌军守住了营地', 'The garrison held') : t('军团耗尽', 'No soldiers remain')
  const { pairs, garrison } = game.run.course
  const next = pairs[view.gates]
  return <section className="gate-legion" onKeyDown={keyboard} data-testid="gate-legion"
      data-phase={view.paused ? 'paused' : view.phase} data-gates={view.gates} data-army={view.army} data-lane={view.lane}>
    <div className="gate-legion-stage">
      <canvas ref={canvas} tabIndex={0} aria-label={t('军团行军道路', 'Legion marching road')} aria-describedby={helpId}
        onPointerDown={press} onPointerMove={e => { if (pointer.current === e.pointerId) steer(pointerX(e)) }}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} />
      <div className="gate-legion-hud">
        <span><small>{t('我方兵力', 'Your army')}</small><strong>{view.army}</strong></span>
        <span><small>{t('算术门', 'Gates')}</small><strong>{view.gates} / {pairs.length}</strong></span>
        {active && !view.paused && <button type="button" onClick={pause}>{t('暂停', 'Pause')}</button>}
      </div>
      {view.phase === 'ready' && <div className="gate-legion-begin">
        <button type="button" onClick={begin}>{t('带队出发', 'Start march')}</button></div>}
      {(view.paused || ended) && <div className="gate-legion-overlay">
        <div className="gate-legion-outcome">
          <strong>{view.paused ? t('行军暂停', 'March paused') : result}</strong>
          {ended && <p>{view.entering
            ? t(`交锋 ${view.entering} 对 ${garrison}。我方余兵 ${view.army}，敌方余兵 ${view.enemies}。`,
              `${view.entering} met ${garrison} in battle. Survivors: ${view.army} allies, ${view.enemies} enemies.`)
            : t(`军团在第 ${view.gates} 道门耗尽了兵力。`, `Your army ran out at gate ${view.gates}.`)}</p>}
          <button type="button" onClick={view.paused ? resume : begin}>{view.paused ? t('继续行军', 'Resume march') : t('再来一局', 'March again')}</button>
        </div>
      </div>}
    </div>
    <div className="gate-legion-command">
      <p className="gate-legion-report" role="status">{view.paused ? t('已暂停', 'Paused') : ended ? result : view.phase === 'battle'
        ? t('终点交锋', 'Final clash') : next ? t(`第 ${view.gates + 1} 道门`, `Gate ${view.gates + 1}`) : t('抵达敌营', 'Approaching the camp')}</p>
      {next && !ended && <div className="gate-legion-lanes">
        {next.map((op, i) => <button key={i} type="button" disabled={view.paused} data-lane={i ? 'right' : 'left'}
          aria-pressed={view.phase === 'march' && view.lane === (i ? 'right' : 'left')}
          onClick={() => steer(i ? 250 : 110)}>{t(i ? '右门' : '左门', i ? 'Right gate' : 'Left gate')} <b>{op}</b></button>)}
      </div>}
      <p className="gate-legion-help" id={helpId}>{t(`左右拖动军团，或用 ← →、A / D 选门。带着超过 ${garrison} 名士兵抵达敌营才能取胜。`,
        `Drag sideways or use ← → or A / D to choose a gate. Reach the camp with more than ${garrison} soldiers to win.`)}</p>
    </div>
  </section>
}
