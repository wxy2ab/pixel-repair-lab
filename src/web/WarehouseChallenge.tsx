import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { initialSnapshot, moveGridPlayer } from '../engine/snapshot'
import type { Direction, GridLevel, GridSnapshot, Locale, Position, RunIssue } from '../shared/types'
import { warehouseParked, warehousePushDestination, warehouseTapRoute } from '../shared/warehouse'
import type { WarehouseSearchMode } from '../shared/warehouseSolver'
import { ArenaConsolePanel, ArenaConsoleToggle, useArenaConsole } from './ArenaConsole'
import { MapShortcutGuide } from './ArenaMapShortcuts'
import { ArenaMapWorkspace } from './ArenaMapWorkspace'
import { Board } from './Board'
import { useClassroom } from './Classroom'
import { CodeField } from './CodeField'
import type { GridChallengeDraft } from './challengeDraft'
import { gridGoalReplayEvidence } from './goalReplayEvidence'
import { GridProgram, type GridLessonProps } from './GridLesson'
import { PlayToolbar, useTrailPreference } from './PlayToolbar'
import { SaveMovesToCode } from './SaveMovesToCode'
import { useWarehouseArrival, warehouseDeliveryText, WarehousePads, WarehouseReceipt } from './WarehouseFeedback'
import { playGameSound } from './challengeSound'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { gridMoveSound } from './gridSounds'
import { solveWarehouseDraft } from './solveWarehouseDraft'
import { useWarehouseCornerUnlock } from './useWarehouseCornerUnlock'
import { runIssueText, tr } from './text'
import './warehouse-challenge.css'

const arrows = {
  up: ['↑', '向上', 'Move up'], left: ['←', '向左', 'Move left'],
  down: ['↓', '向下', 'Move down'], right: ['→', '向右', 'Move right'],
} as const
const pathDirections: Record<string, Direction> = { u: 'up', d: 'down', l: 'left', r: 'right' }
const autoWalkStepMs = 220
const keys = new Map<string, Direction>([['ArrowUp', 'up'], ['ArrowDown', 'down'], ['ArrowLeft', 'left'], ['ArrowRight', 'right']])
type ManualTurn = { state: GridSnapshot; pushes: number; direction?: Direction }
const solveMessages = {
  searching: ['正在求解…', 'Finding a route…'],
  expanding: ['正在扩大搜索范围…', 'Searching more positions…'],
  unsolvable: ['当前局面无解，可以撤销或重新开始。', 'These crates cannot reach all the bays. Undo a move or restart.'],
  limit: ['暂时没找到路线。', 'No route found yet.'],
  expandedLimit: ['扩大范围后仍未找到路线。可以继续手动推箱。', 'The wider search found no route. You can keep pushing by hand.'],
  overBudget: ['找到的路线超过剩余回合，可以撤销或重新开始。', 'The route needs more turns than remain. Undo a move or restart.'],
  error: ['求解中断了，可以再试一次。', 'The search was interrupted. Try again.'],
} as const

// Mixed-objective or multi-map imports use the grid runner, which checks every objective on every map.
export function isDirectWarehouse(level: GridLevel) {
  return level.warehouse && level.objectives.length === 1 && level.objectives[0].type === 'parkBoxes'
    && warehouseParked(level.warehouse.boxes, level.warehouse.targets) < level.warehouse.targets.length
    && !level.variants?.length && !level.devices?.length && !level.enemies?.length
}

function advance(level: GridLevel, before: ManualTurn, direction: Direction): ManualTurn | RunIssue {
  const state = { ...before.state, boxes: [...before.state.boxes!] }
  const issue = moveGridPlayer(level, state, direction)
  if (issue) return issue
  return { state, pushes: before.pushes + (warehousePushDestination(before.state, state) ? 1 : 0), direction }
}

function restoreTurns(level: GridLevel, path: string): ManualTurn[] {
  const turns: ManualTurn[] = [{ state: initialSnapshot(level), pushes: 0 }]
  for (const letter of path) {
    if (!Object.hasOwn(pathDirections, letter)) break
    const next = advance(level, turns.at(-1)!, pathDirections[letter])
    if ('code' in next) break
    turns.push(next)
  }
  return turns
}

export default function WarehouseChallenge(props: GridLessonProps) {
  const { level, locale, challenge, onWin, onDraftChange } = props
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const draft = useRef<GridChallengeDraft>(props.initialDraft ?? { kind: 'grid', mode: 'cards', cards: [] })
  const [controls, setControls] = useState(draft.current.warehouse?.controls ?? 'direct')
  const [savedEditor, setSavedEditor] = useState<string>()
  const [runSavedCode, setRunSavedCode] = useState(false)
  const editor = useRef<HTMLTextAreaElement>(null)
  const [turns, setTurns] = useState(() => restoreTurns(level, draft.current.warehouse?.path ?? ''))
  const [issue, setIssue] = useState<RunIssue>()
  const last = turns.at(-1)!
  const targets = level.warehouse!.targets
  const parked = warehouseParked(last.state.boxes!, targets)
  const won = parked === targets.length
  const [beforeDelivery, setBeforeDelivery] = useState<ManualTurn>()
  const displayed = won && beforeDelivery ? beforeDelivery : last
  const { arrival } = useWarehouseArrival(controls === 'direct' ? level.warehouse : undefined, displayed.state)
  const trail = useTrailPreference()
  const classroom = useClassroom()
  const consoleControl = useArenaConsole('pixel-repair-lab:grid-console')
  const host = useRef<HTMLDivElement>(null)
  const remainingWalk = useRef<Direction[]>([])
  const { unlocked: solveUnlocked, onCellTap } = useWarehouseCornerUnlock(host)
  const activeSolve = useRef<AbortController | null>(null)
  const [solveStatus, setSolveStatus] = useState<keyof typeof solveMessages | 'idle' | 'playing'>('idle')
  const searchFinished = solveStatus === 'unsolvable' || solveStatus === 'expandedLimit'
  const stopWalk = useCallback(() => {
    remainingWalk.current = []
    activeSolve.current?.abort()
    activeSolve.current = null
    setSolveStatus(status => {
      if (status === 'expanding') return 'limit'
      if (status === 'searching' || status === 'playing') return 'idle'
      return status
    })
  }, [])

  // Let the score and receipt paint before starting the final sprite and crate animations.
  useLayoutEffect(() => {
    if (!beforeDelivery) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setBeforeDelivery(undefined))
    })
    return () => cancelAnimationFrame(frame)
  }, [beforeDelivery])

  function save(next: GridChallengeDraft) {
    draft.current = next
    onDraftChange?.(next)
  }

  function savePlay(nextControls: typeof controls, path: string) {
    save({ ...draft.current, warehouse: { controls: nextControls, path } })
  }

  function switchControls(next: typeof controls, run = false, path = draft.current.warehouse?.path ?? '') {
    if (next === controls) return
    stopWalk()
    challenge?.onStart()
    if (consoleControl.mapMode) consoleControl.setMapConsoleOpen(false)
    setRunSavedCode(run)
    setSavedEditor(undefined)
    setControls(next)
    savePlay(next, path)
  }

  function saveSource(source: string) {
    setSavedEditor(source)
    save({ ...draft.current, mode: 'python', source })
  }

  function restart() {
    stopWalk()
    setSolveStatus('idle')
    challenge?.onStart()
    setBeforeDelivery(undefined)
    setIssue(undefined)
    setTurns(restoreTurns(level, ''))
    savePlay('direct', '')
  }

  function takeStep(direction: Direction, history = turns) {
    const before = history.at(-1)!
    if (warehouseParked(before.state.boxes!, targets) === targets.length) return
    const next = advance(level, before, direction)
    if ('code' in next) { stopWalk(); setIssue(next); playGameSound('blocked'); return }
    const updated = [...history, next]
    if (!activeSolve.current) setSolveStatus('idle')
    setIssue(undefined)
    setTurns(updated)
    const complete = warehouseParked(next.state.boxes!, targets) === targets.length
    const cue = complete ? 'win' : gridMoveSound(level, before.state, next.state)
    if (cue) playGameSound(cue)
    const priorPath = (draft.current.warehouse?.path ?? '').slice(0, before.state.turn)
    savePlay('direct', complete ? '' : priorPath + direction[0])
    if (complete) {
      stopWalk()
      if (host.current?.querySelector('.station-viewport[data-view="2d"]') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setBeforeDelivery(before)
      }
      const frames = updated.slice(1).map(({ state, direction }) => ({ state, value: direction, line: 0, action: 'move' as const }))
      onWin()
      challenge?.onWin({ kind: 'grid', turns: next.state.turn, passed: 1, total: 1 }, restart,
        gridGoalReplayEvidence(level, { won: true, frames, final: next.state, passedCases: 1, totalCases: 1 }),
        warehouseDeliveryText(targets.length, next.state.turn, next.pushes))
    }
  }

  function move(direction: Direction) {
    stopWalk()
    takeStep(direction)
  }

  async function startSolving(history = turns, mode: WarehouseSearchMode = 'standard') {
    stopWalk()
    setIssue(undefined)
    const state = history.at(-1)!.state
    const controller = new AbortController()
    activeSolve.current = controller
    setSolveStatus(mode === 'expanded' ? 'expanding' : 'searching')
    try {
      const result = await solveWarehouseDraft({ level, state }, controller.signal, mode)
      if (controller.signal.aborted) return
      if (result.status !== 'solved' || state.turn + result.moves.length > (level.turnLimit ?? Infinity)) {
        activeSolve.current = null
        if (result.status === 'solved') setSolveStatus('overBudget')
        else if (result.status === 'limit' && mode === 'expanded') setSolveStatus('expandedLimit')
        else setSolveStatus(result.status)
        return
      }
      const [first, ...rest] = result.moves
      if (!first) { stopWalk(); return }
      setSolveStatus('playing')
      remainingWalk.current = rest
      takeStep(first, history)
    } catch {
      if (controller.signal.aborted) return
      activeSolve.current = null
      setSolveStatus('error')
    }
  }

  function solveFromProgram(moves: Direction[]) {
    const path = moves.map(dir => dir[0]).join('')
    const history = restoreTurns(level, path)
    const samePath = path === (draft.current.warehouse?.path ?? '')
    switchControls('direct', false, path)
    setTurns(history)
    setBeforeDelivery(undefined)
    if (samePath && (solveStatus === 'limit' || searchFinished)) return
    void startSolving(history)
  }

  function tapCell(cell: Position) {
    if (cell.x === 0 && cell.y === 0 && level.tiles[0][0] === '#') return
    stopWalk()
    if (won) return
    if (cell.x === last.state.player.x && cell.y === last.state.player.y) {
      setIssue(undefined)
      return
    }
    const [first, ...rest] = warehouseTapRoute(level.tiles, last.state, cell)
    if (!first) {
      setIssue({ code: 'noWalkingRoute' })
      playGameSound('blocked')
      return
    }
    remainingWalk.current = rest
    takeStep(first)
  }

  function clickCell(cell: Position) {
    if (level.tiles[cell.y]?.[cell.x] !== '.') return
    const distance = Math.abs(cell.x - last.state.player.x) + Math.abs(cell.y - last.state.player.y)
    if (distance > 1 && last.state.boxes?.some(box => box.x === cell.x && box.y === cell.y)) return
    tapCell(cell)
  }

  // Start the next step only after the previous position has reached the board and draft.
  const continueWalk = useEffectEvent(() => {
    if (!host.current?.isConnected) { stopWalk(); return }
    const direction = remainingWalk.current.shift()
    if (direction) takeStep(direction)
  })
  useLayoutEffect(() => {
    if (!remainingWalk.current.length) return
    const timer = window.setTimeout(continueWalk, autoWalkStepMs)
    return () => window.clearTimeout(timer)
  }, [last])
  useEffect(() => {
    const onVisibilityChange = () => { if (document.hidden) stopWalk() }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      remainingWalk.current = []
      activeSolve.current?.abort()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [stopWalk])

  function undo() {
    stopWalk()
    if (won || !last.state.turn) return
    setSolveStatus('idle')
    setIssue(undefined)
    setTurns(turns.slice(0, -1))
    playGameSound('undo')
    savePlay('direct', (draft.current.warehouse?.path ?? '').slice(0, last.state.turn - 1))
  }

  const switches = <div className="warehouse-play-modes segmented" role="group" aria-label={t('推箱方式', 'Sokoban controls')}>
    <button type="button" aria-pressed={controls === 'direct'} onClick={() => switchControls('direct')}>{t('直接推箱', 'Push by hand')}</button>
    <button type="button" aria-pressed={controls === 'program'} onClick={() => switchControls('program')}>{t('指令卡 / Python', 'Cards / Python')}</button>
  </div>
  const soundControl = <ChallengeSoundControl locale={locale} warehouse />
  const classroomProgram = classroom && !consoleControl.mapMode
  const program = controls === 'program' && <GridProgram {...props} initialDraft={draft.current} onDraftChange={save}
    onAutoSolveWarehouse={solveUnlocked ? solveFromProgram : undefined}
    consoleControl={consoleControl} classroom={classroomProgram} runOnMount={runSavedCode} />
  const solving = solveStatus === 'playing' || solveStatus === 'searching' || solveStatus === 'expanding'
  const solveLabel = solving ? t('停止求解', 'Stop solving')
    : solveStatus === 'limit' ? t('扩大搜索范围', 'Expand search') : t('自动求解', 'Auto-solve')
  const message = solveStatus !== 'idle' && solveStatus !== 'playing' ? solveMessages[solveStatus] : undefined
  return <div className="warehouse-challenge" ref={host} data-delivered={won || undefined}>
    <div className="warehouse-challenge__header">{switches}{soundControl}</div>
    {program && classroomProgram ? program :
      <ArenaMapWorkspace locale={locale} title={level.title[locale]} consoleControl={consoleControl} hasConsole={controls === 'program' || savedEditor !== undefined} hasOwnSoundToggle
        onCellTap={onCellTap}
        touchControl={controls === 'direct' ? { move, tap: tapCell, onDeactivate: stopWalk } : undefined}
        modeControl={<>{switches}{soundControl}</>} shortcutHelp={<MapShortcutGuide locale={locale} />}>
        {program || <>
        <div className="play-column"><section className="panel board-panel">
          <Board level={level} locale={locale} snapshot={displayed.state} ambientPaused={won} onMouseCell={won ? undefined : clickCell}
            trail={trail.visible ? turns.map(turn => turn.state.player) : undefined}
            warehouseArrival={arrival} activity={issue ? { action: 'move', token: issue, failed: true } : displayed.direction ? { action: 'move', token: displayed, value: displayed.direction } : undefined} />
        </section></div>
        {savedEditor !== undefined && <ArenaConsolePanel control={consoleControl} locale={locale}>
          <section className="panel editor-panel">
            <div className="panel-heading"><h2>Python</h2></div>
            <div className="editor-body">
              <CodeField locale={locale} value={savedEditor} inputRef={editor} aria-label={t('编写 Python', 'Write Python')}
                onChange={saveSource} onRun={() => switchControls('program', true)} />
              <button type="button" className="primary-button" disabled={!savedEditor.trim()}
                onClick={() => switchControls('program', true)}>{t('运行', 'Run')}</button>
            </div>
          </section>
        </ArenaConsolePanel>}
        <PlayToolbar locale={locale} trail={trail} compactLandscape result={won && <WarehouseReceipt locale={locale} crates={parked}
          moves={last.state.turn} pushes={last.pushes} hasSummary={!!challenge} />}
          status={<div className="warehouse-readout" data-testid="warehouse-readout" data-won={won || undefined} hidden={won}>
          <WarehousePads targets={targets} boxes={last.state.boxes!} arrival={arrival} locale={locale} />
          <span>{t('步数', 'Moves')} <b>{last.state.turn}</b></span>
          <span>{t('推箱', 'Pushes')} <b>{last.pushes}</b></span>
          {issue && <strong>{runIssueText(locale, issue)}</strong>}
          {message && <strong>{t(message[0], message[1])}</strong>}
        </div>}>
          {!won && <><MovePad locale={locale} onMove={move} won={won} />
            {solveUnlocked && !searchFinished && <button type="button" className="primary-button warehouse-auto-solve" data-testid="warehouse-auto-solve"
              onClick={() => solving ? stopWalk() : void startSolving(turns, solveStatus === 'limit' ? 'expanded' : 'standard')}>{solveLabel}</button>}
            <button type="button" className="subtle-button warehouse-undo" disabled={!last.state.turn} onClick={undo}>{t('撤销一步', 'Undo move')}</button></>}
          <button type="button" className="subtle-button" disabled={!last.state.turn && !issue && solveStatus === 'idle'} onClick={restart}>{won ? t('再推一次', 'Push again') : t('重新开始', 'Restart')}</button>
          <SaveMovesToCode locale={locale} disabled={!last.state.turn} draft={draft.current.source}
            getCode={() => turns.slice(1).map(turn => `move("${turn.direction}")`).join('\n')}
            onSave={source => { if (savedEditor === undefined) consoleControl.hide(); saveSource(source) }}
            onOpen={() => {
              consoleControl.show()
              requestAnimationFrame(() => editor.current?.focus({ preventScroll: consoleControl.mapMode }))
            }} />
          {savedEditor !== undefined && consoleControl.mapMode && <ArenaConsoleToggle control={consoleControl} locale={locale} />}
        </PlayToolbar>
        </>}
      </ArenaMapWorkspace>}
  </div>
}

function MovePad({ locale, onMove, won }: { locale: Locale; onMove: (dir: Direction) => void; won: boolean }) {
  const pad = useRef<HTMLDivElement>(null)
  function moveWithKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const direction = keys.get(event.key)
    if (!direction || won) return
    event.preventDefault()
    event.stopPropagation()
    onMove(direction)
    return true
  }
  // A new lesson can accept arrows before the first click. Focused board inspection and other controls keep their keys.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (!pad.current?.isConnected || !pad.current.getClientRects().length || pad.current.closest('[inert], [hidden]')) return
      if (event.target === document.body || event.target instanceof HTMLElement && event.target.matches('.arena-map-workspace[data-map-fullscreen]')) moveWithKey(event)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return <div ref={pad} className="warehouse-pad" role="group" tabIndex={-1} aria-label={tr(locale, '移动方向', 'Move direction')}
    onKeyDown={event => { if (moveWithKey(event.nativeEvent)) event.stopPropagation() }}>
    {(Object.keys(arrows) as Direction[]).map(dir => {
      const [icon, zh, en] = arrows[dir]
      const label = tr(locale, zh, en)
      return <button key={dir} type="button" className="subtle-button" disabled={won}
        data-push-direction={dir} aria-label={label} title={label} onClick={() => onMove(dir)}>{icon}</button>
    })}
  </div>
}
