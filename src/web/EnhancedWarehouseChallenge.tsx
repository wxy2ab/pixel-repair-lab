import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createEnhancedState, enhancedActions, isEnhancedSolved, stepEnhanced, type EnhancedAction, type EnhancedState } from '../shared/enhancedWarehouse'
import { GridLesson, type GridLessonProps } from './GridLesson'
import type { GridChallengeDraft } from './challengeDraft'
import { EnhancedWarehouseBoard } from './EnhancedWarehouseTile'
import { solveEnhancedWarehouseDraft } from './solveEnhancedWarehouseDraft'
import { playGameSound } from './challengeSound'
import { ChallengeSoundControl } from './ChallengeSoundControl'

const arrows = { U: '↑', L: '←', D: '↓', R: '→' } as const
type Move = keyof typeof arrows
const keys: Record<string, Move> = { ArrowUp: 'U', ArrowLeft: 'L', ArrowDown: 'D', ArrowRight: 'R' }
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

export default function EnhancedWarehouseChallenge(props: GridLessonProps) {
  const draft = useRef<GridChallengeDraft>(props.initialDraft ?? { kind: 'grid', mode: 'cards', cards: [] })
  const [mode, setMode] = useState(draft.current.warehouse?.controls ?? 'direct')
  const save = (next: GridChallengeDraft) => { draft.current = next; props.onDraftChange?.(next) }
  function switchMode(controls: typeof mode) {
    setMode(controls)
    save({ ...draft.current, warehouse: { controls, path: draft.current.warehouse?.path ?? '' } })
  }
  return <div className="warehouse-challenge">
    <div className="warehouse-play-modes segmented" role="group" aria-label={props.locale === 'zh' ? '推箱方式' : 'Sokoban controls'}>
      <button aria-pressed={mode === 'direct'} onClick={() => switchMode('direct')}>{props.locale === 'zh' ? '直接推箱' : 'Push by hand'}</button>
      <button aria-pressed={mode === 'program'} onClick={() => switchMode('program')}>{props.locale === 'zh' ? '指令卡 / Python' : 'Cards / Python'}</button>
    </div>
    {mode === 'program' ? <GridLesson {...props} initialDraft={draft.current} onDraftChange={next => save({ ...next, warehouse: draft.current.warehouse })} />
      : <EnhancedDirect {...props} initialDraft={draft.current} onDraftChange={next => save({ ...draft.current, warehouse: next.warehouse })} />}
  </div>
}

function EnhancedDirect({ level, locale, challenge, initialDraft, onWin, onMistake, onDraftChange }: GridLessonProps) {
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const enhanced = level.warehouse!.enhanced!
  const limit = level.turnLimit ?? Infinity
  const [history, setHistory] = useState(() => restore(enhanced.design, initialDraft?.warehouse?.path ?? '', limit))
  const latest = useRef(history)
  const board = history.at(-1)!.board
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [wider, setWider] = useState(false)
  const [peek, setPeek] = useState(false)
  const job = useRef<AbortController | null>(null)
  const host = useRef<HTMLElement>(null)
  const won = isEnhancedSolved(board)
  const sensor = board.objects.indexOf('@' + board.active)
  function stop() { job.current?.abort(); job.current = null; setBusy(false) }
  useEffect(() => () => { job.current?.abort() }, [])
  function save(turns: Turn[]) {
    latest.current = turns
    setHistory(turns)
    onDraftChange?.({ kind: 'grid', mode: 'cards', cards: [], warehouse: { controls: 'direct', path: turns.slice(1).map(x => x.action).join('') } })
  }
  function restart() {
    stop(); setWider(false); setMessage(''); challenge?.onStart()
    save([{ board: createEnhancedState(enhanced.design) }])
  }
  function take(action: EnhancedAction, autoNudge = false) {
    const before = latest.current.at(-1)!.board
    if (isEnhancedSolved(before) || before.fallen) return false
    let step = stepEnhanced(before, action)
    if (!step.ok && autoNudge && Object.hasOwn(arrows, action)) {
      action = action.toLowerCase() as EnhancedAction
      step = stepEnhanced(before, action)
    }
    if (!step.ok || step.state.steps > limit) {
      setMessage(step.state.steps > limit ? t('已达到步数上限。', 'The move limit has been reached.') :
        t('这个方向走不通。', 'That direction is blocked.'))
      playGameSound('blocked'); return false
    }
    if (latest.current.length === 1) challenge?.onStart()
    save([...latest.current, { board: step.state, action }]); setWider(false)
    if (isEnhancedSolved(step.state)) {
      setMessage(t('全部货箱已到位。', 'All bays are filled.')); playGameSound('win'); onWin()
      challenge?.onWin({ kind: 'grid', turns: step.state.steps, passed: 1, total: 1 }, restart)
    } else if (step.state.fallen) {
      setMessage(t('挑战失败，可以撤销这一步。', 'Challenge failed. Undo this action to try again.'))
      playGameSound('blocked'); onMistake?.()
      challenge?.onFailure({ kind: 'grid', turns: step.state.steps, passed: 0, total: 1 })
    } else {
      setMessage(action === 'S' ? t('已切换角色。', 'Player switched.') :
        step.events.some(e => e.kind === 'switch') ? t('磁铁已转向。', 'The magnets have turned.') : '')
    }
    return true
  }
  function manual(action: EnhancedAction, autoNudge = false) { stop(); take(action, autoNudge) }
  function undo() {
    stop()
    if (latest.current.length > 1) {
      save(latest.current.slice(0, -1)); setMessage(''); setWider(false); challenge?.onStart(); playGameSound('undo')
    }
  }
  async function solve() {
    stop()
    const controller = new AbortController()
    job.current = controller; setBusy(true); setMessage(t('正在求解…', 'Finding a route…'))
    const start = latest.current.at(-1)!.board
    try {
      const result = await solveEnhancedWarehouseDraft(start, controller.signal, wider ? 'expanded' : 'standard', enhanced.solution, latest.current[0].board)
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
      for (const key of result.actions) {
        if (controller.signal.aborted || !take(key as EnhancedAction)) break
        if (!isEnhancedSolved(latest.current.at(-1)!.board)) await new Promise(done => setTimeout(done, 90))
      }
    } catch {
      if (!controller.signal.aborted) setMessage(t('求解中断，请重试。', 'Search interrupted. Please retry.'))
    } finally {
      if (job.current === controller) { job.current = null; setBusy(false) }
    }
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!host.current?.getClientRects().length || host.current.closest('[inert], [hidden]') || document.querySelector('dialog[open], [aria-modal="true"]')) return
    const target = event.target instanceof HTMLElement ? event.target : null
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
        target?.closest('input,textarea,select,[contenteditable=true]') || target && !host.current.contains(target) && target !== document.body) return
    const dir = keys[event.key]
    if (dir) { event.preventDefault(); manual(event.shiftKey ? dir.toLowerCase() as EnhancedAction : dir, !event.shiftKey) }
    else if (event.key.toLowerCase() === 'e' && !event.repeat) { event.preventDefault(); manual('S') }
  })
  useEffect(() => {
    const key = (ev: KeyboardEvent) => onKey(ev)
    const hidden = () => { if (document.hidden) stop() }
    window.addEventListener('keydown', key); document.addEventListener('visibilitychange', hidden)
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden) }
  }, [])
  const goals = board.tiles.flatMap((tile, i) => tile[0] === '.' || tile[0] === 'i' ? [i] : [])
  const parked = goals.filter(i => board.objects[i] === '$' + board.tiles[i][1]).length
  const dual = board.objects.includes('@1') && board.objects.includes('@2')
  function tap(i: number) {
    if (board.objects[i]?.startsWith('@') && i !== sensor) { manual('S'); return }
    const dx = i % board.width - sensor % board.width
    const dy = Math.floor(i / board.width) - Math.floor(sensor / board.width)
    if (Math.abs(dx) + Math.abs(dy) === 1) manual(dx ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'), true)
  }
  return <section ref={host} className="enh-game panel" aria-label={t('增强型推箱子', 'Enhanced Sokoban')}>
    <div className="enh-game__stats"><strong>{t('货位', 'Bays')} {parked}/{goals.length}</strong>
      <span>{t('步数', 'Moves')} {board.steps}{Number.isFinite(limit) ? ' / ' + limit : ''}</span>
      <span>{t('推箱', 'Pushes')} {board.pushes}</span>{dual && <b>{t('当前角色', 'Player')} {board.active}</b>}
      <ChallengeSoundControl locale={locale} warehouse /></div>
    <EnhancedWarehouseBoard board={board} locale={locale} peek={peek} onTap={tap} />
    <div className="enh-game__actions"><div className="enh-game__pad">{(Object.keys(arrows) as Move[]).map(k =>
      <button type="button" key={k} disabled={won || board.fallen} onClick={() => manual(k, true)}>{arrows[k]}</button>)}</div>
      {dual && <button type="button" disabled={won || board.fallen} onClick={() => manual('S')}>{t('换人', 'Switch player')} (E)</button>}
      <button type="button" aria-pressed={peek} onClick={() => setPeek(p => !p)}>{t('查看脚下地形', 'Peek at terrain')}</button></div>
    <div className="enh-game__actions"><button className="primary-button" disabled={won || board.fallen} onClick={() => {
      if (busy) { stop(); setMessage(t('已暂停。', 'Paused.')) } else void solve()
    }}>{busy ? t('暂停', 'Pause') : wider ? t('扩大搜索范围', 'Expand search') : t('自动求解', 'Auto-solve')}</button>
      <button type="button" disabled={history.length < 2} onClick={undo}>{t('撤销一步', 'Undo')}</button>
      <button type="button" onClick={restart}>{t('重新开始', 'Restart')}</button></div>
    <p className="enh-game__message" role="status">{message}</p>
    <details className="enh-game__hint"><summary>{t('操作说明', 'Controls')}</summary>
      {t('用方向键或点击相邻格移动、推箱。朝开关按方向键可以拨动它。点击另一名角色或按 E 换人。将带花色的箱子推到相同花色的货位。', 'Use the arrow keys or tap an adjacent cell to move, push, or operate a switch. Click the other player or press E to switch. Match each bay to its crate symbol.')}</details>
  </section>
}
