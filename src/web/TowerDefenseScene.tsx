import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { TowerDefenseConfig, TowerState } from '../shared/towerDefense'
import type { Locale } from '../shared/types'
import type { BoardView } from './boardViewPreference'
import { gameSoundEnabled, playGameSound } from './challengeSound'
import { flatBoard, paintTowerMap, towerTurnBursts, type TowerFrame } from './towerDefenseArt'
import { drawPixelEffect, pixelEffectSprites, pixelMotionReduced } from './pixelEffectSprites'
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
  padMenu?: ReactNode
  onDismiss?: () => void
  hint?: string
  locale: Locale
  onViewFallback: () => void
  stepMs?: number
  idle: boolean
}

export function TowerDefenseScene({ config, state, view, selected, onSelect, padMenu, onDismiss, hint, locale, onViewFallback, stepMs = 350, idle }: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const flat = useRef<HTMLCanvasElement>(null)
  const spatial = useRef<HTMLDivElement>(null)
  const spatialEffects = useRef<HTMLCanvasElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const [ready, setReady] = useState<TowerDefenseConfig>()
  const animator = useRef<() => void>(undefined)
  const idleDraw = useRef<(time: number) => void>(undefined)
  useSceneIdle(host, idle && view === '3d' && ready === config, idleDraw)
  const fallback = useRef(onViewFallback)
  const picture = useRef({ state, previous: state, config, selected, start: 0, duration: 0, moving: false })
  const sounds = useRef<ReturnType<typeof towerTurnSounds>>([])
  const bursts = useRef<(ReturnType<typeof towerTurnBursts>[number] & { startedAt: number })[]>([])

  // Choose a position beside the actual projected pad, including on rotated 3D maps.
  // Prefer space that leaves the other pads accessible for switching towers.
  function placeMenu() {
    const panel = menu.current, board = host.current
    const padId = picture.current.selected
    const pad = padId && buttons.current.get(padId)
    if (!panel || !board || !pad) return
    const x = pad.offsetLeft, y = pad.offsetTop, gap = Math.min(26, pad.offsetWidth / 2) + 4
    const margin = 4
    const width = Math.min(270, Math.max(205, board.clientWidth * .54), board.clientWidth - 2 * margin)
    const sideRoom = Math.max(x, board.clientWidth - x) - gap - margin
    const endRoom = Math.max(y, board.clientHeight - y) - gap - margin
    // On a small map a tall list can cover a central pad whichever side it opens on.
    // Scroll it above/below that pad, or use a narrower column beside it on short maps.
    const narrow = sideRoom < width && endRoom < 130 && sideRoom >= 100
    panel.style.width = (narrow ? sideRoom : width) + 'px'
    panel.style.setProperty('--tower-menu-columns', narrow ? '1' : '2')
    panel.style.setProperty('--tower-menu-height', !narrow && sideRoom < width ? Math.max(92, endRoom) + 'px' : '100%')
    const w = panel.offsetWidth, h = panel.offsetHeight
    const positions = [
      [x + gap, y - h / 2], [x - gap - w, y - h / 2],
      [x - w / 2, y - gap - h], [x - w / 2, y + gap],
    ]
    let best = Infinity
    for (const [idealX, idealY] of positions) {
      const left = Math.max(margin, Math.min(idealX, board.clientWidth - w - margin))
      const top = Math.max(margin, Math.min(idealY, board.clientHeight - h - margin))
      let score = Math.abs(left - idealX) + Math.abs(top - idealY)
      for (const other of buttons.current.values()) {
        const radius = Math.min(16, other.offsetWidth / 2)
        if (other.offsetLeft + radius > left && other.offsetLeft - radius < left + w &&
            other.offsetTop + radius > top && other.offsetTop - radius < top + h) score += other === pad ? 10000 : 1000
      }
      if (score < best) {
        best = score
        panel.style.left = left + 'px'
        panel.style.top = top + 'px'
      }
    }
  }

  function dismissMenu() {
    if (selected && menu.current?.contains(document.activeElement)) buttons.current.get(selected)?.focus({ preventScroll: true })
    onDismiss?.()
  }

  useLayoutEffect(() => { fallback.current = onViewFallback }, [onViewFallback])
  useLayoutEffect(() => {
    const old = picture.current
    if (old.state.turn !== state.turn || config !== old.config) {
      const sequential = old.config === config && old.state.turn + 1 === state.turn
      const now = performance.now()
      sounds.current = sequential && gameSoundEnabled() ? towerTurnSounds(config, old.state, state) : []
      const moving = sequential && !document.hidden && !pixelMotionReduced()
      // A step taken early skips the previous turn's pending hits. Let visible bursts finish.
      bursts.current = moving ? [
        ...bursts.current.filter(burst => burst.startedAt <= now && now < burst.startedAt + pixelEffectSprites[burst.effect].duration),
        ...towerTurnBursts(config, old.state, state).map(burst => ({ ...burst, startedAt: now + burst.start * Math.max(0, stepMs) })),
      ].slice(-5) : []
      picture.current = { config, state, previous: sequential ? old.state : state, selected, moving,
        start: now, duration: sequential ? Math.max(0, stepMs) : 0 }
    } else {
      picture.current.state = state
      picture.current.selected = selected
    }
    animator.current?.()
  }, [config, state, selected, stepMs])

  const showingMenu = Boolean(padMenu)
  useLayoutEffect(() => {
    if (!menu.current || !showingMenu) return
    placeMenu()
    const observer = new ResizeObserver(placeMenu)
    observer.observe(menu.current)
    return () => observer.disconnect()
  }, [selected, showingMenu])

  useLayoutEffect(() => {
    const surface = host.current!, canvas = flat.current!
    // A disposed WebGL context cannot be reused when switching directly to another map.
    const webgl = view === '3d' ? document.createElement('canvas') : undefined
    if (webgl) {
      webgl.dataset.testid = 'tower-3d-canvas'
      spatial.current?.appendChild(webgl)
    }
    const pen = canvas.getContext('2d')
    const overlay = spatialEffects.current, overlayPen = overlay?.getContext('2d')
    let overlayDirty = false
    let active = true, pending = 0, width = 1, height = 1, ratio = 1
    let engine: ReturnType<typeof createTowerMap3D> | undefined
    let layout = flatBoard(config, width, height), burstSize = 32
    function positions() {
      layout = flatBoard(config, width, height)
      const project = engine ? engine.project : layout.project
      const origin = project({ x: 0, y: 0 }), neighbor = project({ x: 1, y: 0 })
      const tile = Math.hypot(neighbor.x - origin.x, neighbor.y - origin.y)
      burstSize = Math.max(20, Math.min(86, tile * .98))
      const pads = config.pads.map(pad => ({ pad, pos: project(pad) }))
      for (const { pad, pos } of pads) {
        const button = buttons.current.get(pad.id)
        if (!button) continue
        // Expand into empty space on touch screens while keeping adjacent tap targets distinct.
        const separation = Math.min(...pads.filter(other => other.pad !== pad)
          .map(other => Math.hypot(pos.x - other.pos.x, pos.y - other.pos.y)))
        const hit = Math.min(84, Math.max(44, tile * .94), separation - 1)
        button.style.left = pos.x + 'px'
        button.style.top = pos.y + 'px'
        button.style.setProperty('--tower-hit', hit + 'px')
        button.style.setProperty('--tower-badge-y', Math.min(hit / 2 - 4, tile * (engine ? .23 : .31)) + 'px')
      }
      placeMenu()
    }
    function unavailable() {
      if (!active) return
      setReady(undefined)
      fallback.current()
    }
    function lost(event: Event) { event.preventDefault(); unavailable() }
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    function stopEffects() {
      if (document.hidden) sounds.current = []
      if (document.hidden || motion.matches) {
        bursts.current = []
        picture.current.moving = false
        paint()
      }
    }
    function paint() {
      cancelAnimationFrame(pending)
      if (!active || picture.current.config !== config) return
      const { state, previous, selected, start, duration, moving } = picture.current
      const now = performance.now()
      const amount = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
      const frame: TowerFrame = { state, previous, selected, amount }
      if (moving && duration > 0) frame.effects = { now, start, duration }
      let particles = false
      if (engine) {
        try { particles = engine.paint(frame) } catch { unavailable(); return }
      } else if (pen) {
        pen.setTransform(ratio, 0, 0, ratio, 0, 0)
        particles = paintTowerMap(pen, width, height, config, frame)
      }
      if (engine && overlayPen && (overlayDirty || bursts.current.length)) {
        overlayPen.setTransform(ratio, 0, 0, ratio, 0, 0)
        overlayPen.clearRect(0, 0, width, height)
        overlayDirty = bursts.current.length > 0
      }
      const effectsPen = engine ? overlayPen : pen
      if (bursts.current.length) {
        bursts.current = bursts.current.filter(burst => now < burst.startedAt + pixelEffectSprites[burst.effect].duration)
        if (effectsPen) for (const burst of bursts.current) {
          if (now < burst.startedAt) continue
          const pos = engine ? engine.project(burst.at, burst.height) :
            layout.project({ x: burst.at.x, y: burst.at.y - burst.height * .22 })
          drawPixelEffect(effectsPen, burst.effect, (now - burst.startedAt) / pixelEffectSprites[burst.effect].duration, pos.x, pos.y, burstSize)
        }
      }
      if (!surface.isConnected || document.hidden || !gameSoundEnabled()) sounds.current = []
      while (sounds.current.length && sounds.current[0].at <= amount) playGameSound(sounds.current.shift()!.cue)
      if (amount < 1 || bursts.current.length || particles) pending = requestAnimationFrame(paint)
    }
    function resize() {
      width = Math.max(1, surface.clientWidth)
      height = Math.max(1, surface.clientHeight)
      ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      if (overlay) { overlay.width = canvas.width; overlay.height = canvas.height }
      engine?.resize(width, height, ratio)
      positions()
      paint()
    }
    setReady(undefined)
    animator.current = paint
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    document.addEventListener('visibilitychange', stopEffects)
    motion.addEventListener('change', stopEffects)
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
      document.removeEventListener('visibilitychange', stopEffects)
      motion.removeEventListener('change', stopEffects)
      webgl?.removeEventListener('webglcontextlost', lost)
      engine?.dispose()
      webgl?.remove()
    }
  }, [config, view])

  const rendered = ready === config && view === '3d' ? '3d' : '2d'
  return <div className="tower-board-scene" ref={host} data-testid="tower-scene" data-view={rendered} data-setting={config.setting ?? 'freight'}
    role="group" aria-label={tr(locale, '维修站防守地图', 'Workshop defense map')}
    onClick={event => { if (showingMenu && event.target === event.currentTarget) dismissMenu() }}
    onKeyDown={event => { if (showingMenu && event.key === 'Escape') { event.stopPropagation(); dismissMenu() } }}
    style={{ '--tower-aspect': Math.max(1, Math.min(2.1, (config.width + .55) / (config.height + .55))) } as CSSProperties}>
    <canvas className="tower-flat-canvas" ref={flat} aria-hidden="true" />
    {view === '3d' && <>
      <div className="tower-spatial-canvas" ref={spatial} aria-hidden="true" />
      <canvas className="tower-spatial-effects" ref={spatialEffects} aria-hidden="true" />
    </>}
    {hint && <span className="tower-map-hint">{hint}</span>}
    {config.pads.map(pad => <button type="button" className="tower-pad-hit" key={pad.id}
      ref={node => { if (node) buttons.current.set(pad.id, node); else buttons.current.delete(pad.id) }}
      aria-label={tr(locale, '塔位 ', 'Tower pad ') + pad.id} aria-pressed={pad.id === selected}
      aria-controls={pad.id === selected && showingMenu ? menuId : undefined}
      data-testid={'tower-pad-' + pad.id} onClick={event => {
        onSelect(pad.id)
        if (event.detail === 0) requestAnimationFrame(() => menu.current?.focus({ preventScroll: true }))
      }}>
      <span>{pad.id}</span>
    </button>)}
    {showingMenu && <div className="tower-pad-menu" id={menuId} ref={menu} tabIndex={-1} role="group" data-testid="tower-pad-menu"
      aria-label={tr(locale, `塔位 ${selected} 的操作`, `Actions for pad ${selected}`)}>
      {padMenu}
      <button type="button" className="tower-menu-close" data-testid="tower-menu-close" onClick={dismissMenu}
        aria-label={tr(locale, '关闭塔位菜单', 'Close tower menu')}>×</button>
    </div>}
  </div>
}

export default TowerDefenseScene
