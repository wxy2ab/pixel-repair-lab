import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { RUNNER_TICK_MS, type RunnerInput } from '../shared/runner'
import type { Locale } from '../shared/types'
import { readBoardView, rememberBoardView, type BoardView } from './boardViewPreference'
import { paintRunner, type RunnerPicture } from './runnerArt'
import { PixelEffect } from './PixelEffect'
import { loadRunnerScenery } from './runnerScenery'
import type { createRunner3D } from './runner3d'
import { tr } from './text'
import { useSceneIdle } from './useSceneIdle'
import './runner-views.css'

// Allow the final sparks to settle after the physics clock has stopped.
const finishDuration = 750

export function RunnerScene({ picture, playing, idle, swipe, onAction, label, locale }: {
  picture: RunnerPicture; playing: boolean; idle: boolean; swipe: boolean; label: string; locale: Locale
  onAction: (action: RunnerInput['action']) => void
}) {
  const { track } = picture
  const [view, setView] = useState<BoardView>(readBoardView)
  const [readyTrack, setReadyTrack] = useState<RunnerPicture['track']>()
  const [failed, setFailed] = useState(false)
  const surface = useRef<HTMLDivElement>(null)
  const flat = useRef<HTMLCanvasElement>(null)
  const spatial = useRef<HTMLCanvasElement>(null)
  const effectAnchor = useRef<HTMLSpanElement>(null)
  const animator = useRef<() => void>(undefined)
  const idleDraw = useRef<(time: number) => void>(undefined)
  useSceneIdle(surface, idle && (view === '2d' || readyTrack === track), idleDraw)
  const scene = useRef({ picture, playing, idle, start: 0, finishing: false })
  const pointer = useRef<{ id: number; x: number; y: number }>(undefined)

  useLayoutEffect(() => {
    const old = scene.current
    const changed = old.picture.state !== picture.state
    // The paused frame already shows the completed step. Resume from there.
    const start = changed ? performance.now() : playing && !old.playing ? 0 : old.start
    const finishing = changed ? old.playing && picture.state.status !== 'running' : old.finishing
    scene.current = { picture, playing, idle, start, finishing }
    animator.current?.()
  }, [picture, playing, idle])

  useLayoutEffect(() => {
    const host = surface.current!
    const canvas = flat.current!
    const webglCanvas = spatial.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pen = canvas.getContext('2d')
    let engine: ReturnType<typeof createRunner3D> | undefined
    let background: HTMLImageElement | undefined
    let paintRestingPlayer: ((seconds: number) => void) | undefined
    let width = 1, height = 1, ratio = 1, frame = 0, active = true, idleTime = 0

    function fallback() {
      if (!active) return
      setFailed(true)
      setReadyTrack(undefined)
      setView('2d')
    }
    function lost(event: Event) {
      event.preventDefault()
      fallback()
    }
    function positionEffect(x: number, y: number, size: number) {
      const target = effectAnchor.current!
      target.style.left = x * 100 + '%'
      target.style.top = y * 100 + '%'
      target.style.fontSize = Math.max(32, Math.min(96, size)) + 'px'
    }
    function paint() {
      cancelAnimationFrame(frame)
      const { picture, playing, idle, start, finishing } = scene.current
      if (!active || picture.track !== track) return
      const smooth = playing && !picture.rays && picture.previous
      const elapsed = Math.max(0, performance.now() - start)
      const amount = smooth ? Math.min(1, elapsed / RUNNER_TICK_MS) : 1
      const settling = finishing && elapsed < finishDuration
      const effects = !idle && !reduced.matches && !picture.rays && (picture.state.status === 'running' || settling)
      const fxTime = effects ? picture.state.tick - (1 - amount) + (settling ? elapsed / RUNNER_TICK_MS : 0) : undefined
      const anchor = effectAnchor.current
      const placeEffect = anchor && (anchor.firstElementChild || !anchor.style.left) ? positionEffect : undefined
      if (engine) {
        try { engine.paint(picture, amount, idleTime, placeEffect, fxTime) } catch { fallback(); return }
      } else if (pen) {
        pen.setTransform(ratio, 0, 0, ratio, 0, 0)
        paintRestingPlayer = paintRunner(pen, width, height, picture, amount, background, idle && view === '2d', placeEffect, fxTime)
      }
      if (amount < 1 || (settling && effects)) frame = requestAnimationFrame(paint)
    }
    function resize() {
      const bounds = host.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      ratio = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.round(width * ratio), h = Math.round(height * ratio)
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      engine?.resize(width, height, ratio)
      paint()
    }

    animator.current = paint
    idleDraw.current = seconds => {
      if (!scene.current.idle || scene.current.picture.track !== track) return
      idleTime = seconds
      if (engine) paint()
      else paintRestingPlayer?.(seconds)
    }
    if (view === '2d' && track.orientation !== 'vertical') {
      background = loadRunnerScenery(track.setting ?? 'harbor', paint)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    reduced.addEventListener('change', paint)
    if (webglCanvas && view === '3d') {
      webglCanvas.addEventListener('webglcontextlost', lost)
      void import('./runner3d').then(({ createRunner3D }) => {
        if (!active) return
        engine = createRunner3D(webglCanvas, track)
        engine.resize(width, height, ratio)
        paint()
        setReadyTrack(track)
      }).catch(fallback)
    }
    return () => {
      active = false
      animator.current = undefined
      idleDraw.current = undefined
      observer.disconnect()
      reduced.removeEventListener('change', paint)
      if (background) background.onload = null
      cancelAnimationFrame(frame)
      webglCanvas?.removeEventListener('webglcontextlost', lost)
      engine?.dispose()
    }
  }, [track, view])

  function chooseView(next: BoardView) {
    if (next !== view) setReadyTrack(undefined)
    setFailed(false)
    setView(next)
    rememberBoardView(next)
  }
  function down(event: PointerEvent<HTMLDivElement>) {
    if (!swipe || !event.isPrimary || event.button !== 0) return
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const anchor = pointer.current
    if (!anchor || !swipe || anchor.id !== event.pointerId) return
    const dx = event.clientX - anchor.x, dy = event.clientY - anchor.y
    const vertical = track.orientation === 'vertical'
    const along = vertical ? dx : dy
    if (Math.abs(along) < 17 || Math.abs(along) <= Math.abs(vertical ? dy : dx)) return
    pointer.current = undefined
    if (vertical) onAction(along < 0 ? 'left' : 'right')
    else onAction(along < 0 ? 'jump' : 'slide')
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current?.id === event.pointerId) pointer.current = undefined
  }
  const visible3D = view === '3d' && readyTrack === track
  return <>
    <div data-testid="runner-scene" ref={surface} className="runner-scene" aria-label={label} role="img"
      data-view={visible3D ? '3d' : '2d'} data-swipe={swipe} onPointerDown={down} onPointerMove={move}
      onPointerUp={event => { move(event); release(event) }} onPointerCancel={release} onLostPointerCapture={release}>
      <canvas ref={flat} aria-hidden="true" />
      {view === '3d' && <canvas key={track.id} ref={spatial} className="runner-spatial" data-testid="runner-3d-canvas" aria-hidden="true" />}
      {picture.feedback && <span key={picture.feedback.tick} className="runner-effect-anchor" aria-hidden="true" ref={effectAnchor}>
        <PixelEffect effect={picture.feedback.effect} startedAt={picture.feedback.startedAt} size="1em" />
      </span>}
    </div>
    <div className="runner-view-switch segmented" role="group" aria-label={tr(locale, '赛道视图', 'Track view')}>
      {(['3d', '2d'] as const).map(mode => <button key={mode} type="button" aria-pressed={view === mode}
        onClick={() => chooseView(mode)}>{mode.toUpperCase()}</button>)}
    </div>
    {failed && <span className="runner-view-notice" role="status">{tr(locale, '三维画面暂不可用，已切到 2D。', '3D is unavailable. Switched to 2D.')}</span>}
  </>
}
