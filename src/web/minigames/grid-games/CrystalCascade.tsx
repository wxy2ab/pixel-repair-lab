import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { gamePoint, gameRect } from '../gameGeometry'
import { GridArcade, type GameProps } from './GridArcade'
import { COLS, ROWS, createCrystals, fallMs, landingY, moveCrystal, type CrystalMode, type CrystalMove, type Piece } from './crystals'

const modeKey = 'pixel-repair-lab:crystal-cascade:mode'
function savedMode(): CrystalMode {
  try { return localStorage.getItem(modeKey) === 'classic' ? 'classic' : 'cascade' } catch { return 'cascade' }
}
const palette = ['', '#69eedc', '#ffb05f', '#b69aff', '#ff799f', '#71baff', '#ffe77e']
const controls = [
  ['left', '左移', 'Left', 'M17 10H3m6-6-6 6 6 6'],
  ['right', '右移', 'Right', 'M3 10h14m-6-6 6 6-6 6'],
  ['rotate', '旋转', 'Rotate', 'M17 8a7 7 0 1 0-.8 6M17 3v5h-5'],
  ['down', '下移', 'Down', 'M10 3v14m-6-6 6 6 6-6'],
  ['drop', '速降', 'Drop', 'm4 3 6 5 6-5M4 9l6 5 6-5M4 18h12'],
] as const
const keys: Record<string, CrystalMove> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', ' ': 'drop',
}
function Preview({ piece }: { piece: Piece }) {
  const width = Math.max(...piece.cells.map(([x]) => x)) + 1
  const height = Math.max(...piece.cells.map(([, y]) => y)) + 1
  return <svg className="crystal-next" viewBox="0 0 4 3" aria-hidden="true">
    {piece.cells.map(([x, y], i) => <rect key={i} x={x + (4 - width) / 2} y={y + (3 - height) / 2}
      width=".9" height=".9" rx=".16" fill={palette[piece.color]} />)}
  </svg>
}

type Gesture = { x: number; y: number; id: number; step: number; moved: boolean }
export default function CrystalCascade({ locale, level, onComplete }: GameProps) {
  const zh = locale === 'zh'
  const newGame = (mode: CrystalMode) => createCrystals(level, level ? undefined : Math.floor(Math.random() * 2 ** 32), mode)
  const [game, setGame] = useState(() => newGame(savedMode()))
  const [running, setRunning] = useState<'ready' | 'playing' | 'paused'>('ready')
  const { score, lines, status, mode, piece, next, board, target, chain, index, clearedRows } = game
  const phase = status === 'playing' ? running : status
  const gesture = useRef<Gesture | null>(null)
  const repeat = useRef<number | undefined>(undefined)
  const repeated = useRef(false)
  const active = phase === 'ready' || phase === 'playing'
  const interval = fallMs(game)
  const move = useCallback((action: CrystalMove) => {
    if (!active) return
    setRunning('playing')
    setGame(old => moveCrystal(old, action))
  }, [active])

  function stopHold() {
    window.clearTimeout(repeat.current)
    repeat.current = undefined
  }
  function resetInput() {
    stopHold()
    gesture.current = null
  }
  function toggle() {
    resetInput()
    setRunning(old => old === 'playing' ? 'paused' : 'playing')
  }
  function restart() {
    resetInput()
    setRunning('ready')
    setGame(newGame(mode))
  }
  function chooseMode(nextMode: CrystalMode) {
    if (nextMode === mode) return
    setGame(old => ({ ...old, mode: nextMode }))
    try { localStorage.setItem(modeKey, nextMode) } catch { /* Keep the choice for this game. */ }
  }
  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setInterval(() => move('tick'), interval)
    return () => window.clearInterval(timer)
  }, [phase, index, interval, move])
  useEffect(() => resetInput, [index, active])
  useEffect(() => {
    function pause() {
      resetInput()
      setRunning(old => old === 'playing' ? 'paused' : old)
    }
    function visibility() { if (document.hidden) pause() }
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, dialog, [contenteditable]'))) return
      if (event.key.toLowerCase() === 'p') {
        if (!event.repeat) toggle()
        return
      }
      const action = keys[event.key]
      if (!active || !action) return
      if (action === 'drop' && event.target instanceof Element && event.target.closest('a, button, summary')) return
      event.preventDefault()
      if (!event.repeat || (action !== 'drop' && action !== 'rotate')) move(action)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [active, move])

  function hold(event: PointerEvent<HTMLButtonElement>, action: CrystalMove) {
    if (!event.isPrimary || event.button !== 0) return
    stopHold()
    // A tap may replace the controls with Play again. Commit on click so the
    // same finger cannot lift over the new button and start a second round.
    repeated.current = false
    if (action === 'rotate' || action === 'drop') return
    event.currentTarget.setPointerCapture(event.pointerId)
    function again() {
      repeated.current = true
      move(action)
      repeat.current = window.setTimeout(again, 85)
    }
    repeat.current = window.setTimeout(again, 210)
  }
  function drag(event: PointerEvent<HTMLDivElement>, release = false) {
    const start = gesture.current
    if (!start || event.pointerId !== start.id) return
    const point = gamePoint(event.currentTarget, event.clientX, event.clientY)
    const dx = point.x - start.x, dy = point.y - start.y
    if (dy > Math.max(26, start.step * 1.35) && dy > Math.abs(dx)) {
      gesture.current = null
      move('drop')
      return
    }
    const steps = Math.min(COLS, Math.floor(Math.abs(dx) / start.step))
    for (let i = 0; i < steps; i++) move(dx < 0 ? 'left' : 'right')
    if (steps) {
      start.moved = true
      start.x += Math.sign(dx) * steps * start.step
    }
    if (release) {
      if (!start.moved && Math.abs(dy) < 16) move('rotate')
      gesture.current = null
    }
  }

  const colors = board.map(n => palette[n] || null)
  const ghost = new Set<number>(), current = new Set<number>()
  if (status === 'playing') {
    const bottom = landingY(game)
    for (const [dx, dy] of piece.cells) {
      const i = (piece.y + dy) * COLS + piece.x + dx
      colors[i] = palette[piece.color]
      current.add(i)
      ghost.add((bottom + dy) * COLS + piece.x + dx)
    }
  }
  const action = running === 'playing' ? (zh ? '暂停' : 'Pause') : running === 'paused' ? (zh ? '继续' : 'Resume') : (zh ? '开始' : 'Start')
  const message = phase === 'won' ? (zh ? '目标达成，通关！' : 'Goal reached!')
    : phase === 'lost' ? (zh ? '晶块已堆到顶部。' : 'The shaft is full.')
    : phase === 'paused' ? (zh ? '已暂停' : 'Paused')
    : mode === 'cascade' && chain > 1 ? (zh ? chain + ' 次连锁！' : chain + ' cascades!')
    : level === 1 && phase === 'ready' ? (zh ? '点「速降」，填满底行。' : 'Tap Drop to fill the bottom row.')
    : target ? (zh ? '再消除 ' + (target - lines) + ' 行即可通关。' : 'Clear ' + (target - lines) + ' more to win.')
    : (zh ? '每消除 3 行，下落速度加快。' : 'Speed rises every 3 rows.')

  return <GridArcade game="crystal-cascade" locale={locale} phase={phase} cols={COLS} rows={ROWS} hit={clearedRows}
    colors={colors} onComplete={onComplete} restart={restart} message={message}
    tools={<>
      {status === 'playing' && <button className="crystal-start" type="button" onClick={toggle}>{action}</button>}
      <div className="crystal-modes" role="group" aria-label={zh ? '消行模式' : 'Row clearing mode'}>
        <button type="button" aria-pressed={mode === 'cascade'} onClick={() => chooseMode('cascade')}>
          {zh ? '连锁模式' : 'Cascade'}
        </button>
        <button type="button" aria-pressed={mode === 'classic'} onClick={() => chooseMode('classic')}>
          {zh ? '经典模式' : 'Classic'}
        </button>
      </div>
    </>}
    stats={<>
      <span>{zh ? '得分' : 'Score'}<b>{score}</b></span>
      <span>{zh ? '消行' : 'Rows'}<b>{lines}{target ? ' / ' + target : ''}</b></span>
      <span>{zh ? '下一块' : 'Next'}<Preview piece={next} /></span>
    </>}
    controls={controls.map(([id, cn, en, path]) => <button key={id} type="button" data-move={id}
      aria-label={zh ? cn : en} disabled={!active} onPointerDown={e => hold(e, id)}
      onPointerUp={stopHold} onLostPointerCapture={stopHold} onPointerCancel={stopHold}
      onClick={e => { if (!e.detail || !repeated.current) move(id) }}>
      <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
      {zh ? cn : en}
    </button>)}
    help={<>
      <p>{mode === 'classic'
        ? (zh ? '每消除一行，上方各行整体下移一格，行内空隙保留。' : 'Each cleared row moves the rows above down one step, keeping all gaps intact.')
        : (zh ? '填满整行后，晶块会分列下落。连锁消行得分更高。' : 'Fill a row to release the crystals above. Chain clears for extra points.')}</p>
      <p>{zh ? '点按旋转，左右拖动，下滑速降。' : 'Tap to rotate, drag to move, swipe down to drop.'}</p>
      <p className="grid-keys">{zh ? '← → 移动 · ↑ 旋转 · ↓ 下移 · 空格速降 · P 暂停' : '← → move · ↑ rotate · ↓ down · Space drop · P pause'}</p>
    </>}
    boardProps={{
      role: 'group', tabIndex: 0, 'aria-label': zh ? '晶格矿井' : 'Crystal shaft',
      onPointerDown: e => {
        if (!active || !e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        gesture.current = { ...gamePoint(e.currentTarget, e.clientX, e.clientY), id: e.pointerId, moved: false,
          step: Math.max(14, gameRect(e.currentTarget).width / COLS * .8) }
      },
      onPointerMove: e => drag(e), onPointerUp: e => drag(e, true),
      onPointerCancel: resetInput, onContextMenu: e => e.preventDefault(),
    }}>
    {colors.map((color, i) => <div key={i} className="crystal-slot" data-active={current.has(i) || undefined}
      data-ghost={!color && ghost.has(i) || undefined} aria-hidden="true" style={{ color: color ?? palette[piece.color] }}>
      {color && <i />}
    </div>)}
    {clearedRows.map((row, j) => <div key={index + '-' + j} className="crystal-clear" aria-hidden="true" style={{ top: row * 100 / ROWS + '%' }} />)}
    {phase === 'paused' && <div className="crystal-paused">{zh ? '已暂停' : 'Paused'}</div>}
  </GridArcade>
}
