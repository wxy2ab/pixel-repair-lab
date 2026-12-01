import { useCallback, useContext, useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { ProgramError } from '../engine/python'
import {
  availableTowerKinds, compileTowerPolicy, createTowerState, stepTowerDefense, towerActionIssue, towerWavesCleared,
  TOWER_MAX_LEVEL, TOWER_RULES, TOWER_UPGRADE_COST, towerOrderIssues, type TowerDefenseLevel,
} from '../engine/towerDefense'
import type { Locale, RunIssue } from '../shared/types'
import { readBoardView, rememberBoardView, type BoardView } from './boardViewPreference'
import type { TowerDefenseChallengeDraft } from './challengeDraft'
import { ChallengeFailureReview } from './ChallengeFailureReview'
import type { ChallengeRunHandlers } from './challengeScore'
import { CodeField } from './CodeField'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { playGameSound } from './challengeSound'
import { Icon } from './icons'
import { runIssueText, tr } from './text'
import { towerAbilities, towerNames, towerRoles } from './towerDefenseText'
import TowerDefenseScene from './TowerDefenseScene'
import { useGameFullscreen } from './useGameFullscreen'
import { MapVictoryContext, VictoryAction } from './VictoryAction'
import './tower-defense-game.css'

type Props = {
  level: TowerDefenseLevel; locale: Locale; onComplete: () => void; onMistake?: () => void
  initialDraft?: TowerDefenseChallengeDraft; onDraftChange?: (draft: TowerDefenseChallengeDraft) => void
  challenge?: ChallengeRunHandlers
}
const turnMs = 560

export default function TowerDefenseGame({ level, locale, initialDraft, onDraftChange, onComplete, onMistake, challenge }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const config = level.defense
  const [state, setState] = useState(() => createTowerState(config))
  const live = useRef(state)
  const [auto, setAuto] = useState(false)
  const [mode, setMode] = useState(initialDraft?.mode ?? 'manual')
  const [source, setSource] = useState(initialDraft?.source ?? level.starterCode)
  const [selected, setSelected] = useState<string | null>(null)
  const [view, setView] = useState(readBoardView)
  const [error, setError] = useState<RunIssue>()
  const [lastOrder, setLastOrder] = useState('')
  const policy = useRef<ReturnType<typeof compileTowerPolicy>>(undefined)
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const [editorOpen, setEditorOpen] = useState(false)
  const [buildOpen, setBuildOpen] = useState(false)
  const editorId = useId()
  const buildId = useId()
  const destination = useContext(MapVictoryContext).fullscreen
  const kinds = availableTowerKinds(config)
  const finished = state.status !== 'playing'
  const tower = state.towers.find(item => item.pad === selected)
  const fallback = useCallback(() => setView('2d'), [])

  function changeView(next: BoardView) {
    rememberBoardView(next)
    setView(next)
  }
  function reset() {
    const next = createTowerState(config)
    live.current = next
    setState(next)
    setAuto(false)
    setSelected(null)
    setBuildOpen(false)
    setLastOrder('')
    setError(undefined)
    policy.current = undefined
    challenge?.onStart()
  }
  function changeMode(next: typeof mode) {
    if (next === mode) return
    if (!finished && state.turn > 0 && !window.confirm(t('切换玩法会重新部署这条防线，继续吗？', 'Switch controls and restart this defense?'))) return
    reset()
    setMode(next)
    setEditorOpen(next === 'python')
    onDraftChange?.({ kind: 'tower-defense', mode: next, source })
  }
  function edit(next: string) {
    setSource(next)
    setAuto(false)
    setError(undefined)
    policy.current = undefined
    onDraftChange?.({ kind: 'tower-defense', mode, source: next })
  }

  function advance(manualOrder = 'wait'): boolean {
    const before = live.current
    if (before.status !== 'playing') return false
    let order = manualOrder
    if (mode === 'python') {
      try {
        policy.current ??= compileTowerPolicy(source)
        order = policy.current(config, before)
      } catch (exception) {
        playGameSound('blocked')
        setError(exception instanceof ProgramError ? exception.issue : { code: 'internal' })
        setAuto(false)
        setEditorOpen(true)
        return false
      }
    }
    if (before.turn === 0) challenge?.onStart()
    const next = stepTowerDefense(config, before, order)
    live.current = next
    setState(next)
    setLastOrder(order)
    setError(undefined)
    if (next.status === 'playing') {
      if (next.rejected) setAuto(false)
      return !next.rejected
    }
    setAuto(false)
    setBuildOpen(false)
    const score = { kind: 'tower-defense' as const, mode, health: next.health, maxHealth: config.core,
      turns: next.turn, passed: towerWavesCleared(config, next), total: config.waves.length }
    if (next.status === 'won') {
      onComplete()
      challenge?.onWin(score, reset)
    } else {
      onMistake?.()
      challenge?.onFailure(score)
    }
    return false
  }

  const timedStep = useEffectEvent((turn: typeof state) => {
    if (!hostRef.current?.isConnected || document.hidden) { setAuto(false); return }
    if (auto && live.current === turn) advance()
  })
  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(() => timedStep(state), turnMs)
    const pauseWhenHidden = () => { if (document.hidden) setAuto(false) }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', pauseWhenHidden) }
  }, [state, auto])

  function toggleAuto() {
    if (auto) setAuto(false)
    else if (advance()) {
      setAuto(true)
      if (fullscreen) { setEditorOpen(false); setBuildOpen(false) }
    }
  }

  const playLabel = auto ? t('暂停', 'Pause') : state.turn ? t('继续防守', 'Resume defense') :
    mode === 'python' ? t('运行 Python', 'Run Python') : t('开始防守', 'Start defense')
  const unavailable = (action: string) => finished || !selected || Boolean(towerActionIssue(config, state, action + ':' + selected))
  const screenLabel = fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏塔防', 'Fullscreen defense')
  return <section ref={hostRef} className="tower-game" tabIndex={-1} role={fullscreen ? 'dialog' : undefined}
    aria-modal={fullscreen || undefined} aria-label={fullscreen ? level.title[locale] : t('维修站塔防', 'Tower Defense')}
    data-tower-fullscreen={fullscreen || undefined} data-testid="tower-game"
    data-mode={mode} data-turn={state.turn} data-status={state.status} data-running={auto} data-health={state.health}>
    <header className="tower-game-toolbar">
      <div className="tower-game-switch" role="group" aria-label={t('操控方式', 'Controls')}>
        <button type="button" aria-pressed={mode === 'manual'} onClick={() => changeMode('manual')}><Icon name="touch" />{t('手动', 'Manual')}</button>
        <button type="button" aria-pressed={mode === 'python'} onClick={() => changeMode('python')}><Icon name="algorithms" />Python</button>
      </div>
      {fullscreen && <strong className="tower-game-title">{level.title[locale]}</strong>}
      <div className="tower-game-view-tools">
        <ChallengeSoundControl locale={locale} label={t('塔防音效', 'Tower defense sound')} className="tower-sound-toggle"/>
        <div className="tower-game-switch" role="group" aria-label={t('地图视图', 'Map view')}>
          {(['2d', '3d'] as const).map(option => <button type="button" key={option} aria-pressed={view === option}
            onClick={() => changeView(option)}>{option.toUpperCase()}</button>)}
        </div>
        <button type="button" ref={toggleRef} className="subtle-button tower-screen-toggle" data-testid="tower-fullscreen"
          aria-label={screenLabel} title={screenLabel} aria-pressed={fullscreen}
          onClick={() => { setEditorOpen(false); toggleFullscreen() }}>
          <Icon name={fullscreen ? 'close' : 'fullscreen'}/><span>{screenLabel}</span>
          <small aria-hidden="true">{fullscreen ? t('退出', 'Exit') : t('全屏', 'Full')}</small>
        </button>
      </div>
    </header>
    <dl className="tower-game-hud">
      <div><dt>{t('核心耐久', 'Core health')}</dt><dd>{state.health}<small> / {config.core}</small></dd></div>
      <div><dt>{t('能量', 'Energy')}</dt><dd>{state.credits}</dd></div>
      <div><dt>{t('波次', 'Wave')}</dt><dd>{state.wave}<small> / {config.waves.length}</small></dd></div>
      <div><dt>{t('回合', 'Turn')}</dt><dd>{state.turn}</dd></div>
    </dl>
    <TowerDefenseScene config={config} state={state} view={view} selected={selected} onSelect={id => { setSelected(id); setBuildOpen(true) }}
      locale={locale} onViewFallback={fallback} stepMs={turnMs} idle={state.status === 'playing' && (state.turn === 0 || auto)}/>
    <div className="tower-game-deck">
      {mode === 'manual' ? <>
        {fullscreen && <button type="button" className="subtle-button tower-build-toggle" aria-controls={buildId} aria-expanded={buildOpen}
          onClick={() => setBuildOpen(!buildOpen)}>
          <Icon name="sliders"/>{t('塔位与建造', 'Tower controls')}{selected && ' · ' + selected}<span aria-hidden="true">{buildOpen ? '▴' : '▾'}</span>
        </button>}
        <div className="tower-game-build" id={buildId} data-expanded={buildOpen}>
        <div className="tower-game-pad">{selected === null ? t('点地图上的塔位', 'Tap a pad on the map') :
          <><strong>{t('塔位', 'Pad')} {selected}</strong><span>{tower ? towerNames[tower.kind][locale] + ' · Lv.' + tower.level : t('可建造', 'Available')}</span></>}</div>
        {kinds.map(kind => <button type="button" key={kind} data-kind={kind} data-testid={'tower-build-' + kind}
          title={towerAbilities[kind][locale]} disabled={unavailable(kind)} onClick={() => advance(kind + ':' + selected)}><b>{towerNames[kind][locale]}</b>
          <small>{towerRoles[kind][locale]} · {TOWER_RULES[kind].cost} {t('能量', 'energy')}</small></button>)}
        <button type="button" data-testid="tower-upgrade" disabled={unavailable('upgrade')} onClick={() => advance('upgrade:' + selected)}>
          <b>{t('升级', 'Upgrade')}</b><small>{tower?.level === TOWER_MAX_LEVEL ? t('已满级', 'Max level') : TOWER_UPGRADE_COST + t(' 能量', ' energy')}</small></button>
        <details className="tower-loadout"><summary>{t('比较本关的塔', 'Compare towers')}</summary>
          <dl>{kinds.map(kind => {
            const rule = TOWER_RULES[kind]
            return <div key={kind}><dt>{towerNames[kind][locale]}</dt><dd>{towerAbilities[kind][locale]}
              <small>{t(`初始伤害 ${rule.damage} · 射程 ${rule.range} 格 · 每 ${rule.cooldown} 回合发射`,
                `Base damage ${rule.damage} · Range ${rule.range} · Fires every ${rule.cooldown} turn${rule.cooldown === 1 ? '' : 's'}`)}</small></dd></div>
          })}</dl>
        </details>
      </div></> : <>
        {fullscreen && <button type="button" className="subtle-button tower-editor-toggle" aria-controls={editorId} aria-expanded={editorOpen}
          onClick={() => setEditorOpen(!editorOpen)}><Icon name="algorithms"/>{editorOpen ? t('收起程序', 'Hide program') : t('编辑程序', 'Edit program')}</button>}
        <div className="tower-game-editor" id={editorId} hidden={fullscreen && !editorOpen}>
        <label htmlFor="tower-defense-source">{t('防守程序', 'Defense program')}</label>
        {lastOrder && <output>{t(`第 ${state.turn} 回合`, `Turn ${state.turn}`)} · <code>{lastOrder}</code></output>}
        <CodeField id="tower-defense-source" locale={locale} value={source} onChange={edit} onRun={() => { if (!finished && !auto) toggleAuto() }} rows={8}/>
        <details><summary>{t('可用指令和读数', 'Orders and readings')}</summary>
          <p><code>decide(state)</code> {t('每回合返回一条指令。把 A 换成地图上的塔位。', 'returns one order per turn. Replace A with a pad on the map.')}</p>
          <dl>{[
            ...kinds.map(kind => ['"' + kind + ':A"', towerNames[kind][locale] + ' · ' + towerRoles[kind][locale]]),
            ['"upgrade:A" / "wait"', t('升级 / 等一回合', 'Upgrade / wait a turn')],
            ['state["pads"]["A"]', t('塔的等级，0 表示空位', 'Tower level, 0 for an empty pad')],
            ['state["available_towers"]', t('本关可建造的塔型列表', 'Tower types available on this map')],
            ['state["credits"] / state["health"]', t('可用能量 / 核心耐久', 'Available energy / core health')],
            ['state["turn"] / state["wave"]', t('已运行回合 / 当前波次', 'Turns played / current wave')],
            ['state["enemies"]', t('场上机器人列表，每项含 x、y 和 hp', 'Robots on the map, each with x, y and hp')],
          ].map(([code, label]) => <div key={code}><dt><code>{code}</code></dt><dd>{label}</dd></div>)}</dl>
        </details>
      </div></>}
      {error && <p className="tower-game-alert" role="alert">{error.code === 'wrongAnswer' && error.detail === 'decide'
        ? t(`第 ${error.line ?? 1} 行：请返回一种可用的塔防指令。`, `Line ${error.line ?? 1}: return one of the available defense orders.`)
        : runIssueText(locale, error)}</p>}
      {state.rejected && !error && <p className="tower-game-alert" role="status"><code>{lastOrder}</code> · {t(...towerOrderIssues[state.rejected])}</p>}
      {finished && <p className="tower-game-outcome" role="status" data-status={state.status}>{state.status === 'won'
        ? t('防守成功，核心安全！', 'Defense complete. Core secured!') : t('核心耐久耗尽', 'The core ran out of health')}</p>}
      {fullscreen && state.status === 'won' && destination && <VictoryAction fullscreen destination={destination}/>}
      {state.status === 'lost' && <ChallengeFailureReview onRetry={reset} review={{
        location: { zh: `第 ${state.turn} 回合，第 ${state.failedWave} 波有机器人到达核心。`, en: `A robot from wave ${state.failedWave} reached the core on turn ${state.turn}.` },
        gaps: [{ zh: `共有 ${state.escaped} 台通过防线。需要让核心坚持到最后一波结束。`, en: `${state.escaped} robots passed the defenses. The core must survive the last wave.` }],
      }}/>}
    </div>
    <div className="tower-game-play">
      <button type="button" className="primary-button" data-testid="tower-play" disabled={finished} onClick={toggleAuto}>{playLabel}</button>
      <button type="button" className="subtle-button" data-testid="tower-step" disabled={auto || finished} onClick={() => advance()}>{t('单步', 'Step')}</button>
      <button type="button" className="subtle-button" data-testid="tower-restart" onClick={reset}><Icon name="refresh"/>{t('重新开始', 'Restart')}</button>
      <span>{t('击退', 'Stopped')} {state.kills} · {t('漏过', 'Escaped')} {state.escaped}</span>
    </div>
  </section>
}
