import { useContext, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type TouchEvent } from 'react'
import { ProgramError } from '../engine/python'
import {
  compileRunnerProgram, createRunnerState, describeRunnerSensors, exportRunnerCode, RunnerClock, runnerActions,
  RUNNER_JUMP_TICKS, RUNNER_SHIFT_TICKS, RUNNER_SLIDE_TICKS, RUNNER_TICK_MS, stepRunner,
  type RunnerAction, type RunnerFrame, type RunnerSensors, type RunnerState,
} from '../shared/runner'
import type { Locale, RunIssue, RunnerLevel, RunnerTrack } from '../shared/types'
import type { RunnerChallengeDraft } from './challengeDraft'
import type { ChallengeRunHandlers } from './challengeScore'
import { CodeField } from './CodeField'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { playGameSound } from './challengeSound'
import { runnerFrameSounds } from './runnerFrameSounds'
import type { RunnerFeedback } from './runnerArt'
import { Icon } from './icons'
import { lastRunnerGhost, saveRunnerGhost, type RunnerGhost } from './runnerGhost'
import { RunnerScene } from './RunnerScene'
import { SaveMovesToCode } from './SaveMovesToCode'
import { runIssueText, tr } from './text'
import { useGameFullscreen } from './useGameFullscreen'
import { MapVictoryContext, VictoryAction } from './VictoryAction'
import type { RunnerVerification } from './runnerVerification.worker'
import './runner.css'
import './runner-fullscreen.css'

type Mode = RunnerChallengeDraft['mode']
type Phase = 'ready' | 'running' | 'paused' | 'finished' | 'failed' | 'error'
type Translate = (zh: string, en: string) => string
type Lap = {
  track: RunnerTrack; mode: Mode; phase: Phase; state: RunnerState; frames: RunnerFrame[]
  source: string; ghost?: RunnerGhost; issue?: RunIssue; policy?: ReturnType<typeof compileRunnerProgram>
  clock: RunnerClock; pending: RunnerAction; feedback?: RunnerFeedback
}
type Props = {
  level: RunnerLevel; locale: Locale; onComplete: () => void; onMistake?: () => void
  challenge?: ChallengeRunHandlers; initialDraft?: RunnerChallengeDraft
  onDraftChange?: (draft: RunnerChallengeDraft) => void; preview?: boolean
}

const seconds = (tick: number) => (tick * RUNNER_TICK_MS / 1000).toFixed(2)
const modeName = (mode: Mode, t: Translate) => mode === 'manual' ? t('手动', 'Manual') : 'Python'
function newLap(track: RunnerTrack, mode: Mode, source: string): Lap {
  return { track, mode, source, phase: 'ready', state: createRunnerState(), frames: [], clock: new RunnerClock(), pending: 'run' }
}
function issueText(locale: Locale, issue: RunIssue, track: RunnerTrack) {
  if (issue.code === 'wrongAnswer' && issue.detail === 'decide') {
    const message = track.orientation === 'vertical'
      ? tr(locale, '让 decide 返回 "run"、"left" 或 "right"。', 'Return "run", "left" or "right" from decide.')
      : tr(locale, '让 decide 返回 "run"、"jump" 或 "slide"。', 'Return "run", "jump" or "slide" from decide.')
    return issue.line ? tr(locale, '第 ' + issue.line + ' 行 · ', 'Line ' + issue.line + ' · ') + message : message
  }
  return runIssueText(locale, issue)
}
function obstacleName(kind: NonNullable<RunnerFrame['collision']>, t: Translate, vertical: boolean) {
  if (vertical) return kind === 'crate' ? t('货箱', 'Crate') : t('桥面缺口', 'Missing deck')
  return kind === 'crate' ? t('矮箱', 'Crate') : kind === 'beam' ? t('横梁', 'Beam') : t('断桥', 'Gap')
}

const probeNames = {
  floor_ahead: ['前方地面', 'Floor ahead'], low_blocked: ['膝部探头', 'Knee probe'], high_blocked: ['头部探头', 'Head probe'],
  left_blocked: ['左道前方', 'Lane to the left'], front_blocked: ['本道前方', 'Current lane'], right_blocked: ['右道前方', 'Lane to the right'],
} as const
const verticalInputs = [
  ['lane', '目标车道（左 0、中 1、右 2）', 'Target lane (left 0, center 1, right 2)'],
  ['changing', '正在换道', 'Lane change in progress'],
  ['front_blocked', '本车道前方有障碍', 'Obstacle ahead in the current lane'],
  ['left_blocked', '左边一条道前方有障碍，或已到左边界', 'Obstacle ahead to the left, or no lane on the left'],
  ['right_blocked', '右边一条道前方有障碍，或已到右边界', 'Obstacle ahead to the right, or no lane on the right'],
]
const horizontalInputs = [
  ['floor_ahead', '前方探测点有地面', 'Ground at the forward probe'],
  ['low_blocked', '膝部探头被挡住', 'Knee probe blocked'], ['high_blocked', '头部探头被挡住', 'Head probe blocked'],
  ['grounded', '双脚着地', 'Feet on the ground'], ['sliding', '正在滑铲', 'Slide in progress'],
]

function Sensors({ sensors, t }: { sensors: RunnerSensors; t: Translate }) {
  return <dl className="runner-sensors" aria-label={t('传感器读数', 'Sensor readings')}>
    {sensors.rays.map(ray => {
      const name = probeNames[ray.sensor]
      const hit = ray.hit === 'edge' ? t('赛道边缘', 'Track edge') : ray.hit === 'floor' ? t('地面', 'Floor') : ray.hit ? obstacleName(ray.hit, t, sensors.state.lane !== undefined)
        : ray.sensor === 'floor_ahead' ? t('悬空', 'No floor') : t('畅通', 'Clear')
      return <div key={ray.sensor} data-sensor={ray.sensor} data-value={sensors.state[ray.sensor]}>
        <dt>{t(name[0], name[1])} <code>{ray.sensor}</code></dt><dd><i aria-hidden="true" />{hit} <b>{String(sensors.state[ray.sensor])}</b></dd>
      </div>
    })}
  </dl>
}

export default function RunnerGame({ level, locale, initialDraft, onDraftChange, challenge, preview = false, onComplete, onMistake }: Props) {
  const t: Translate = (zh, en) => tr(locale, zh, en)
  const draft = useRef<RunnerChallengeDraft>(initialDraft ?? { kind: 'runner', mode: 'manual' })
  const [mode, setMode] = useState(draft.current.mode)
  const [track, setTrack] = useState(() => level.tracks.find(item => item.id === draft.current.trackId) ?? level.tracks[0])
  const vertical = track.orientation === 'vertical'
  const [source, setSource] = useState(draft.current.source ?? level.starterCode)
  const [lap, setLap] = useState(() => newLap(track, mode, source))
  const [state, setState] = useState(lap.state)
  const [phase, setPhase] = useState<Phase>('ready')
  const [sensorsOn, setSensorsOn] = useState(false)
  const [ghostOn, setGhostOn] = useState(false)
  const [savedGhost, setSavedGhost] = useState(() => !preview ? lastRunnerGhost(level.id, track) : undefined)
  const [review, setReview] = useState<number>()
  const [results, setResults] = useState<RunnerVerification[]>([])
  const [checking, setChecking] = useState(false)
  const worker = useRef<Worker>(undefined)
  const manual = useRef(new Map<string, RunnerFrame[]>())
  const ghosts = useRef(new Map<string, RunnerGhost>())
  const current = useRef(lap)
  const editor = useRef<HTMLTextAreaElement>(null)
  const playArea = useRef<HTMLDivElement>(null)
  const restart = useRef<() => void>(() => {})
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const buttonTouch = useRef<{ button: HTMLButtonElement; id: number; x: number; y: number }>(undefined)
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [viewingSavedCode, setViewingSavedCode] = useState(false)
  const consoleId = useId()
  const nextDestination = useContext(MapVictoryContext).fullscreen

  function beginButtonTouch(event: TouchEvent<HTMLDivElement>) {
    const button = event.target instanceof Element ? event.target.closest('button') : null
    const touch = event.touches[0]
    buttonTouch.current = button && event.touches.length === 1
      ? { button, id: touch.identifier, x: touch.clientX, y: touch.clientY } : undefined
  }

  function finishButtonTouch(event: TouchEvent<HTMLDivElement>) {
    const start = buttonTouch.current
    buttonTouch.current = undefined
    const touch = event.changedTouches[0]
    if (!start || !touch || !event.cancelable || event.touches.length || touch.identifier !== start.id ||
      Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10 ||
      !start.button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return
    // Browsers can suppress the click following a track swipe. Activate one tap exactly once.
    event.preventDefault()
    start.button.click()
  }
  const touchButtons = {
    onTouchStart: beginButtonTouch, onTouchEnd: finishButtonTouch,
    onTouchCancel: () => { buttonTouch.current = undefined },
  }

  useLayoutEffect(() => {
    const area = playArea.current
    if (!area || area.closest('[data-runner-fullscreen]') || lap.phase !== 'running' || lap.mode !== 'manual' || !matchMedia('(pointer: coarse)').matches) return
    const bounds = area.getBoundingClientRect()
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight
    if (bounds.top < 0 || bounds.bottom > viewportHeight) {
      area.scrollIntoView({ block: bounds.height <= viewportHeight ? 'nearest' : 'start', behavior: 'instant' })
    }
  }, [lap])

  function writeDraft(change: Partial<RunnerChallengeDraft>) {
    draft.current = { ...draft.current, ...change }
    onDraftChange?.(draft.current)
  }
  function setCurrent(next: Lap) {
    current.current = next
    setLap(next)
    setState(next.state)
    setPhase(next.phase)
    setReview(undefined)
    setViewingSavedCode(false)
  }
  function stopChecking() {
    worker.current?.terminate()
    worker.current = undefined
    setChecking(false)
    setResults([])
  }
  useEffect(() => () => { worker.current?.terminate() }, [])

  function changeSource(next: string) {
    stopChecking()
    setSource(next)
    writeDraft({ source: next })
  }
  function selectMode(next: Mode) {
    if (next === mode) return
    if (lap.mode === 'manual' && lap.frames.length) manual.current.set(track.id, lap.frames)
    challenge?.onStart()
    stopChecking()
    setMode(next)
    writeDraft({ mode: next })
    setCurrent(newLap(track, next, source))
  }
  function selectTrack(next: RunnerTrack) {
    if (next.id === track.id) return
    if (lap.mode === 'manual' && lap.frames.length) manual.current.set(track.id, lap.frames)
    challenge?.onStart()
    setTrack(next)
    setSavedGhost(ghosts.current.get(next.id) ?? (!preview ? lastRunnerGhost(level.id, next) : undefined))
    setGhostOn(false)
    writeDraft({ trackId: next.id })
    setCurrent(newLap(next, mode, source))
  }
  function report(next: Lap) {
    const { state: result, mode: control, track: course } = next
    const won = next.phase === 'finished'
    const score = { kind: 'runner' as const, mode: control, trackId: course.id, ticks: result.tick,
      cells: result.cells.length, maxCells: course.cells.length, passed: won ? 1 : 0, total: 1 as const }
    if (control === 'manual' && next.frames.length) manual.current.set(course.id, next.frames)
    if (won) {
      if (control === 'manual') {
        const ghost = { state: result, frames: next.frames }
        ghosts.current.set(course.id, ghost)
        setSavedGhost(ghost)
        if (!preview) saveRunnerGhost(level.id, course, runnerActions(next.frames))
      }
      onComplete()
      challenge?.onWin(score, () => restart.current())
    } else {
      onMistake?.()
      challenge?.onFailure(score)
    }
  }
  function problem(next: Lap, error: unknown) {
    next.issue = error instanceof ProgramError ? error.issue : { code: error instanceof RangeError ? 'limit' : 'internal' }
    next.phase = 'error'
    setPhase(next.phase)
    playGameSound('blocked')
    report(next)
  }
  function start(runMode: Mode = mode) {
    challenge?.onStart()
    if (fullscreen) setConsoleOpen(false)
    if (runMode !== mode) {
      if (lap.mode === 'manual' && lap.frames.length) manual.current.set(track.id, lap.frames)
      stopChecking()
      setMode(runMode)
      writeDraft({ mode: runMode })
    }
    hostRef.current?.focus({ preventScroll: true })
    const next = newLap(track, runMode, source)
    next.phase = 'running'
    if (ghostOn && savedGhost) next.ghost = savedGhost
    setCurrent(next)
    if (runMode === 'python') {
      try { next.policy = compileRunnerProgram(source) }
      catch (error) { problem(next, error) }
    }
  }
  useEffect(() => { restart.current = start })

  function pause() {
    const live = current.current
    if (live.phase !== 'running' && live.phase !== 'paused') return
    live.phase = live.phase === 'running' ? 'paused' : 'running'
    if (live.phase === 'running') {
      setViewingSavedCode(false)
      hostRef.current?.focus({ preventScroll: true })
    }
    live.pending = 'run'
    setPhase(live.phase)
  }
  function action(value: Exclude<RunnerAction, 'run'>) {
    const live = current.current
    if (live.phase === 'running' && live.mode === 'manual') live.pending = value
  }
  const step = useEffectEvent((live: Lap, count: number) => {
    for (let i = 0; i < count && live.phase === 'running'; i++) {
      try {
        const sensors = describeRunnerSensors(live.track, live.state)
        const decision = live.policy ? live.policy(sensors.state) : { action: live.pending }
        live.pending = 'run'
        const frame = stepRunner(live.track, live.state, decision, sensors)
        // After a stalled animation frame, only present cues from the part still on screen.
        if (count - i <= 3 || frame.after.status !== 'running') {
          for (const cue of runnerFrameSounds(frame)) playGameSound(cue)
          if (frame.collision || frame.collected.length) {
            live.feedback = { effect: frame.collision ? 'impact' : 'pickup', tick: frame.after.tick, startedAt: performance.now() }
          }
        }
        live.state = frame.after
        live.frames.push(frame)
        if (live.state.status !== 'running') {
          live.phase = live.state.status
          setPhase(live.phase)
          report(live)
        }
      } catch (error) { problem(live, error) }
    }
    setState(live.state)
  })
  useEffect(() => {
    if (phase !== 'running') return
    let frame = 0, previous = performance.now()
    function animate(now: number) {
      if (lap !== current.current || lap.phase !== 'running') return
      const count = lap.clock.advance(now - previous)
      previous = now
      if (count) step(lap, count)
      if (lap.phase === 'running') frame = requestAnimationFrame(animate)
    }
    function hide() { if (document.hidden && lap.phase === 'running') pause() }
    frame = requestAnimationFrame(animate)
    document.addEventListener('visibilitychange', hide)
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide) }
  }, [lap, phase])
  useEffect(() => {
    function key(event: KeyboardEvent) {
      const live = current.current
      const host = hostRef.current
      if (!host?.isConnected || host.closest('[hidden],[inert]') || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target && target !== document.body && target !== document.documentElement && !host.contains(target)) return
      if (target?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),dialog,.runner-game[data-runner-fullscreen] .runner-details')) return
      const pressed = event.code || event.key
      const space = pressed === 'Space' || event.key === ' '
      const enter = event.key === 'Enter'
      // Leave activation of a deliberately focused control to the browser.
      if ((enter || space) && target?.closest('button,a[href],summary,[role="button"]')) return
      if (enter || pressed === 'KeyR' || event.key.toLowerCase() === 'r' || (space && live.phase !== 'running' && live.phase !== 'paused')) {
        event.preventDefault()
        if (!event.repeat) restart.current()
        return
      }
      if (live.phase !== 'running' || live.mode !== 'manual') return
      let move: Exclude<RunnerAction, 'run'> | undefined
      if (live.track.orientation === 'vertical') {
        if (pressed === 'ArrowLeft') move = 'left'
        if (pressed === 'ArrowRight') move = 'right'
      } else {
        if (space || pressed === 'ArrowUp') move = 'jump'
        if (pressed === 'ArrowDown') move = 'slide'
      }
      if (!move) return
      event.preventDefault()
      if (!event.repeat) action(move)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [hostRef])

  function verify() {
    stopChecking()
    const inspector = new Worker(new URL('./runnerVerification.worker.ts', import.meta.url), { type: 'module' })
    worker.current = inspector
    setChecking(true)
    let count = 0
    inspector.onmessage = ({ data }: MessageEvent<RunnerVerification>) => {
      if (worker.current !== inspector) return
      setResults(old => [...old, data])
      if (++count === level.tracks.length) {
        inspector.terminate()
        worker.current = undefined
        setChecking(false)
      }
    }
    inspector.onerror = () => {
      inspector.terminate()
      worker.current = undefined
      setChecking(false)
      setResults(old => [...old, ...level.tracks.filter(map => !old.some(result => result.trackId === map.id))
        .map(map => ({ trackId: map.id, finished: false, tick: 0, cells: 0, issue: { code: 'internal' } }))])
    }
    inspector.postMessage({ tracks: level.tracks, source })
  }
  const busy = phase === 'running' || phase === 'paused'
  const finished = phase === 'finished' || phase === 'failed' || phase === 'error'
  const inspect = review === undefined ? undefined : lap.frames[review]
  const show = inspect?.before ?? state
  const sensors = inspect?.sensors ?? describeRunnerSensors(track, show)
  const last = lap.frames.at(-1)
  const playGhost = lap.ghost ?? (phase === 'ready' && ghostOn ? savedGhost : undefined)
  const ghostAt = (tick: number) => !playGhost ? undefined : playGhost.frames[tick]?.before ?? playGhost.state
  const recorded = (mode === 'manual' && lap.frames.length ? lap.frames : manual.current.get(track.id)) ?? savedGhost?.frames
  const traceIndices = finished ? lap.frames.flatMap((frame, index) => frame.collision ? [index] : []) : []
  const canReview = finished && lap.frames.length > 0
  const viewLine = inspect?.decision.line
  const label = phase === 'paused' ? t('已暂停', 'Paused') : phase === 'failed'
    ? state.reason === 'gap' ? t('落入断桥', 'Fell into a gap') : t('碰撞停机', 'Stopped by damage')
    : phase === 'finished' ? t('冲线成功', 'Finished') : phase === 'error' ? t('程序暂停', 'Program stopped')
    : phase === 'ready' ? t('准备起跑', 'Ready to run') : modeName(mode, t)
  const displayedTicks = show.tick
  function saveMoves(code: string) {
    changeSource(code)
    setViewingSavedCode(false)
    if (fullscreen) setConsoleOpen(false)
  }
  function openSavedCode() {
    if (current.current.phase === 'running') pause()
    if (fullscreen) setConsoleOpen(true)
    setViewingSavedCode(true)
    requestAnimationFrame(() => editor.current?.focus())
  }
  function closeSavedCode() {
    setViewingSavedCode(false)
    if (fullscreen) setConsoleOpen(false)
    hostRef.current?.focus({ preventScroll: true })
    if (!fullscreen) playArea.current?.scrollIntoView({ block: 'nearest' })
  }
  const sizeLabel = fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏跑酷', 'Fullscreen runner')
  const modeControls = <div className="runner-mode-controls">
    <div className="segmented runner-mode" role="group" aria-label={t('控制方式', 'Control method')}>
      <button type="button" disabled={phase === 'running'} aria-pressed={mode === 'manual'} data-testid="runner-manual" onClick={() => selectMode('manual')}><Icon name="touch" />{t('手动', 'Manual')}</button>
      <button type="button" disabled={phase === 'running'} aria-pressed={mode === 'python'} data-testid="runner-python" onClick={() => selectMode('python')}><Icon name="algorithms" />Python</button>
    </div>
    {level.tracks.length > 1 && <label className="runner-track-select">{t('赛道排列', 'Layout')}
      <select data-testid="runner-track" disabled={phase === 'running'} value={track.id} onChange={e => selectTrack(level.tracks.find(item => item.id === e.target.value)!)}>
        {level.tracks.map(item => <option key={item.id} value={item.id}>{item.label[locale]}</option>)}
      </select>
    </label>}
  </div>
  const resultStrip = <div className="runner-result" data-phase={phase} aria-live="polite">
    <strong>{label}</strong>
    {phase === 'ready' && mode === 'manual' && <>
      <span className="runner-key-hint">{vertical ? t('← 左移 · → 右移', '← move left · → move right') : t('空格或 ↑ 跳跃 · ↓ 滑铲', 'Space or ↑ to jump · ↓ to slide')}</span>
      <span className="runner-swipe-hint">{vertical ? t('在跑道上左右滑动换道', 'Swipe left or right to change lanes') : t('在跑道上上滑跳跃 · 下滑滑铲', 'Swipe up to jump · swipe down to slide')}</span>
    </>}
    {finished && <span data-testid="runner-result">{modeName(lap.mode, t)} · {seconds(state.tick)} s · {t('电芯', 'Cells')} {state.cells.length}/{track.cells.length}</span>}
    {phase === 'finished' && lap.ghost && <span data-testid="runner-ghost-result">{t('影子', 'Shadow')} {seconds(lap.ghost.state.tick)} s · {t('电芯', 'Cells')} {lap.ghost.state.cells.length} · {
      state.tick === lap.ghost.state.tick ? t('同时冲线', 'Photo finish') : state.tick < lap.ghost.state.tick ?
      t('领先 ', 'Ahead by ') + seconds(lap.ghost.state.tick - state.tick) + ' s' : t('落后 ', 'Behind by ') + seconds(state.tick - lap.ghost.state.tick) + ' s'}</span>}
    {lap.issue && <span role="alert">{issueText(locale, lap.issue, track)}</span>}
    {fullscreen && phase === 'finished' && nextDestination && <VictoryAction destination={nextDestination} fullscreen />}
  </div>

  return <section className="runner-game" data-testid="runner-game" ref={hostRef} tabIndex={-1} data-runner-fullscreen={fullscreen || undefined} aria-label={t('机器人跑酷', 'Robot Runner')}
    data-track={track.id} data-status={phase} data-mode={mode} data-tick={displayedTicks} data-x={show.x}
    data-orientation={vertical ? 'vertical' : 'horizontal'} data-lane={sensors.state.lane} data-lane-position={vertical ? show.lanePosition : undefined}
    data-changing={sensors.state.changing} data-left-blocked={sensors.state.left_blocked} data-front-blocked={sensors.state.front_blocked}
    data-right-blocked={sensors.state.right_blocked}
    data-hits={show.hits} data-cells={show.cells.length} data-grounded={sensors.state.grounded}
    data-floor-ahead={sensors.state.floor_ahead} data-low-blocked={sensors.state.low_blocked}
    data-high-blocked={sensors.state.high_blocked} data-sliding={sensors.state.sliding} data-ghost={Boolean(playGhost)}>
    <header className="runner-toolbar">
      {fullscreen ? <strong className="runner-fullscreen-title">{level.title[locale]}</strong> : modeControls}
      <div className="runner-screen-tools" {...touchButtons}>
        <ChallengeSoundControl locale={locale} />
        {fullscreen && <button type="button" className="subtle-button" data-testid="runner-fullscreen-console"
          aria-controls={consoleId} aria-expanded={consoleOpen} onClick={() => {
            setConsoleOpen(!consoleOpen)
            if (consoleOpen) {
              setViewingSavedCode(false)
              hostRef.current?.focus({ preventScroll: true })
            }
          }}>
          <Icon name="sliders" /><span>{t('控制台', 'Console')}</span>
        </button>}
        <button type="button" ref={toggleRef} data-testid="runner-fullscreen-toggle" className="subtle-button"
          aria-pressed={fullscreen} aria-label={sizeLabel} title={sizeLabel} onClick={() => {
            setConsoleOpen(false)
            toggleFullscreen()
          }}><Icon name={fullscreen ? 'close' : 'fullscreen'} /><span>{sizeLabel}</span></button>
      </div>
    </header>
    <div className="runner-play-area" ref={playArea}>
      <div className="runner-field">
        <RunnerScene picture={{ track, state: show, frames: lap.frames, previous: !inspect && phase === 'running' ? last?.before : undefined,
          ghost: ghostAt(displayedTicks), previousGhost: ghostAt(Math.max(0, displayedTicks - 1)),
          rays: sensorsOn || inspect ? sensors.rays : undefined, feedback: !inspect ? lap.feedback : undefined }}
          idle={phase === 'ready'} playing={phase === 'running'} swipe={phase === 'running' && mode === 'manual'}
          locale={locale} label={vertical ? t('维修站三车道跑道，左右滑动换道', 'Three-lane station track. Swipe left or right to change lanes.')
            : t('维修站跑道，上滑跳跃、下滑滑铲', 'Station track. Swipe up to jump or down to slide.')} onAction={action} />
        <div className="runner-hud">
          <span className="runner-clock"><span className="sr-only">{t('用时', 'Time')}</span>{seconds(displayedTicks)} s</span>
          <span className="runner-charge"><i aria-hidden="true" /><span className="sr-only">{t('电芯', 'Cells')}</span>{show.cells.length}/{track.cells.length}</span>
          <span className="runner-hit"><i aria-hidden="true">×</i><span className="sr-only">{t('碰撞', 'Hits')}</span>{show.hits}/{track.maxHits}</span>
        </div>
        <span className="runner-course-name">{track.label[locale]}</span>
        <div className="runner-course-progress" role="progressbar" aria-label={t('赛道进度', 'Race progress')} aria-valuenow={Math.round(100 * show.x / track.length)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: Math.min(100, 100 * show.x / track.length) + '%' }} />
        </div>
      </div>
      <div className="runner-controls" {...touchButtons}>
        <div className="runner-launch">
          <button type="button" data-testid="runner-start" className={busy ? 'subtle-button' : 'primary-button'}
            aria-keyshortcuts={busy ? 'Enter R' : 'Enter Space R'}
            title={t('Enter 或空格起跑 · R 重跑', 'Enter or Space to start · R to retry')} onClick={() => start()}>
            {busy || finished ? <Icon name="refresh" /> : <span aria-hidden="true">▶</span>}
            {busy || finished ? t('再跑一次', 'Run again') : mode === 'manual' ? t('手动起跑', 'Start manual run') : t('运行 Python', 'Run Python')}
            <kbd className="runner-key-hint" aria-hidden="true">{busy || finished ? 'R' : 'Enter'}</kbd>
          </button>
          {busy && <button type="button" data-testid="runner-pause" className="subtle-button" onClick={pause}>{phase === 'paused' ? t('继续', 'Resume') : t('暂停', 'Pause')}</button>}
        </div>
        {mode === 'manual' && <div className="runner-pads" role="group" aria-label={t('跑酷动作', 'Runner actions')}>
          {vertical ? <>
            <button type="button" data-testid="runner-left" disabled={phase !== 'running'} data-active={state.lanePosition > state.lane} onClick={() => action('left')}><b aria-hidden="true">←</b>{t('左移', 'Left')}</button>
            <button type="button" data-testid="runner-right" disabled={phase !== 'running'} data-active={state.lanePosition < state.lane} onClick={() => action('right')}><b aria-hidden="true">→</b>{t('右移', 'Right')}</button>
          </> : <>
            <button type="button" data-testid="runner-jump" disabled={phase !== 'running'} data-active={state.jumpTick > 0} onClick={() => action('jump')}><b aria-hidden="true">↑</b>{t('跳跃', 'Jump')}</button>
            <button type="button" data-testid="runner-slide" disabled={phase !== 'running'} data-active={state.slideTicks > 0} onClick={() => action('slide')}><b aria-hidden="true">↓</b>{t('滑铲', 'Slide')}</button>
          </>}
        </div>}
      </div>
    </div>
    {fullscreen && finished && resultStrip}
    <section className="runner-details" data-testid="runner-panel" id={consoleId} aria-label={t('控制台', 'Console')}
      hidden={fullscreen && !consoleOpen}>
      {fullscreen && modeControls}
      <div className="runner-options">
        <label><input type="checkbox" data-testid="runner-sensors" checked={sensorsOn || Boolean(inspect)} disabled={Boolean(inspect)}
          onChange={e => setSensorsOn(e.target.checked)} />{t('探测线', 'Sensor beams')}</label>
        <label className="runner-ghost-option"><input type="checkbox" data-testid="runner-ghost" checked={ghostOn} disabled={busy || !savedGhost}
          onChange={e => setGhostOn(e.target.checked)} />{t('挑战我的影子', 'Race my shadow')}
          <small>{savedGhost ? seconds(savedGhost.state.tick) + ' s' : t('手动完赛后开启', 'Finish a manual run to unlock')}</small></label>
        <details className="runner-rules"><summary>{t('操作规则', 'Controls')}</summary>
          {vertical ? <>
            <p>{t('在跑道上向左或向右滑动一次，就向旁边换一条道。也可以按 ←、→ 或点换道按钮。',
              'Swipe left or right on the track to move one lane. You can also use ← and → or tap a lane button.')}</p>
            <p>{t('芽芽从中道起跑。每次换道用 ' + seconds(RUNNER_SHIFT_TICKS) + ' 秒，站稳后可以再次换道。',
              'Sprout starts in the center lane. Each lane change takes ' + seconds(RUNNER_SHIFT_TICKS) + ' s. Finish one change before starting another.')}</p>
          </> : <><p>{t('空格或 ↑ 跳跃，↓ 滑铲。触屏可在跑道上上滑或下滑，也可以点按动作按钮。',
            'Press Space or ↑ to jump and ↓ to slide. Swipe up or down on the track, or tap an action button.')}</p>
          <p>{t('每拍 ' + RUNNER_TICK_MS + ' 毫秒。跳跃持续 ' + seconds(RUNNER_JUMP_TICKS) + ' 秒，滑铲持续 ' + seconds(RUNNER_SLIDE_TICKS) + ' 秒。动作结束前的新动作会被忽略，落地后可再次出招。',
            'One tick is ' + RUNNER_TICK_MS + ' ms. Jumps last ' + seconds(RUNNER_JUMP_TICKS) + ' s and slides last ' + seconds(RUNNER_SLIDE_TICKS) + ' s. New actions are ignored until the move ends and the robot is on the ground.')}</p></>}
        </details>
      </div>
      {(sensorsOn || inspect) && <Sensors sensors={sensors} t={t} />}
      {!fullscreen && resultStrip}
      <div className="runner-replay-actions">
        {mode === 'manual' && <SaveMovesToCode key={track.id} locale={locale} disabled={phase === 'running' || !recorded?.length}
          draft={draft.current.source} getCode={() => exportRunnerCode(runnerActions(recorded ?? []))} onSave={saveMoves} onOpen={openSavedCode} />}
        {canReview && <button type="button" className="subtle-button" data-testid="runner-review" aria-expanded={review !== undefined}
          onClick={() => setReview(review !== undefined ? undefined : (traceIndices.at(-1) ?? lap.frames.length - 1))}>
          <Icon name="record" />{review !== undefined ? t('收起回放', 'Close replay') : t('回看关键时刻', 'Review key moments')}
        </button>}
      </div>
      {inspect && review !== undefined && <section className="runner-review" aria-label={t('关键时刻回放', 'Key moment replay')}>
        <header><h3>{t('关键时刻', 'Key moments')}</h3><span>{t('动作前', 'Before action')} · {seconds(inspect.before.tick)} s</span></header>
        {traceIndices.length > 0 && <div className="runner-events">{traceIndices.map(i => <button key={i} type="button" className="subtle-button"
          aria-pressed={review === i} onClick={() => setReview(i)}>{seconds(lap.frames[i].before.tick)} s · {obstacleName(lap.frames[i].collision!, t, vertical)}</button>)}</div>}
        <div className="runner-seek">
          <button type="button" className="subtle-button" disabled={review === 0} onClick={() => setReview(review - 1)} aria-label={t('上一拍', 'Previous tick')}>‹</button>
          <input type="range" data-testid="runner-review-tick" aria-label={t('选择回放时刻', 'Replay tick')} min={0} max={lap.frames.length - 1} value={review} onChange={e => setReview(Number(e.target.value))} />
          <button type="button" className="subtle-button" disabled={review === lap.frames.length - 1} onClick={() => setReview(review + 1)} aria-label={t('下一拍', 'Next tick')}>›</button>
        </div>
        <div className="runner-decision"><span>tick {inspect.before.tick}</span><span>{vertical
          ? t('车道 ' + show.lane, 'Lane ' + show.lane) + (sensors.state.changing ? t(' · 换道中', ' · Changing lanes') : '')
          : sensors.state.grounded ? t('已着地', 'Grounded') : t('空中', 'Airborne')}</span>
          <strong data-testid="runner-review-action">{modeName(lap.mode, t)} → <code>{inspect.decision.action}</code></strong>
          {inspect.executed !== inspect.decision.action && <span>{vertical && !sensors.state.changing
            ? t('已到赛道边缘，本拍继续前进', 'At the edge of the track, kept running')
            : t('动作尚未结束，本拍继续前进', 'Move still active; continued forward')}</span>}
        </div>
        {viewLine !== undefined && <pre className="runner-source-line" data-testid="runner-review-line"><b>L{viewLine}</b><code>{lap.source.split('\n')[viewLine - 1]}</code></pre>}
      </section>}
      {(mode === 'python' || viewingSavedCode) && <section className="runner-editor">
        <header><label htmlFor="runner-code">{t('驾驶程序', 'Driving program')}</label>
          {viewingSavedCode ? <button type="button" className="subtle-button" onClick={closeSavedCode}>{t('返回跑道', 'Back to track')}</button> : <code>decide(state)</code>}</header>
        <CodeField id="runner-code" data-testid="runner-code" value={source} onChange={changeSource} locale={locale}
          inputRef={editor} disabled={busy && !viewingSavedCode} onRun={busy && !viewingSavedCode ? undefined : () => start('python')}
          maxLength={12000} rows={Math.min(12, Math.max(5, source.split('\n').length))} />
        {viewingSavedCode && <button type="button" className="primary-button" onClick={() => start('python')}>{t('运行 Python', 'Run Python')}</button>}
        <details className="runner-api"><summary>{t('可读取的传感器与状态', 'Sensors and robot state')}</summary>
          <dl>{(vertical ? verticalInputs : horizontalInputs).map(([key, zh, en]) =>
            <div key={key}><dt><code>{key}</code></dt><dd>{t(zh, en)}</dd></div>)}
            <div><dt><code>tick</code></dt><dd>{t('已跑过的拍数', 'Ticks already elapsed')}</dd></div>
          </dl>
          <p>{t('每拍返回一个动作', 'Return one move per tick')} <code>"run"</code> / <code>{vertical ? '"left"' : '"jump"'}</code> / <code>{vertical ? '"right"' : '"slide"'}</code></p>
        </details>
        {level.tracks.length > 1 && <div className="runner-verification">
          <button type="button" className="subtle-button" data-testid="runner-verify" disabled={checking || busy} onClick={verify}>
            {checking ? t('验证中…', 'Checking…') : t('验证所有排列', 'Check all layouts')}</button>
          {results.length > 0 && <ul aria-live="polite">{results.map(result => {
            const map = level.tracks.find(item => item.id === result.trackId)!
            return <li key={map.id} data-testid="runner-verification" data-track={map.id} data-finished={result.finished}>
              <strong>{map.label[locale]}</strong> <span>{result.issue ? issueText(locale, result.issue, map) : result.finished
                ? t('冲线', 'Finished') : result.reason === 'gap' ? t('落入断桥', 'Fell into a gap') : t('碰撞停机', 'Stopped by damage')}</span>
              {!result.issue && <span>{seconds(result.tick)} s · {t('电芯', 'Cells')} {result.cells}/{map.cells.length}</span>}
              {!result.finished && <button type="button" className="text-button" disabled={busy} onClick={() => {
                selectTrack(map); editor.current?.focus()
              }}>{t('在此排列修改', 'Edit for this layout')}</button>}
            </li>
          })}</ul>}
        </div>}
      </section>}
    </section>
  </section>
}
