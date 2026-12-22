import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { createEnhancedState, enhancedActions, enhancedProgramMoves, isEnhancedSolved, stepEnhanced, type EnhancedAction, type EnhancedProgramMove, type EnhancedState } from '../shared/enhancedWarehouse'
import { enhancedWarehouseWalk } from '../shared/enhancedWarehouseWalk'
import type { Direction, Position, RunFrame } from '../shared/types'
import { EnhancedStationBoard } from './Board'
import { ArenaMapWorkspace } from './ArenaMapWorkspace'
import { MapShortcutGuide } from './ArenaMapShortcuts'
import { ArenaCellTapContext } from './ArenaMapMode'
import { useArenaConsole } from './ArenaConsole'
import { useClassroom } from './Classroom'
import { GridProgram, type GridLessonProps } from './GridLesson'
import type { GridChallengeDraft } from './challengeDraft'
import { solveEnhancedWarehouseDraft } from './solveEnhancedWarehouseDraft'
import { playGameSound } from './challengeSound'
import { enhancedMoveSound } from './gridSounds'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { PlayToolbar, useTrailPreference } from './PlayToolbar'
import { SaveMovesToCode } from './SaveMovesToCode'
import { autoWalkStepMs, WarehouseMovePad, WarehousePlayModes } from './WarehouseControls'
import { useWarehouseActionEffect, warehouseDeliveryText, WarehousePads, WarehouseReceipt } from './WarehouseFeedback'
import { useWarehouseCornerUnlock } from './useWarehouseCornerUnlock'
import { useStationVictory } from './useStationVictory'
import './warehouse-challenge.css'

const moveNames = Object.fromEntries(Object.entries(enhancedProgramMoves).map(([name, action]) => [action, name])) as Record<EnhancedAction, EnhancedProgramMove>
const directionKeys: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
type Turn = { board: EnhancedState; action?: EnhancedAction }
function restore(design: string, path: string, limit: number): Turn[] {
  const turns: Turn[] = [{ board: createEnhancedState(design) }]
  for (const key of path) {
    const action = enhancedActions.find(a => a === key)
    const current = turns.at(-1)!.board
    if (!action || current.fallen || isEnhancedSolved(current)) break
    const step = stepEnhanced(current, action)
    if (!step.ok || step.state.steps > limit) break
    turns.push({ board: step.state, action })
  }
  return turns
}

function actorTrail(history: Turn[]): Position[] {
  const { active, width } = history.at(-1)!.board
  const path: Position[] = []
  for (let i = history.length - 1; i >= 0; i--) {
    const { board } = history[i]
    if (board.active !== active) break
    const pos = board.objects.indexOf('@' + active)
    if (pos < 0) break
    const point = { x: pos % width, y: Math.floor(pos / width) }
    const previous = path.at(-1)
    if (previous && Math.abs(previous.x - point.x) + Math.abs(previous.y - point.y) > 1) break
    path.push(point)
  }
  return path.reverse()
}

export default function EnhancedWarehouseChallenge(props: GridLessonProps) {
  const { level, locale, challenge, initialDraft, onWin, onMistake, onDraftChange } = props
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const enhanced = level.warehouse!.enhanced!
  const draft = useRef<GridChallengeDraft>(initialDraft ?? { kind: 'grid', mode: 'cards', cards: [] })
  const [mode, setMode] = useState(draft.current.warehouse?.controls ?? 'direct')
  const classroom = useClassroom()
  const consoleControl = useArenaConsole('pixel-repair-lab:grid-console')
  const trail = useTrailPreference()
  const limit = level.turnLimit ?? Infinity
  const [history, setHistory] = useState(() => restore(enhanced.design, initialDraft?.warehouse?.path ?? '', limit))
  const latest = useRef(history)
  const liveTurn = useRef<{ turn: Turn; events: ReturnType<typeof stepEnhanced>['events'] }>(undefined)
  const feedback = useWarehouseActionEffect()
  const board = history.at(-1)!.board
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [wider, setWider] = useState(false)
  const [peek, setPeek] = useState(false)
  const job = useRef<AbortController | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const { unlocked, onCellTap } = useWarehouseCornerUnlock(host)
  const visibleTrail = useMemo(() => trail.visible ? actorTrail(history) : undefined, [history, trail.visible])
  const won = isEnhancedSolved(board)
  const { victoryAt, celebrate, clearVictory } = useStationVictory()
  const stop = useCallback(() => { job.current?.abort(); job.current = null; setBusy(false) }, [])
  useEffect(() => () => { job.current?.abort() }, [])
  function saveDraft(next: GridChallengeDraft) {
    draft.current = next
    onDraftChange?.(next)
  }
  function switchMode(controls: typeof mode) {
    if (controls === mode) return
    feedback.clear()
    liveTurn.current = undefined
    stop()
    setMessage('')
    setMode(controls)
    if (consoleControl.mapMode) consoleControl.setMapConsoleOpen(false)
    saveDraft({ ...draft.current, warehouse: { controls, path: draft.current.warehouse?.path ?? '' } })
    challenge?.onStart()
  }
  function save(turns: Turn[]) {
    latest.current = turns
    setHistory(turns)
    saveDraft({ ...draft.current, warehouse: { controls: 'direct', path: turns.slice(1).map(x => x.action).join('') } })
  }
  function restart() {
    feedback.clear()
    liveTurn.current = undefined
    clearVictory()
    stop(); setWider(false); setMessage(''); challenge?.onStart()
    save([{ board: createEnhancedState(enhanced.design) }])
  }
  function take(action: EnhancedAction, autoNudge = false) {
    const before = latest.current.at(-1)!.board
    if (isEnhancedSolved(before) || before.fallen) return false
    let step = stepEnhanced(before, action)
    if (!step.ok && autoNudge && action !== 'S' && action === action.toUpperCase()) {
      action = action.toLowerCase() as EnhancedAction
      step = stepEnhanced(before, action)
    }
    if (!step.ok || step.state.steps > limit) {
      if (!step.ok && action !== 'S') {
        const cell = before.objects.indexOf('@' + before.active)
        const direction = moveNames[action.toUpperCase() as EnhancedAction] as Direction
        feedback.blocked({ x: cell % before.width, y: Math.floor(cell / before.width) }, direction, before.width, before.height)
      }
      setMessage(step.state.steps > limit ? t('已达到步数上限。', 'The move limit has been reached.') :
        t('这个方向走不通。', 'That direction is blocked.'))
      playGameSound('blocked'); return false
    }
    if (latest.current.length === 1) challenge?.onStart()
    const turn = { board: step.state, action }
    liveTurn.current = { turn, events: step.events }
    save([...latest.current, turn]); setWider(false)
    const portal = step.events.findLast(event => event.via === 'portal')
    const switchEvent = step.events.find(({ kind, cell, after }) => {
      if (cell === undefined) return false
      const terrain = before.tiles[cell][0]
      if (kind === 'state') return terrain === 'b' && after === true
      return kind === 'switch' || (kind === 'tile' && (terrain === 'q' || terrain === 'x'))
    })
    const effectCell = portal?.to ?? switchEvent?.cell
    if (effectCell !== undefined) {
      feedback.show(portal ? 'portal' : 'spark', { x: effectCell % before.width, y: Math.floor(effectCell / before.width) })
    }
    const complete = isEnhancedSolved(step.state)
    const cue = complete ? 'win' : enhancedMoveSound(before, step.state)
    if (cue) playGameSound(cue)
    if (complete) {
      setPeek(false)
      celebrate()
      setMessage(t('全部货箱已到位。', 'All bays are filled.')); onWin()
      challenge?.onWin({ kind: 'grid', turns: step.state.steps, passed: 1, total: 1 }, restart, undefined,
        warehouseDeliveryText(level.warehouse!.targets.length, step.state.steps, step.state.pushes))
    } else if (step.state.fallen) {
      setMessage(t('挑战失败，可以撤销这一步。', 'Challenge failed. Undo this action to try again.'))
      onMistake?.()
      challenge?.onFailure({ kind: 'grid', turns: step.state.steps, passed: 0, total: 1 })
    } else {
      setMessage(action === 'S' ? t('已切换角色。', 'Player switched.') :
        step.events.some(e => e.kind === 'switch') ? t('磁铁已转向。', 'The magnets have turned.') : '')
    }
    return true
  }
  function manual(action: EnhancedAction, autoNudge = false) { stop(); take(action, autoNudge) }
  async function playRoute(actions: string | readonly EnhancedAction[], controller: AbortController, interval: number) {
    for (let i = 0; i < actions.length; i++) {
      if (i > 0) await new Promise(done => setTimeout(done, interval))
      if (controller.signal.aborted || !take(actions[i] as EnhancedAction)) return
    }
  }
  function undo() {
    stop()
    feedback.clear()
    liveTurn.current = undefined
    if (latest.current.length > 1) {
      save(latest.current.slice(0, -1)); setMessage(''); setWider(false); challenge?.onStart(); playGameSound('undo')
    }
  }
  async function solve(expand = wider) {
    if (!unlocked) return
    stop()
    const controller = new AbortController()
    job.current = controller; setBusy(true); setMessage(t('正在求解…', 'Finding a route…'))
    const start = latest.current.at(-1)!.board
    try {
      const result = await solveEnhancedWarehouseDraft(start, controller.signal, expand ? 'expanded' : 'standard', enhanced.solution, latest.current[0].board)
      if (controller.signal.aborted) return
      if (result.status !== 'solved') {
        setWider(result.status === 'limit')
        setMessage(result.status === 'limit' ? t('已达到搜索上限，可扩大范围重试。', 'Search limit reached. Try a wider search.') :
          t('当前局面无解，可以撤销或重新开始。', 'No solution from here. Undo or restart.'))
        return
      }
      // Check the complete plan before moving, including the remaining turn allowance.
      let probe = start
      for (const key of result.actions) {
        const action = enhancedActions.find(a => a === key)
        if (!action) throw Error()
        const step = stepEnhanced(probe, action, false)
        if (!step.ok) throw Error()
        probe = step.state
      }
      if (!isEnhancedSolved(probe)) throw Error()
      if (probe.steps > limit) { setMessage(t('这条路线超过剩余步数。', 'This route exceeds the remaining moves.')); return }
      await playRoute(result.actions, controller, 90)
    } catch {
      if (!controller.signal.aborted) setMessage(t('求解中断，请重试。', 'Search interrupted. Please retry.'))
    } finally {
      if (job.current === controller) { job.current = null; setBusy(false) }
    }
  }

  function solveFromProgram(frames: RunFrame[]) {
    const path = frames.flatMap(({ action, issue, value }) => action === 'move' && !issue && typeof value === 'string' && Object.hasOwn(enhancedProgramMoves, value)
      ? [enhancedProgramMoves[value as EnhancedProgramMove]] : []).join('')
    const turns = restore(enhanced.design, path, limit)
    switchMode('direct')
    save(turns)
    setWider(false)
    if (!turns.at(-1)!.board.fallen) void solve(false)
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (mode !== 'direct' || !host.current?.getClientRects().length || host.current.closest('[inert], [hidden]') || document.querySelector('dialog[open], [aria-modal="true"]')) return
    const target = event.target instanceof HTMLElement ? event.target : null
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
        target?.closest('input,textarea,select,[contenteditable=true]') || target && !host.current.contains(target) && target !== document.body) return
    const direction = directionKeys[event.key]
    if (direction) {
      event.preventDefault()
      if (event.shiftKey) manual(enhancedProgramMoves[direction].toLowerCase() as EnhancedAction)
      else move(direction)
    } else if (event.key.toLowerCase() === 'e' && !event.repeat && dual) {
      event.preventDefault()
      manual('S')
    }
  })
  useEffect(() => {
    const key = (ev: KeyboardEvent) => onKey(ev)
    const hidden = () => { if (document.hidden) stop() }
    window.addEventListener('keydown', key); document.addEventListener('visibilitychange', hidden)
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden) }
  }, [stop])

  const dual = board.objects.includes('@1') && board.objects.includes('@2')
  const last = history.at(-1)!
  const finished = won || board.fallen
  const move = (dir: Direction) => manual(enhancedProgramMoves[dir], true)
  async function tap({ x, y }: Position) {
    const current = latest.current.at(-1)!.board
    if (current.fallen || isEnhancedSolved(current)) return
    stop()
    const i = y * current.width + x
    const player = current.objects.indexOf('@' + current.active)
    const object = current.objects[i]
    if (i === player) { setMessage(''); return }
    if (object?.startsWith('@')) { take('S'); return }
    if (!object && current.tiles[i] === '##') return
    const dx = x - player % current.width
    const dy = y - Math.floor(player / current.width)
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      take(dx ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'), true)
      return
    }
    if (object) return
    const route = enhancedWarehouseWalk(current, { x, y }, limit - current.steps)
    if (!route) {
      setMessage(t('当前角色走不到这一格。', 'This worker cannot walk to that square.'))
      playGameSound('blocked')
      return
    }
    const controller = new AbortController()
    job.current = controller
    try {
      await playRoute(route, controller, autoWalkStepMs)
    } finally {
      if (job.current === controller) job.current = null
    }
  }
  const modes = <WarehousePlayModes mode={mode} onChange={switchMode} locale={locale} />
  const sound = <ChallengeSoundControl locale={locale} warehouse />
  const classroomProgram = classroom && !consoleControl.mapMode
  const program = mode === 'program' && <GridProgram {...props} classroom={classroomProgram} consoleControl={consoleControl}
    initialDraft={draft.current} onDraftChange={next => saveDraft({ ...next, warehouse: draft.current.warehouse })}
    onAutoSolveWarehouse={unlocked ? solveFromProgram : undefined} />

  return <div ref={host} className="warehouse-challenge enh-game" data-delivered={won || undefined}>
    <div className="warehouse-challenge__header">{modes}{sound}</div>
    {program && classroomProgram ? <ArenaCellTapContext.Provider value={onCellTap}>{program}</ArenaCellTapContext.Provider> :
      <ArenaMapWorkspace locale={locale} title={level.title[locale]} consoleControl={consoleControl} hasConsole={mode === 'program'}
        onCellTap={onCellTap} modeControl={<>{modes}{sound}</>} hasOwnSoundToggle
        touchControl={mode === 'direct' ? {
          move, tap, onDeactivate: stop,
          playerLabel: dual ? t('移动角色', 'Move worker') : undefined,
          tapHint: dual ? t('点空地走过去，点相邻箱子推动，点另一名机器人换人。', 'Tap open floor to walk there, an adjacent crate to push, or the other robot to switch.') : undefined,
        } : undefined}
        shortcutHelp={<><MapShortcutGuide locale={locale} /><dl className="map-shortcut-guide">
          {dual && <div><dt><kbd>E</kbd></dt><dd>{t('切换芽芽与搭档机器人', 'Switch between Sprout and the partner robot')}</dd></div>}
          <div><dt><kbd>Shift</kbd> + <kbd>↑ ↓ ← →</kbd></dt><dd>{t('拨动相邻机关', 'Operate an adjacent mechanism')}</dd></div>
        </dl></>}>
        {program || <>
          <div className="play-column"><section className="panel board-panel">
            <EnhancedStationBoard board={board} locale={locale} peek={peek} onMouseCell={finished ? undefined : tap} ambientPaused={finished} victoryAt={won ? victoryAt : undefined}
              trail={visibleTrail} warehouseEffect={feedback.effect} activity={last === liveTurn.current?.turn && last.action
                ? { action: 'move', token: last, value: moveNames[last.action], warehouseEvents: liveTurn.current.events } : undefined} />
          </section></div>
          <PlayToolbar locale={locale} trail={trail} compactLandscape
            result={won && <WarehouseReceipt locale={locale} crates={level.warehouse!.targets.length} moves={board.steps} pushes={board.pushes} hasSummary={!!challenge} />}
            status={!won && <div className="warehouse-readout" data-testid="warehouse-readout" role="status">
              <WarehousePads board={board} locale={locale} />
              <span>{t('步数', 'Moves')} <b>{board.steps}{Number.isFinite(limit) ? ' / ' + limit : ''}</b></span>
              <span>{t('推箱', 'Pushes')} <b>{board.pushes}</b></span>
              {dual && <span>{t('当前角色', 'Player')} <b>{board.active === 1 ? t('芽芽', 'Sprout') : t('搭档机器人', 'Partner robot')}</b></span>}
              {message && <strong>{message}</strong>}
            </div>}>
            {!finished && <><WarehouseMovePad locale={locale} onMove={move} won={finished} />
              {dual && <button type="button" className="subtle-button" onClick={() => manual('S')}>{t('换人', 'Switch player')} (E)</button>}
              <button type="button" className="subtle-button" aria-pressed={peek} onClick={() => setPeek(p => !p)}>{t('查看脚下地形', 'Peek at terrain')}</button>
              {unlocked && <button type="button" className="primary-button warehouse-auto-solve" data-testid="warehouse-auto-solve" onClick={() => {
                if (busy) { stop(); setMessage('') } else void solve()
              }}>{busy ? t('停止求解', 'Stop solving') : wider ? t('扩大搜索范围', 'Expand search') : t('自动求解', 'Auto-solve')}</button>}
            </>}
            {!won && <button type="button" className="subtle-button warehouse-undo" disabled={history.length < 2} onClick={undo}>{t('撤销一步', 'Undo move')}</button>}
            <button type="button" className="subtle-button" disabled={history.length < 2 && !message} onClick={restart}>{won ? t('再推一次', 'Push again') : t('重新开始', 'Restart')}</button>
            <SaveMovesToCode locale={locale} disabled={history.length < 2} draft={draft.current.source}
              getCode={() => history.slice(1).map(turn => 'move("' + moveNames[turn.action!] + '")').join('\n')}
              onSave={source => saveDraft({ ...draft.current, mode: 'python', source })} onOpen={() => { switchMode('program'); consoleControl.show() }} />
          </PlayToolbar>
        </>}
      </ArenaMapWorkspace>}
  </div>
}
