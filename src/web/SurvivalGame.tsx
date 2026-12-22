import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  acceptSurvivalTask, createSurvivalState, deploySurvivalTurret, lockSurvivalCoins, stepSurvival, survivalDifficultyRules,
  SURVIVAL_TURRET_LIMIT, SURVIVAL_TURRET_SECONDS,
  survivalTaskOffer, SURVIVAL_STEP_MS, type SurvivalDifficulty, type SurvivalLevel,
} from '../shared/survival'
import type { Locale, Position } from '../shared/types'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { playGameSound } from './challengeSound'
import type { SurvivalChallengeDraft } from './challengeDraft'
import type { ChallengeRunHandlers } from './challengeScore'
import { SurvivalScene, type SurvivalSceneHandle } from './SurvivalScene'
import { SurvivalPlacementSurface } from './SurvivalPlacementSurface'
import { SurvivalLoadout, supplyReceipt } from './SurvivalLoadout'
import { SurvivalBuffStrip } from './SurvivalSupplies'
import { readBoardView, rememberBoardView, type BoardView } from './boardViewPreference'
import { MapVictoryContext, VictoryAction } from './VictoryAction'
import { useGameFullscreen } from './useGameFullscreen'
import { useGameActionTap } from './useGameActionTap'
import { useSurvivalStick } from './useSurvivalStick'
import { Icon } from './icons'
import { tr } from './text'
import './survival-game.css'
import './survival-stick.css'

type PatrolPhase = 'setup' | 'playing' | 'paused' | 'contracts'
type Phase = PatrolPhase | 'skills' | 'shop' | 'supplies' | 'placing' | 'ended'
const difficulties = { easy: { zh: '简单', en: 'Easy' }, medium: { zh: '中等', en: 'Medium' }, hard: { zh: '困难', en: 'Hard' } }
const ranks = Object.keys(difficulties) as SurvivalDifficulty[]
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
const clockText = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
const freshSeed = (seed: number) => (seed ^ crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0
const touchQuery = '(any-pointer: coarse)'
const touchAvailable = () => window.matchMedia(touchQuery).matches
function watchTouch(listener: () => void) {
  const query = window.matchMedia(touchQuery)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

function DifficultyChoice({ label, value, onSelect, locale }: {
  label: string; value: SurvivalDifficulty; onSelect: (rank: SurvivalDifficulty) => void; locale: Locale
}) {
  return <fieldset className="survival-difficulty"><legend>{label}</legend>
    <div>{ranks.map(rank => <button key={rank} type="button" aria-pressed={value === rank} data-rank={rank}
      onClick={() => onSelect(rank)}>{difficulties[rank][locale]}</button>)}</div>
  </fieldset>
}

export default function SurvivalGame({ level, locale, initialMode = 'easy', challenge, onComplete, onMistake, onDraftChange }: {
  level: SurvivalLevel; locale: Locale; initialMode?: SurvivalDifficulty; challenge?: ChallengeRunHandlers
  onComplete: () => void; onMistake?: () => void; onDraftChange?: (draft: SurvivalChallengeDraft) => void
}) {
  const config = level.survival
  const touchLayout = useSyncExternalStore(watchTouch, touchAvailable)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [initial] = useState(() => createSurvivalState(config, initialMode, freshSeed(config.seed)))
  const live = useRef(initial)
  const [phase, setPhase] = useState<Phase>('setup')
  const currentPhase = useRef<Phase>('setup')
  const returnPhase = useRef<PatrolPhase>('playing')
  const placementFrom = useRef<PatrolPhase | 'shop'>('playing')
  const [selectedSite, setSelectedSite] = useState<Position>()
  const shopTaps = useRef(0)
  const [view, setView] = useState(readBoardView)
  const [viewFailed, setViewFailed] = useState(false)
  const fallback = useCallback(() => { setView('2d'); setViewFailed(true) }, [])
  const [taskRank, setTaskRank] = useState<SurvivalDifficulty>('easy')
  const [, refresh] = useState(0)
  const scene = useRef<SurvivalSceneHandle>(null)
  const field = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const keys = useRef(new Set<string>())
  const { stick, marker, clearStick, startStick, moveStick, releaseStick } = useSurvivalStick(phase === 'playing')
  const actionTap = useGameActionTap(phase === 'playing' || phase === 'placing' ? phase : null, () => Boolean(stick.current),
    phase === 'placing' ? '.survival-placement' : '.survival-field-actions, .survival-toolbar')
  const lastReward = useRef({ levelAt: -10, coinsAt: -10, coins: 0 })
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const destination = useContext(MapVictoryContext).fullscreen
  const state = live.current
  const offer = phase === 'contracts' || phase === 'setup' ? survivalTaskOffer(state, taskRank) : undefined
  const remaining = Math.max(0, Math.ceil(config.durationSeconds - state.elapsed))

  function clearInput() {
    keys.current.clear()
    clearStick()
  }
  function enter(next: Phase) {
    clearInput()
    currentPhase.current = next
    setPhase(next)
  }
  function redraw() {
    scene.current?.draw(live.current)
    refresh(previous => previous + 1)
  }
  function reset() {
    live.current = createSurvivalState(config, live.current.difficulty, freshSeed(config.seed))
    shopTaps.current = 0
    lastReward.current = { levelAt: -10, coinsAt: -10, coins: 0 }
    setTaskRank('easy')
    enter('setup')
    challenge?.onStart()
    redraw()
  }
  function chooseLevel(rank: SurvivalDifficulty) {
    if (currentPhase.current !== 'setup' || rank === state.difficulty) return
    // Only the opening wave changes when the player adjusts difficulty before deploying.
    const opening = createSurvivalState(config, rank, state.seed)
    state.difficulty = rank
    state.enemies = opening.enemies
    state.spawned = opening.spawned
    state.nextId = opening.nextId
    state.random = opening.random
    onDraftChange?.({ kind: 'survival', mode: rank })
    redraw()
  }
  function accept() {
    if ((currentPhase.current !== 'contracts' && currentPhase.current !== 'setup') || !acceptSurvivalTask(live.current, taskRank)) return
    if (currentPhase.current === 'setup') challenge?.onStart()
    playGameSound('activate')
    enter('playing')
    redraw()
  }
  function openLoadout(mode: 'skills' | 'shop' | 'supplies') {
    const from = currentPhase.current
    if (from === 'ended' || from === 'placing' || from === mode) return
    if (from !== 'shop' && from !== 'skills' && from !== 'supplies') returnPhase.current = from
    enter(mode)
  }
  function tapShop() {
    if (currentPhase.current === 'ended' || currentPhase.current === 'placing') return
    if (!live.current.coinsLocked && ++shopTaps.current === 11) {
      lockSurvivalCoins(live.current)
      playGameSound('upgrade')
      redraw()
    }
    openLoadout('shop')
  }
  function startPlacement() {
    const from = currentPhase.current
    if (from !== 'playing' && from !== 'paused' && from !== 'contracts' && from !== 'shop') return
    if (!live.current.turretKits || live.current.turrets.length >= SURVIVAL_TURRET_LIMIT) return
    placementFrom.current = from
    setSelectedSite(undefined)
    enter('placing')
  }
  function placeTurret(point: Position) {
    if (currentPhase.current !== 'placing' || !deploySurvivalTurret(live.current, point)) return
    playGameSound('activate')
    enter(placementFrom.current === 'shop' ? returnPhase.current : placementFrom.current)
    redraw()
  }
  function changeView(next: BoardView) {
    setViewFailed(false)
    setView(next)
    rememberBoardView(next)
    if (currentPhase.current === 'playing') field.current?.focus({ preventScroll: true })
  }

  const finish = useEffectEvent(() => {
    const run = live.current
    const won = run.status === 'won'
    enter('ended')
    playGameSound(won ? 'win' : 'lose')
    const score = { kind: 'survival' as const, mode: run.difficulty, duration: config.durationSeconds,
      seconds: Math.min(config.durationSeconds, Math.floor(run.elapsed)), tasks: run.completedTasks, kills: run.kills,
      passed: Number(won), total: 1 as const }
    if (won) { onComplete(); challenge?.onWin(score, reset) }
    else {
      onMistake?.()
      challenge?.onFailure(score, { issue: { location: { zh: '巡防结束', en: 'End of patrol' }, gaps: [run.reason === 'tasks'
        ? { zh: `完成了 ${run.completedTasks} / ${config.requiredTasks} 份工单。`, en: `Completed ${run.completedTasks} of ${config.requiredTasks} contracts.` }
        : { zh: `机体在第 ${run.wave} 波失去耐久。`, en: `Hull integrity ran out on wave ${run.wave}.` }] } })
    }
    redraw()
  })
  useLayoutEffect(() => {
    scene.current?.draw(live.current)
    if (phase === 'setup') return
    const target = phase === 'playing' || phase === 'placing' ? field.current : panel.current
    target?.focus({ preventScroll: true })
    if (target && !hostRef.current?.hasAttribute('data-survival-fullscreen')) {
      const bounds = target.getBoundingClientRect()
      const onField = phase === 'playing' || phase === 'placing'
      const dockOutside = touchLayout && onField && (hostRef.current?.getBoundingClientRect().bottom ?? 0) > window.innerHeight
      if (bounds.top < 0 || bounds.top > window.innerHeight - 100 || dockOutside) {
        const top = onField ? hostRef.current : target
        top?.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    }
    if (phase === 'skills' || phase === 'shop' || phase === 'supplies') target?.scrollTo({ top: 0, behavior: 'instant' })
  }, [phase, hostRef, touchLayout])
  useEffect(() => {
    if (phase !== 'playing') return
    let frame: number
    let prior = performance.now()
    let pending = 0
    let lastSound = 0
    function pause() { if (currentPhase.current === 'playing') enter('paused') }
    function hide() { if (document.hidden) pause() }
    function advance(now: number) {
      if (currentPhase.current !== 'playing') return
      if (document.hidden || !field.current?.isConnected || now - prior > 2000) { pause(); return }
      pending += now - prior
      prior = now
      const run = live.current
      const oldTasks = run.completedTasks, oldPoints = run.upgradePoints, oldHealth = run.player.hp, oldKills = run.kills
      const oldCoins = run.coins, oldSupply = run.lastSupply
      const down = (code: string, arrow: string) => Number(keys.current.has(code) || keys.current.has(arrow))
      const input = stick.current ? { x: stick.current.dx, y: stick.current.dy } : {
        x: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), y: down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
      }
      let stepped = false
      while (pending >= SURVIVAL_STEP_MS) {
        pending -= SURVIVAL_STEP_MS
        stepSurvival(run, input)
        stepped = true
        if (run.status !== 'running' || run.completedTasks !== oldTasks) break
      }
      if (stepped) {
        if (run.upgradePoints > oldPoints) lastReward.current.levelAt = run.elapsed
        if (run.coins > oldCoins) {
          const reward = lastReward.current
          reward.coins = (run.elapsed - reward.coinsAt < .4 ? reward.coins : 0) + run.coins - oldCoins
          reward.coinsAt = run.elapsed
        }
        scene.current?.draw(run)
        if (run.status !== 'running') { finish(); return }
        if (run.completedTasks > oldTasks) {
          playGameSound('park')
          if (run.completedTasks < config.requiredTasks) { enter('contracts'); return }
        } else if (run.lastSupply !== oldSupply) playGameSound('pick')
        else if (run.upgradePoints > oldPoints) playGameSound('upgrade')
        else if (run.player.hp < oldHealth) playGameSound('hit')
        else if ((run.coins > oldCoins || run.kills > oldKills) && now - lastSound > 300) {
          playGameSound(run.coins > oldCoins ? 'pick' : 'pulse')
          lastSound = now
        }
        if (run.tick % 3 === 0 || run.completedTasks !== oldTasks || run.upgradePoints !== oldPoints || run.coins !== oldCoins || run.lastSupply !== oldSupply) refresh(n => n + 1)
      }
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    const release = (e: KeyboardEvent) => keys.current.delete(e.code)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [phase, config])

  const workText = (task: NonNullable<typeof state.task>) => {
    if (task.kind === 'repel') return t(`击退 ${task.goal} 台敌机`, `Repel ${task.goal} drones`)
    if (task.kind === 'salvage') return t(`回收 ${task.goal} 份零件`, `Collect ${task.goal} parts`)
    if (task.kind === 'intercept') return t(`击退 ${task.goal} 台重装机`, `Repel ${task.goal} heavy ${task.goal === 1 ? 'drone' : 'drones'}`)
    if (task.kind === 'hold') return t(`在信标范围内累计驻守 ${task.goal} 秒`, `Hold the beacon for ${task.goal} seconds in total`)
    return t(`抵达 ${task.goal} 个信标`, `Reach ${task.goal} ${task.goal === 1 ? 'beacon' : 'beacons'}`)
  }
  const rules = survivalDifficultyRules[state.difficulty]
  const choosing = phase === 'setup' || phase === 'contracts'
  const inLoadout = phase === 'skills' || phase === 'shop' || phase === 'supplies'
  useLayoutEffect(() => {
    // Spending the last point or coin can disable or remove the focused button. Keep Esc in the game.
    if (!inLoadout) return
    const focused = document.activeElement
    if (focused === document.body || (focused?.matches(':disabled') && panel.current?.contains(focused))) {
      panel.current?.focus({ preventScroll: true })
    }
  }, [inLoadout, state.coins, state.upgradePoints])
  const stock = Object.values(state.consumables).reduce((sum, n) => sum + n, 0)
  const fullField = (fullscreen || touchLayout) && (phase === 'playing' || phase === 'placing')
  const rest = phase === 'playing' && state.elapsed % 60 >= 52
  const sentinel = state.enemies.find(enemy => enemy.kind === 'sentinel')
  const screenLabel = fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏巡防', 'Fullscreen patrol')
  const placeButton = state.turretKits > 0 && phase !== 'setup' && !(phase === 'shop' && returnPhase.current === 'setup')
    && <button type="button" className="subtle-button survival-build" onClick={startPlacement}
      disabled={state.turrets.length >= SURVIVAL_TURRET_LIMIT}>{t('布置防御塔', 'Place turret')} ×{state.turretKits}</button>
  const loadoutActions = <div className="survival-loadout-actions">
    <button type="button" onClick={() => openLoadout('skills')} data-ready={state.upgradePoints > 0 || undefined}>
      <span>{t('技能', 'Skills')}</span><b>{state.upgradePoints}</b></button>
    <button type="button" onClick={() => openLoadout('supplies')} title={t('补给背包 (I)', 'Supply pack (I)')}>
      <span>{t('补给背包', 'Supply pack')}</span><b>{stock}</b></button>
    {placeButton}
  </div>
  const placementControls = <div className="survival-placement">
    <strong>{touchLayout ? t('轻点或拖动选择塔位', 'Tap or drag to aim your turret') : t('点地图布置防御塔', 'Click the field to place a turret')}</strong>
    <span>{t(`持续 ${SURVIVAL_TURRET_SECONDS} 秒 · 已部署 ${state.turrets.length}/${SURVIVAL_TURRET_LIMIT}`,
      `Lasts ${SURVIVAL_TURRET_SECONDS}s · ${state.turrets.length}/${SURVIVAL_TURRET_LIMIT} deployed`)}</span>
    <button type="button" className="subtle-button" onClick={() => enter(placementFrom.current)}>{t('取消布置', 'Cancel placement')}</button>
    <button type="button" className="survival-primary" onClick={() => placeTurret(selectedSite ?? state.player)}>
      {selectedSite ? t('确认布置', 'Confirm placement') : t('部署在脚下', 'Place at Sprout')}</button>
  </div>
  return <section ref={hostRef} className="survival-game" data-phase={phase} data-field-only={fullField || undefined}
    data-in-loadout={inLoadout || undefined} data-survival-fullscreen={fullscreen || undefined}
    data-testid="survival-game" aria-label={t('机潮生存', 'Survival Run')} tabIndex={-1} aria-modal={fullscreen || undefined}
    role={fullscreen ? 'dialog' : undefined}
    {...actionTap}
    onKeyDown={e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); toggleFullscreen(); return }
      if (phase === 'placing' && e.key === 'Escape') { e.preventDefault(); enter(placementFrom.current); return }
      if (e.code === 'KeyI' && !e.repeat && phase !== 'ended' && phase !== 'placing') {
        e.preventDefault()
        if (phase === 'supplies') enter(returnPhase.current)
        else openLoadout('supplies')
        return
      }
      if (e.code === 'KeyB' && !e.repeat && phase !== 'ended' && phase !== 'placing') {
        e.preventDefault()
        if (phase === 'shop') enter(returnPhase.current)
        else openLoadout('shop')
        return
      }
      if (inLoadout && e.key === 'Escape') { e.preventDefault(); enter(returnPhase.current); return }
      if (phase === 'paused' && e.code === 'KeyP' && !e.repeat) { e.preventDefault(); enter('playing'); return }
      if (phase !== 'playing') return
      if (movementKeys.has(e.code)) { e.preventDefault(); keys.current.add(e.code) }
      if ((!e.repeat && e.code === 'KeyP') || (e.key === 'Escape' && !fullscreen)) { e.preventDefault(); enter('paused') }
    }}>
    <header className="survival-toolbar">
      <div className="survival-clock"><small>{t('撤离倒计时', 'Extraction in')}</small><strong>{clockText(remaining)}</strong></div>
      <div className="survival-meters">
        <div><span>{t('机体耐久', 'Hull')}</span><b>{Math.ceil(state.player.hp)} / {state.player.maxHp}</b>
          <progress aria-label={t('机体耐久', 'Hull integrity')} value={state.player.hp} max={state.player.maxHp} /></div>
        <div><span>{t(`等级 ${state.level}`, `Lv. ${state.level}`)} · XP</span><b>{state.xp} / {state.xpGoal}</b>
          <progress aria-label={t('升级经验', 'Level XP')} value={state.xp} max={state.xpGoal} /></div>
      </div>
      <button type="button" className="survival-wallet" aria-label={t('装备商店', 'Armory')} aria-expanded={phase === 'shop'}
        title={t('装备商店 (B)', 'Armory (B)')} onClick={tapShop} disabled={phase === 'ended' || phase === 'placing'}
        data-locked={state.coinsLocked || undefined}><i className="survival-coin" aria-hidden="true" />
        <span>{t('装备商店', 'Armory')}</span><strong>{state.coins}</strong>
        {phase === 'playing' && state.elapsed - lastReward.current.coinsAt < .9 && <small aria-hidden="true">+{lastReward.current.coins}</small>}</button>
      <div className="survival-tools"><ChallengeSoundControl locale={locale} />
        <div className="survival-views" role="group" aria-label={t('地图视图', 'Map view')}>
          {(['2d', '3d'] as const).map(option => <button key={option} type="button" aria-pressed={view === option}
            onClick={() => changeView(option)}>{option.toUpperCase()}</button>)}</div>
        <button ref={toggleRef} type="button" className="subtle-button survival-screen-toggle" aria-pressed={fullscreen}
          onClick={toggleFullscreen} aria-label={screenLabel} title={screenLabel + ' (F)'}>
          <Icon name={fullscreen ? 'close' : 'fullscreen'} /><span>{fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏', 'Fullscreen')}</span></button></div>
    </header>
    {phase !== 'ended' && <SurvivalBuffStrip state={state} locale={locale} />}
    <div className="survival-layout">
      <div className="survival-field" ref={field} tabIndex={0} role="group" aria-label={t('巡防地图', 'Patrol map')}
        onPointerDown={startStick} onPointerMove={moveStick} onPointerUp={releaseStick} onPointerCancel={releaseStick} onLostPointerCapture={releaseStick}
        onBlur={clearInput}>
        <SurvivalScene ref={scene} config={config} locale={locale} view={view} onFallback={fallback} />
        {phase === 'placing' && <SurvivalPlacementSurface scene={scene} selected={selectedSite} onSelect={setSelectedSite} onDeploy={placeTurret} />}
        <span className="survival-wave">{t(`第 ${state.wave} 波`, `Wave ${state.wave}`)}{rest && ' · ' + t('增援间歇', 'Reinforcement lull')}
          {state.turrets.length > 0 && <small>{t(`防御塔 ×${state.turrets.length}`, `Turrets ×${state.turrets.length}`)}</small>}</span>
        {phase === 'playing' && <div className="survival-field-rewards" role="status">
          {state.elapsed - lastReward.current.levelAt < 2.2 && <span className="survival-level-up">
            {t(`升到 ${state.level} 级 · 获得技能点`, `Level ${state.level} · Skill point ready`)}</span>}
          {state.lastSupply && (state.tick - state.lastSupply.tick) * SURVIVAL_STEP_MS < 4200 &&
            <span className="survival-supply-receipt" data-quality={state.lastSupply.quality}>{supplyReceipt(state, locale)}</span>}
        </div>}
        {viewFailed && <span className="survival-view-notice" role="status">{t('3D 暂不可用，已切换到 2D。', '3D is unavailable. Switched to 2D.')}</span>}
        {sentinel && <div className="survival-boss"><strong>{t('超级哨兵', 'Super Sentinel')}</strong>
          <progress aria-label={t('超级哨兵耐久', 'Sentinel health')} value={sentinel.hp} max={sentinel.maxHp} /></div>}
        {phase === 'playing' && state.task && <span className="survival-field-order">
          {workText(state.task)} · {state.task.progress}/{state.task.goal}
          {fullField && <progress aria-label={t('工单进度', 'Contract progress')} value={state.task.progress} max={state.task.goal} />}</span>}
        {phase === 'playing' && <span className="survival-stick-home" aria-hidden="true"><b>{t('移动', 'Move')}</b></span>}
        <span ref={marker} className="survival-stick" hidden aria-hidden="true"><i /></span>
      </div>
      <aside className="survival-console" ref={panel} tabIndex={-1} hidden={fullField}>
        {choosing && <>
          <h2>{phase === 'setup' ? t('出勤设置', 'Patrol setup') : t('领取下一份工单', 'Choose the next contract')}</h2>
          {phase === 'setup' && <>
            <DifficultyChoice label={t('关卡难度', 'Patrol difficulty')} locale={locale} value={state.difficulty} onSelect={chooseLevel} />
            <p className="survival-rule">{t(`首批 ${rules.pack} 台 · 基础攻击 ${rules.attack} · 额外装甲 ${rules.armor}`,
              `${rules.pack} initial drones · base attack ${rules.attack} · bonus armor ${rules.armor}`)}</p>
          </>}
          <DifficultyChoice label={t('工单难度', 'Contract difficulty')} locale={locale} value={taskRank} onSelect={setTaskRank} />
          {offer && <div className="survival-order"><small>{t('工单', 'Contract')} {String(state.completedTasks + 1).padStart(2, '0')}</small>
            <strong>{workText(offer)}</strong><span>{t('完成奖励', 'Reward')} +{offer.reward} XP</span></div>}
          <button className="survival-primary" onClick={accept}>{phase === 'setup' ? t('接单出发', 'Accept and deploy') : t('接受工单', 'Accept contract')} <Icon name="next" /></button>
          {phase === 'setup' && <p className="survival-rule">{t(`守住 ${config.durationSeconds / 60} 分钟，完成至少 ${config.requiredTasks} 份工单后撤离。`,
            `Survive ${config.durationSeconds / 60} minutes and finish at least ${config.requiredTasks} contracts to extract.`)}</p>}
          {phase === 'setup' && !!config.batteries?.length && <p className="survival-rule survival-artillery-brief">{t(
            '此处有全图射程的固定炮台。小地图上的红色炮台是它的位置，离开橙红色瞄准圈可以避开炮击。',
            'Fixed artillery can target the entire map. A red turret marks its position on the minimap. Step out of the orange-red target circle to dodge.')}</p>}
          {phase === 'contracts' && state.completedTasks >= config.requiredTasks && <button className="subtle-button" onClick={() => enter('playing')}>{t('暂不接单', 'Return to patrol')}</button>}
        </>}
        {phase === 'playing' && <>
          <h2>{t('巡防工单', 'Patrol contract')}</h2>
          {state.task ? <div className="survival-order"><small>{difficulties[state.task.difficulty][locale]} · {t('执行中', 'Active')}</small>
            <strong>{workText(state.task)}</strong><progress aria-label={t('工单进度', 'Contract progress')} value={state.task.progress} max={state.task.goal} />
            <span>{state.task.progress} / {state.task.goal}</span></div> : <>
            <p role="status" className="survival-rule">{t('已达到撤离所需的工单数。继续生存，或再接一单。', 'Contract quota met. Stay alive or take another contract.')}</p>
            <button className="survival-primary" onClick={() => enter('contracts')}>{t('再接一单', 'New contract')}</button></>}
          <button className="subtle-button" onClick={() => enter('paused')}>{t('暂停巡防', 'Pause patrol')}</button>
        </>}
        {inLoadout && <SurvivalLoadout mode={phase} state={state} locale={locale} onShopTap={tapShop}
          onChange={() => {
            // Consuming the last charge removes its button. Keep keyboard shortcuts inside the pack.
            if (phase === 'supplies') panel.current?.focus({ preventScroll: true })
            playGameSound(phase === 'supplies' ? 'activate' : 'upgrade')
            redraw()
          }} onClose={() => enter(returnPhase.current)} />}
        {phase === 'shop' && placeButton}
        {phase === 'placing' && !fullField && placementControls}
        {phase === 'paused' && <><h2>{t('巡防已暂停', 'Patrol paused')}</h2>
          <button className="survival-primary" onClick={() => enter('playing')}>{t('继续巡防', 'Resume patrol')} <Icon name="next" /></button></>}
        {!inLoadout && phase !== 'ended' && phase !== 'placing' && !fullField && loadoutActions}
        {phase === 'ended' && <><h2 role="status">{state.status === 'won' ? t('撤离成功', 'Extraction complete') : t('巡防失败', 'Patrol failed')}</h2>
          <p className="survival-rule">{state.status === 'won' ? t('芽芽和补给已返回维修站。', 'Sprout and the supplies made it home.') : state.reason === 'tasks'
            ? t('撤离时间已到，工单数量不足。', 'Extraction time expired before the contract quota was met.')
            : t('机体耐久耗尽。边移动边射击，收集零件改装机体。', 'Hull integrity depleted. Keep moving and collect parts to upgrade.')}</p>
          {fullscreen && state.status === 'won' && destination && <VictoryAction fullscreen destination={destination} />}
          <button className="survival-primary" onClick={reset}>{t('重新部署', 'Deploy again')}</button></>}
        {phase !== 'setup' && !inLoadout && <dl className="survival-stats"><div><dt>{t('完成工单', 'Contracts')}</dt><dd>{state.completedTasks} / {config.requiredTasks}</dd></div>
          <div><dt>{t('击退敌机', 'Repelled')}</dt><dd>{state.kills}</dd></div><div><dt>{t('关卡难度', 'Patrol difficulty')}</dt><dd>{difficulties[state.difficulty][locale]}</dd></div>
          {(state.eliteKills > 0 || phase === 'ended') && <div><dt>{t('击退超级哨兵', 'Sentinels repelled')}</dt><dd>{state.eliteKills}</dd></div>}</dl>}
      </aside>
    </div>
    {fullField && phase === 'placing' ? placementControls : fullField ? <div className="survival-field-actions">
      {loadoutActions}{!state.task && <button className="subtle-button" onClick={() => enter('contracts')}>{t('再接一单', 'New contract')}</button>}
      <button className="subtle-button" onClick={() => enter('paused')}>{t('暂停巡防', 'Pause patrol')}</button></div>
      : touchLayout ? phase === 'setup' && <p className="survival-controls">{t('在地图上按住并拖动即可移动，松手停下。靠近掉落物即可拾取。', 'Hold and drag on the field to move. Release to stop. Walk near drops to collect them.')}</p>
        : <p className="survival-controls">{t('WASD / 方向键或拖动地图移动。B 商店，I 背包，P 暂停，F 全屏。', 'Use WASD, arrows or drag to move. B armory, I supply pack, P pause, F fullscreen.')}</p>}
  </section>
}
