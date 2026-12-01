import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { TowerDefenseConfig, TowerState } from '../shared/towerDefense'
import type { Locale } from '../shared/types'
import type { BoardView } from './boardViewPreference'
import { gameSoundEnabled, playGameSound } from './challengeSound'
import { flatBoard, paintTowerMap, type TowerFrame } from './towerDefenseArt'
import type { createTowerMap3D } from './towerDefense3d'
import { towerTurnSounds } from './towerDefenseSound'
import { tr } from './text'
import { useSceneIdle } from './useSceneIdle'
import './tower-defense-scene.css'

type SceneProps = {
  config: TowerDefenseConfig
  state: TowerState
  view: BoardView
  selected?: string | null
  onSelect: (pad: string) => void
  locale: Locale
  onViewFallback: () => void
  stepMs?: number
  idle: boolean
}

export function TowerDefenseScene({ config, state, view, selected, onSelect, locale, onViewFallback, stepMs = 350, idle }: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const flat = useRef<HTMLCanvasElement>(null)
  const spatial = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const [ready, setReady] = useState<TowerDefenseConfig>()
  const animator = useRef<() => void>(undefined)
  const idleDraw = useRef<(time: number) => void>(undefined)
  useSceneIdle(host, idle && view === '3d' && ready === config, idleDraw)
  const fallback = useRef(onViewFallback)
  const picture = useRef({ state, previous: state, config, selected, start: 0, duration: 0 })
  const sounds = useRef<ReturnType<typeof towerTurnSounds>>([])

  useLayoutEffect(() => { fallback.current = onViewFallback }, [onViewFallback])
  useLayoutEffect(() => {
    const old = picture.current
    if (old.state !== state || config !== old.config) {
      const sequential = old.config === config && old.state.turn + 1 === state.turn
      sounds.current = sequential && gameSoundEnabled() ? towerTurnSounds(config, old.state, state) : []
      picture.current = { config, state, previous: sequential ? old.state : state, selected,
        start: performance.now(), duration: sequential ? Math.max(0, stepMs) : 0 }
    } else {
      picture.current.selected = selected
    }
    animator.current?.()
  }, [config, state, selected, stepMs])

  useLayoutEffect(() => {
    const surface = host.current!, canvas = flat.current!
    // A disposed WebGL context cannot be reused when switching directly to another map.
    const webgl = view === '3d' ? document.createElement('canvas') : undefined
    if (webgl) {
      webgl.dataset.testid = 'tower-3d-canvas'
      spatial.current?.appendChild(webgl)
    }
    const pen = canvas.getContext('2d')
    let active = true, pending = 0, width = 1, height = 1, ratio = 1
    let engine: ReturnType<typeof createTowerMap3D> | undefined
    function positions() {
      const layout = flatBoard(config, width, height)
      const project = engine ? engine.project : layout.project
      const pads = config.pads.map(pad => ({ pad, pos: project(pad) }))
      for (const { pad, pos } of pads) {
        const button = buttons.current.get(pad.id)
        if (!button) continue
        const next = project({ x: pad.x + 1, y: pad.y })
        const tile = Math.hypot(next.x - pos.x, next.y - pos.y)
        // Expand into empty space on touch screens while keeping adjacent tap targets distinct.
        const separation = Math.min(...pads.filter(other => other.pad !== pad)
          .map(other => Math.hypot(pos.x - other.pos.x, pos.y - other.pos.y)))
        const hit = Math.min(84, Math.max(44, tile * .94), separation - 1)
        button.style.left = pos.x + 'px'
        button.style.top = pos.y + 'px'
        button.style.setProperty('--tower-hit', hit + 'px')
        button.style.setProperty('--tower-badge-y', Math.min(hit / 2 - 4, tile * (engine ? .23 : .31)) + 'px')
      }
    }
    function unavailable() {
      if (!active) return
      setReady(undefined)
      fallback.current()
    }
    function lost(event: Event) { event.preventDefault(); unavailable() }
    function clearHiddenSounds() { if (document.hidden) sounds.current = [] }
    function paint() {
      cancelAnimationFrame(pending)
      if (!active || picture.current.config !== config) return
      const { state, previous, selected, start, duration } = picture.current
      const amount = duration ? Math.min(1, Math.max(0, (performance.now() - start) / duration)) : 1
      const frame: TowerFrame = { state, previous, selected, amount }
      if (engine) {
        try { engine.paint(frame) } catch { unavailable(); return }
      } else if (pen) {
        pen.setTransform(ratio, 0, 0, ratio, 0, 0)
        paintTowerMap(pen, width, height, config, frame)
      }
      if (!surface.isConnected || document.hidden || !gameSoundEnabled()) sounds.current = []
      while (sounds.current.length && sounds.current[0].at <= amount) playGameSound(sounds.current.shift()!.cue)
      if (amount < 1) pending = requestAnimationFrame(paint)
    }
    function resize() {
      width = Math.max(1, surface.clientWidth)
      height = Math.max(1, surface.clientHeight)
      ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      engine?.resize(width, height, ratio)
      positions()
      paint()
    }
    setReady(undefined)
    animator.current = paint
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    document.addEventListener('visibilitychange', clearHiddenSounds)
    if (view === '3d' && webgl) {
      webgl.addEventListener('webglcontextlost', lost)
      void import('./towerDefense3d').then(({ createTowerMap3D }) => {
        if (!active) return
        engine = createTowerMap3D(webgl, config)
        idleDraw.current = time => {
          const { start, duration } = picture.current
          try { engine?.ambient(time, performance.now() >= start + duration) } catch { unavailable() }
        }
        resize()
        setReady(config)
      }).catch(unavailable)
    }
    return () => {
      active = false
      animator.current = undefined
      idleDraw.current = undefined
      cancelAnimationFrame(pending)
      observer.disconnect()
      document.removeEventListener('visibilitychange', clearHiddenSounds)
      webgl?.removeEventListener('webglcontextlost', lost)
      engine?.dispose()
      webgl?.remove()
    }
  }, [config, view])

  const rendered = ready === config && view === '3d' ? '3d' : '2d'
  return <div className="tower-board-scene" ref={host} data-testid="tower-scene" data-view={rendered} data-setting={config.setting ?? 'freight'}
    role="group" aria-label={tr(locale, '维修站防守地图', 'Workshop defense map')}
    style={{ '--tower-aspect': Math.max(1, Math.min(2.1, (config.width + .55) / (config.height + .55))) } as CSSProperties}>
    <canvas className="tower-flat-canvas" ref={flat} aria-hidden="true" />
    {view === '3d' && <div className="tower-spatial-canvas" ref={spatial} aria-hidden="true" />}
    {config.pads.map(pad => <button type="button" className="tower-pad-hit" key={pad.id}
      ref={node => { if (node) buttons.current.set(pad.id, node); else buttons.current.delete(pad.id) }}
      aria-label={tr(locale, '塔位 ', 'Tower pad ') + pad.id} aria-pressed={pad.id === selected}
      data-testid={'tower-pad-' + pad.id} onClick={() => onSelect(pad.id)}>
      <span>{pad.id}</span>
    </button>)}
  </div>
}

export default TowerDefenseScene
