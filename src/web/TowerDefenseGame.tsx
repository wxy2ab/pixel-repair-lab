import { useCallback, useContext, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react'
import { ProgramError } from '../engine/python'
import {
  availableTowerKinds, compileTowerPolicy, createTowerState, stepTowerDefense, towerActionIssue, towerRefund, towerWavesCleared,
  TOWER_BRANCH_COST, TOWER_BRANCH_MAX, TOWER_LOCKED_CREDITS, TOWER_MAX_LEVEL, TOWER_RULES, TOWER_UPGRADE_COST,
  towerOrderIssues, towerSpawnEnemy, type TowerDefenseLevel, type TowerEnemyKind, type TowerKind,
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
import { towerAbilities, towerEnemyNames, towerNames, towerRoles, towerSpecials } from './towerDefenseText'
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
  const energyTaps = useRef(0)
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
  const editorId = useId()
  const destination = useContext(MapVictoryContext).fullscreen
  const kinds = availableTowerKinds(config)
  const finished = state.status !== 'playing'
  const tower = state.towers.find(item => item.pad === selected)
  const rank = tower?.branchLevel ?? 0
  const fallback = useCallback(() => setView('2d'), [])
  const intel = useMemo(() => config.waves.map((wave, waveIndex) => {
    const lanes = new Map<number, Map<TowerEnemyKind, number>>()
    for (let i = 0; i < wave.count; i++) {
      const enemy = towerSpawnEnemy(wave, waveIndex, wave.start + i * wave.interval, i + 1)
      const route = enemy.route ?? 0, kind = enemy.kind ?? 'scout'
      const group = lanes.get(route) ?? new Map<TowerEnemyKind, number>()
      group.set(kind, (group.get(kind) ?? 0) + 1)
      lanes.set(route, group)
    }
    return [...lanes]
  }), [config.waves])

  function changeView(next: BoardView) {
    rememberBoardView(next)
    setView(next)
  }
  function reset() {
    const next = createTowerState(config)
    energyTaps.current = 0
    live.current = next
    setState(next)
    setAuto(false)
    setSelected(null)
    setLastOrder('')
    setError(undefined)
    policy.current = undefined
    challenge?.onStart()
  }
  function tapEnergy() {
    const before = live.current
    if (before.status !== 'playing' || before.creditsLocked) return
    if (++energyTaps.current === 11) {
      const next = { ...before, credits: TOWER_LOCKED_CREDITS, creditsLocked: true }
      live.current = next
      setState(next)
    }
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

  const turn = state.turn
  const timedStep = useEffectEvent((scheduledTurn: number) => {
    if (!hostRef.current?.isConnected || document.hidden) { setAuto(false); return }
    if (auto && live.current.turn === scheduledTurn) advance()
  })
  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(() => timedStep(turn), turnMs)
    const pauseWhenHidden = () => { if (document.hidden) setAuto(false) }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', pauseWhenHidden) }
  }, [turn, auto])

  function toggleAuto() {
    if (auto) setAuto(false)
    else if (advance()) {
      setAuto(true)
      if (fullscreen) setEditorOpen(false)
    }
  }

  const playLabel = auto ? t('暂停', 'Pause') : state.turn ? t('继续防守', 'Resume defense') :
    mode === 'python' ? t('运行 Python', 'Run Python') : t('开始防守', 'Start defense')
  const unavailable = (action: string) => finished || !selected || Boolean(towerActionIssue(config, state, action + ':' + selected))
  const screenLabel = fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏塔防', 'Fullscreen defense')
  const energy = (amount: number) => t(`${amount} 能量`, `${amount} energy`)
  function attackType(kind: TowerKind) {
    const rule = TOWER_RULES[kind]
    const targets = { ground: t('地面', 'ground'), air: t('对空', 'air'), both: t('地空', 'ground & air') }
    return (rule.element === 'physical' ? t('物理', 'Physical') : t('魔法', 'Magic')) + ' · ' + targets[rule.targets]
  }
  const padMenu = mode === 'manual' && selected && !finished && <>
    <div className="tower-game-pad"><strong>{t('塔位', 'Pad')} {selected}</strong>
      <span>{tower ? towerNames[tower.kind][locale] + ' · Lv.' + tower.level : t('可建造', 'Available')}</span></div>
    <div className="tower-game-build">
      {!tower ? kinds.map(kind => <button type="button" key={kind} data-kind={kind} data-testid={'tower-build-' + kind}
        title={towerAbilities[kind][locale]} disabled={unavailable(kind)} onClick={() => advance(kind + ':' + selected)}>
        <b>{towerNames[kind][locale]}</b><small>{energy(TOWER_RULES[kind].cost)} · {towerRoles[kind][locale]}</small>
        <small>{attackType(kind)}</small>
      </button>) : <>
        {tower.level < TOWER_MAX_LEVEL ? <button type="button" data-testid="tower-upgrade" disabled={unavailable('upgrade')}
          onClick={() => advance('upgrade:' + selected)}><b>{t('升级', 'Upgrade')} · Lv.{tower.level + 1}</b>
          <small>{energy(TOWER_UPGRADE_COST)}</small></button> : (['pierce', 'special'] as const)
          .filter(branch => !tower.branch || tower.branch === branch).map(branch => {
            const special = towerSpecials[tower.kind]
            return <button type="button" key={branch} className="tower-branch" data-testid={'tower-' + branch}
              disabled={unavailable(branch)} onClick={() => advance(branch + ':' + selected)}>
              <b>{branch === 'pierce' ? t('穿透', 'Piercing') : special.name[locale]} · {Math.min(rank + 1, TOWER_BRANCH_MAX)}/{TOWER_BRANCH_MAX}</b>
              <small>{branch === 'pierce' ? t('每阶伤害加一，忽略 20 个百分点的抗性', 'Each rank adds one damage and bypasses 20 percentage points of resistance') : special.effect[locale]}</small>
              <small>{rank === TOWER_BRANCH_MAX ? t('已满阶', 'Max rank') : energy(TOWER_BRANCH_COST)}</small>
            </button>
          })}
        <button type="button" data-testid="tower-sell" disabled={unavailable('sell')} onClick={() => advance('sell:' + selected)}
          title={t('拆除占用一回合，全额返还建造、升级和专精费用。', 'Selling takes one turn and refunds all build, upgrade and ability costs.')}>
          <b>{t('拆除回收', 'Sell tower')}</b><small>{state.creditsLocked
            ? t(`能量锁定在 ${TOWER_LOCKED_CREDITS}`, `Energy locked at ${TOWER_LOCKED_CREDITS}`)
            : t(`返还 ${towerRefund(tower)} 能量`, `Refund ${towerRefund(tower)} energy`)}</small>
        </button>
      </>}
    </div>
    {tower && tower.level === TOWER_MAX_LEVEL && <p className="tower-branch-hint">{tower.branch
      ? t(`当前专精 ${rank}/${TOWER_BRANCH_MAX}`, `Current ability rank ${rank}/${TOWER_BRANCH_MAX}`)
      : t('选定一项专精后，可沿该分支升至三阶。', 'Choose one ability, then train it up to rank three.')}</p>}
  </>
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
    <div className="tower-game-hud">
      <dl><dt>{t('核心耐久', 'Core health')}</dt><dd>{state.health}<small> / {config.core}</small></dd></dl>
      <button type="button" className="tower-game-energy" data-testid="tower-energy" onClick={tapEnergy} disabled={finished}>
        <span>{state.creditsLocked ? t('能量已锁定', 'Energy locked') : t('能量', 'Energy')}</span>
        <b>{state.credits}</b>
      </button>
      <dl><dt>{t('波次', 'Wave')}</dt><dd>{state.wave}<small> / {config.waves.length}</small></dd></dl>
      <dl><dt>{t('回合', 'Turn')}</dt><dd>{state.turn}</dd></dl>
    </div>
    <TowerDefenseScene config={config} state={state} view={view} selected={selected} onSelect={setSelected}
      padMenu={padMenu} onDismiss={() => setSelected(null)} locale={locale} onViewFallback={fallback}
      hint={mode === 'manual' && !selected && state.turn === 0 ? t('点塔位部署防御塔', 'Tap a pad to deploy a tower') : undefined}
      stepMs={turnMs} idle={state.status === 'playing' && (state.turn === 0 || auto)}/>
    <div className="tower-game-deck">
      {!finished && <details className="tower-loadout"><summary>{t('防线情报', 'Defense intel')}</summary>
        <p>{t('基础升到 4 级可选择专精。重甲抵消 60% 物理伤害，魔盾抵消 60% 魔法伤害。飞行单位会越过小兵。', 'Choose an ability at level 4. Armor absorbs 60% of physical damage and wards absorb 60% of magic damage. Fliers pass over soldiers.')}</p>
        <ol className="tower-wave-list">{config.waves.map((wave, index) => <li key={index}>
          <b>{t(`第 ${index + 1} 波`, `Wave ${index + 1}`)}</b>
          <span>{t(`第 ${wave.start} 回合 · ${wave.count} 台`, `Turn ${wave.start} · ${wave.count} enemies`)}</span>
          {intel[index].map(([route, group]) => <span key={route} className="tower-wave-lane">
            {Boolean(config.routes?.length) && t(`路线 ${route} · `, `Route ${route} · `)}
            {[...group].map(([kind, count]) => towerEnemyNames[kind][locale] + ' ×' + count).join(' / ')}
          </span>)}
        </li>)}</ol>
        <dl>{kinds.map(kind => {
          const rule = TOWER_RULES[kind]
          return <div key={kind}><dt>{towerNames[kind][locale]} · {attackType(kind)}</dt>
            <dd>{towerAbilities[kind][locale]}
              <small>{kind === 'barracks' ? t('小兵基础生命为 3 加上兵营等级', 'Soldier health starts at 3 plus the barracks level')
                : t(`初始伤害 ${rule.damage} · 射程 ${rule.range} 格 · 攻击间隔 ${rule.cooldown} 回合`,
                  `Base damage ${rule.damage} · Range ${rule.range} tiles · Fires every ${rule.cooldown} turn${rule.cooldown === 1 ? '' : 's'}`)}</small>
              <small>{towerSpecials[kind].name[locale]} · {towerSpecials[kind].effect[locale]}</small>
            </dd></div>
        })}</dl>
      </details>}
      {mode === 'python' && <>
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
            ['"upgrade:A" / "wait"', t('提升基础等级（最高 4 级） / 等一回合', 'Increase the base level (up to 4) / wait one turn')],
            ['"pierce:A"', t('4 级选择穿透或提升其阶数。每阶伤害加一，忽略 20 个百分点的抗性', 'At level 4, choose or improve Piercing. Each rank adds one damage and bypasses 20 percentage points of resistance')],
            ['"special:A"', t('4 级选择该塔的专属能力或提升其阶数。两种专精均为每阶 4 能量，最多三阶。能力见防线情报', 'At level 4, choose or improve the tower-specific ability in Defense intel. Both branches cost 4 energy per rank up to rank three')],
            ['"sell:A"', t('拆除 A 位的塔，全额返还建造、升级与专精费用', 'Sell the tower on A for its full build, upgrade and ability costs')],
            ['state["pads"]["A"]', t('塔的等级，0 表示空位', 'Tower level, 0 for an empty pad')],
            ['state["branches"]["A"] / state["branch_levels"]["A"]', t('所选专精及阶数', 'Chosen ability and its rank')],
            ['state["available_towers"]', t('本关可建造的塔型列表', 'Tower types available on this map')],
            ['state["credits"] / state["health"]', t('可用能量 / 核心耐久', 'Available energy / core health')],
            ['state["turn"] / state["wave"]', t('已运行回合 / 当前波次', 'Turns played / current wave')],
            ['state["routes"]', t('从入口到出口的路线列表，编号从 0 开始', 'Paths from entrance to exit, numbered from zero')],
            ['state["enemies"]', t('敌人位置 x、y、生命 hp、种类 kind、路线 route、飞行状态 flying 和两项抗性 physical_resistance、magic_resistance', 'Each enemy has x, y, hp, kind, route, flying, physical_resistance and magic_resistance')],
            ['state["soldiers"]', t('道路上驻防的小兵', 'Soldiers posted on the road')],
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
