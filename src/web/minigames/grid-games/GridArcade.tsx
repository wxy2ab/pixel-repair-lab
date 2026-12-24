import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { ContinueCampaign } from '../MiniGameScreen'
import type { createGridScene, GridFrame } from './gridScene'
import './grid-arcade.css'

export type GameProps = { locale: Locale; level?: number; onComplete?: () => void }
type ArcadeProps = GridFrame & Omit<GameProps, 'level'> & {
  game: 'minesweeper' | 'crystal-cascade'
  cols: number; rows: number
  phase: 'ready' | 'playing' | 'paused' | 'won' | 'lost'
  restart: () => void
  tools?: ReactNode; stats: ReactNode; controls: ReactNode
  message: string; help: ReactNode
  boardProps: HTMLAttributes<HTMLDivElement>
  children: ReactNode
}

export function GridArcade({ game, cols, rows, colors, hit, phase, restart, locale, onComplete, tools,
  stats, controls, message, help, boardProps, children }: ArcadeProps) {
  const zh = locale === 'zh'
  const viewKey = 'pixel-repair-lab:' + game + ':view'
  const [use3d, set3d] = useState(() => {
    try { return localStorage.getItem(viewKey) === '3d' } catch { return false }
  })
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const consoleRef = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pressedResult = useRef(false)
  const scene = useRef<ReturnType<typeof createGridScene> | null>(null)
  const frame = useRef<GridFrame>({ colors, hit })
  const finished = phase === 'won' || phase === 'lost'
  useEffect(() => { if (phase === 'won') onComplete?.() }, [phase, onComplete])
  useLayoutEffect(() => {
    const panel = consoleRef.current
    if (phase === 'playing' && panel && !panel.closest('[data-fullscreen]')) {
      panel.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [phase])

  function changeView(active: boolean) {
    set3d(active)
    setFailed(false)
    try { localStorage.setItem(viewKey, active ? '3d' : '2d') } catch { /* Session only. */ }
  }

  // A view change replaces only the drawing layer. Touch targets and game state stay mounted.
  useLayoutEffect(() => {
    const surface = canvas.current
    if (!surface || !use3d) return
    let disposed = false
    function fallback() {
      if (disposed) return
      set3d(false)
      setFailed(true)
    }
    surface.addEventListener('webglcontextlost', fallback)
    void import('./gridScene').then(({ createGridScene }) => {
      if (disposed) return
      scene.current = createGridScene(surface, game === 'minesweeper' ? 'survey-cap' : 'cascade-gem', cols, rows)
      scene.current.update(frame.current)
      setReady(true)
    }).catch(fallback)
    return () => {
      disposed = true
      surface.removeEventListener('webglcontextlost', fallback)
      scene.current?.dispose()
      scene.current = null
      setReady(false)
    }
  }, [use3d, game, cols, rows])
  useLayoutEffect(() => {
    frame.current = { colors, hit }
    scene.current?.update(frame.current)
  }, [colors, hit])

  return <section ref={consoleRef} className="grid-arcade" data-game={game} data-phase={phase}
    style={{ '--cols': cols, '--rows': rows } as CSSProperties}>
    <div className="grid-console">
      <div className="grid-tools">
        <div className="grid-views" role="group" aria-label={zh ? '视图' : 'View'}>
          <button type="button" aria-pressed={!use3d} onClick={() => changeView(false)}>2D</button>
          <button type="button" aria-pressed={use3d} onClick={() => changeView(true)}>3D</button>
        </div>
        {tools}
        <button type="button" className="grid-restart" onClick={restart} aria-label={zh ? '重新开始' : 'Restart'}>
          <Icon name="refresh" size={19} /><span>{zh ? '重开' : 'Restart'}</span>
        </button>
      </div>
      <div className="grid-stats">{stats}</div>
      <div className="grid-play">
        <div className="grid-board" {...boardProps} data-view={ready && use3d ? '3d' : '2d'}>
          {use3d && <canvas key={cols} ref={canvas} aria-hidden="true" />}
          {children}
        </div>
      </div>
      <div className="grid-controls"
        onPointerDownCapture={event => { if (event.isPrimary) pressedResult.current = finished }}
        onClickCapture={event => {
          // Gravity or a held control can end a round before the finger lifts.
          // A result button needs its own press. Keyboard activation has detail 0.
          if (finished && event.detail && !pressedResult.current) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}>{finished ? <>
        <button type="button" onClick={restart}><Icon name="refresh" />{zh ? '再玩一次' : 'Play again'}</button>
        {phase === 'won' && <ContinueCampaign />}
      </> : controls}</div>
      <div className="grid-notes">
        <strong role="status">{message}</strong>
        {failed && <span role="alert">{zh ? '3D 暂不可用，已切回 2D。' : '3D unavailable. Using 2D.'}</span>}
        <div className="grid-help">{help}</div>
      </div>
    </div>
  </section>
}
