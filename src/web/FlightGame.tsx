import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  createFlightState, stepFlight, getFlightProgress, isFlightBoss, FLIGHT_HEIGHT, FLIGHT_WIDTH, FLIGHT_STEP_MS,
  type FlightLevel,
} from '../shared/flight'
import type { Locale, Position } from '../shared/types'
import { buyFlightItem, flightMoveSpeed, lockFlightCoins, type FlightShopItemId } from '../shared/flightShop'
import { FlightScene, type FlightSceneHandle } from './FlightScene'
import { FlightShopPanel } from './FlightShopPanel'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { playGameSound } from './challengeSound'
import { challengeTypeLabels, flightBossName, flightClock, flightObjective } from './challengeModel'
import type { ChallengeRunHandlers, ChallengeScore } from './challengeScore'
import { readBoardView, rememberBoardView, type BoardView } from './boardViewPreference'
import { useGameActionTap } from './useGameActionTap'
import { useGameFullscreen } from './useGameFullscreen'
import { MapVictoryContext, VictoryAction } from './VictoryAction'
import { Icon } from './icons'
import { tr } from './text'
import './flight-game.css'

type Phase = 'ready' | 'playing' | 'paused' | 'shop' | 'ended'
type Drag = { id: number; clientX: number; clientY: number; target: Position }
const movementKeys = new Set(['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'])

export default function FlightGame({ level, locale, challenge, onComplete, onMistake }: {
  level: FlightLevel; locale: Locale; challenge?: ChallengeRunHandlers; onComplete: () => void; onMistake?: () => void
}) {
  const config = level.flight
  const category = config.variant ?? 'flight'
  const arcade = category === 'plane-fight-arcade'
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [initial] = useState(() => createFlightState(config))
  const live = useRef(initial)
  const shopTaps = useRef(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const currentPhase = useRef<Phase>('ready')
  const returnPhase = useRef<'ready' | 'playing' | 'paused'>('ready')
  const [, refresh] = useState(0)
  const [view, setView] = useState(readBoardView)
  const [viewFailed, setViewFailed] = useState(false)
  const fallback = useCallback(() => { setView('2d'); setViewFailed(true) }, [])
  const scene = useRef<FlightSceneHandle>(null)
  const field = useRef<HTMLDivElement>(null)
  const primaryAction = useRef<HTMLButtonElement>(null)
  const keys = useRef(new Set<string>())
  const drag = useRef<Drag | undefined>(undefined)
  const pulse = useRef(false)
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const destination = useContext(MapVictoryContext).fullscreen
  const taps = useGameActionTap(phase === 'playing' ? 'playing' : null, () => Boolean(drag.current), '.flight-controls, .flight-tools')
  const state = live.current
  const legs = useMemo(() => config.waves.flatMap(wave => wave.phase ? [{ at: wave.at, name: wave.phase }] : []), [config.waves])
  const legIndex = legs.findLastIndex(leg => leg.at <= state.elapsed)
  const extractionIn = Math.max(0, Math.ceil((config.goal.holdUntil ?? 0) - state.elapsed))
  const objective = flightObjective(config, locale)
  const progress = Math.min(config.goal.count, getFlightProgress(state))
  const cooldown = Math.max(0, Math.ceil((state.pulseReadyAt - state.tick) * FLIGHT_STEP_MS / 1000))
  const bosses = state.enemies.filter(enemy => isFlightBoss(enemy.kind))
  const kit = state.loadout

  function release() {
    const active = drag.current
    drag.current = undefined
    if (active && field.current?.hasPointerCapture(active.id)) field.current.releasePointerCapture(active.id)
  }
  function enter(next: Phase) {
    release()
    keys.current.clear()
    pulse.current = false
    currentPhase.current = next
    setPhase(next)
  }
  function start() {
    if (currentPhase.current !== 'ready') {
      live.current = createFlightState(config)
      shopTaps.current = 0
    }
    challenge?.onStart()
    enter('playing')
    playGameSound('activate')
  }
  function openShop() {
    const from = currentPhase.current
    if (from === 'ended' || from === 'shop') return
    returnPhase.current = from
    enter('shop')
  }
  function tapShop() {
    const run = live.current
    if (!run.loadout.coinsLocked && ++shopTaps.current === 11) {
      lockFlightCoins(run)
      playGameSound('upgrade')
      refresh(n => n + 1)
    }
  }
  function buy(item: FlightShopItemId) {
    if (currentPhase.current !== 'shop' || !buyFlightItem(live.current, item)) return false
    playGameSound('upgrade')
    refresh(n => n + 1)
    scene.current?.draw(live.current)
    return true
  }
  function selectView(next: BoardView) {
    release()
    setView(next)
    setViewFailed(false)
    rememberBoardView(next)
    if (currentPhase.current === 'playing') field.current?.focus({ preventScroll: true })
  }
  function queuePulse() {
    const run = live.current
    if (currentPhase.current !== 'playing') return
    if (arcade ? run.bombs > 0 : run.tick >= run.pulseReadyAt) pulse.current = true
  }
  const finish = useEffectEvent(() => {
    const run = live.current
    const won = run.status === 'won'
    enter('ended')
    playGameSound(won ? 'win' : 'lose')
    const score: ChallengeScore = { kind: category, score: run.score, seconds: Math.ceil(run.elapsed), passed: Number(won), total: 1 }
    if (won) { onComplete(); challenge?.onWin(score, start) }
    else {
      onMistake?.()
      challenge?.onFailure(score, { issue: { location: { zh: `第 ${run.wave} 波`, en: `Wave ${run.wave}` },
        gaps: [run.reason === 'hull' ? { zh: '机体耐久耗尽。', en: 'Hull integrity ran out.' }
          : { zh: `航线关闭时目标进度为 ${getFlightProgress(run)}/${config.goal.count}。`,
            en: `Mission progress was ${getFlightProgress(run)}/${config.goal.count} when the sector closed.` }] } })
    }
  })
  useLayoutEffect(() => {
    scene.current?.draw(live.current)
    if (phase === 'playing') field.current?.focus({ preventScroll: true })
    if (phase === 'paused') primaryAction.current?.focus({ preventScroll: true })
  }, [phase])
  useEffect(() => {
    if (phase !== 'playing') return
    let frame: number, prior = performance.now(), pending = 0
    function pause() { if (currentPhase.current === 'playing') enter('paused') }
    function hide() { if (document.hidden) pause() }
    function keyUp(event: KeyboardEvent) { keys.current.delete(event.code) }
    function advance(now: number) {
      if (currentPhase.current !== 'playing') return
      if (document.hidden || !field.current?.isConnected || now - prior > 2000) { pause(); return }
      pending += now - prior
      prior = now
      const run = live.current
      const before = run.tick, hp = run.player.hp, points = run.score, cores = run.cores, lastPulse = run.pulseReadyAt
      const bombs = run.bombs
      const stepDistance = flightMoveSpeed(run) * FLIGHT_STEP_MS / 1000
      const down = (arrow: string, key: string) => Number(keys.current.has(arrow) || keys.current.has(key))
      while (pending >= FLIGHT_STEP_MS && run.status === 'running') {
        pending -= FLIGHT_STEP_MS
        const target = drag.current?.target
        const x = target ? (target.x - run.player.x) / stepDistance : down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA')
        const y = target ? (target.y - run.player.y) / stepDistance : down('ArrowDown', 'KeyS') - down('ArrowUp', 'KeyW')
        stepFlight(run, { x, y, pulse: pulse.current })
        pulse.current = false
      }
      if (run.tick !== before) {
        scene.current?.draw(run)
        if (run.status !== 'running') { finish(); return }
        if (run.player.hp < hp) playGameSound('hit')
        else if (run.pulseReadyAt !== lastPulse || run.bombs < bombs) playGameSound('pulse')
        else if (run.bombs > bombs) playGameSound('pick')
        else if (run.cores > cores) playGameSound('pick')
        else if (run.score > points) playGameSound('intercept')
        if (Math.floor(before / 3) !== Math.floor(run.tick / 3) || run.player.hp !== hp || run.pulseReadyAt !== lastPulse || bombs !== run.bombs) refresh(n => n + 1)
      }
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', pause)
    window.addEventListener('resize', release)
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', pause)
      window.removeEventListener('resize', release)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [phase])
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (currentPhase.current !== 'playing' || !e.isPrimary || e.button !== 0 || drag.current) return
    e.preventDefault()
    field.current?.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = live.current.player
    drag.current = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: { x, y } }
  }
  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const active = drag.current, scale = scene.current?.worldScale()
    if (active?.id !== e.pointerId || !scale) return
    active.target.x = Math.max(0, Math.min(FLIGHT_WIDTH, active.target.x + (e.clientX - active.clientX) / scale))
    active.target.y = Math.max(0, Math.min(FLIGHT_HEIGHT, active.target.y + (e.clientY - active.clientY) / scale))
    active.clientX = e.clientX
    active.clientY = e.clientY
  }
  const won = state.status === 'won'
  const overdriveSeconds = Math.ceil((kit.overdriveUntil - state.tick) * FLIGHT_STEP_MS / 1000)
  const timeLeft = Math.max(0, Math.ceil(config.durationSeconds - state.elapsed))
  const screenLabel = fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏飞行', 'Fullscreen flight')
  return <section className="flight-game" ref={hostRef} tabIndex={-1} data-testid="flight-game" data-phase={phase}
    data-flight-fullscreen={fullscreen || undefined} data-flight-variant={config.variant} aria-label={challengeTypeLabels[category][locale]} {...taps}
    role={fullscreen ? 'dialog' : 'region'} aria-modal={fullscreen || undefined}
    onKeyDown={e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'KeyB' && phase !== 'ended') {
        e.preventDefault()
        if (!e.repeat) {
          if (phase === 'shop') enter(returnPhase.current)
          else openShop()
        }
        return
      }
      if (phase === 'shop') return
      if (phase === 'playing' && movementKeys.has(e.code)) { e.preventDefault(); keys.current.add(e.code); return }
      if (e.repeat) return
      if (e.code === 'KeyF') { e.preventDefault(); toggleFullscreen() }
      if (e.code === 'KeyP' && (phase === 'playing' || phase === 'paused')) { e.preventDefault(); enter(phase === 'playing' ? 'paused' : 'playing') }
      if (e.code === 'Space' && phase === 'playing' && !(e.target as Element).closest('button')) { e.preventDefault(); queuePulse() }
    }}>
    <header className="flight-tools">
      <strong>{level.title[locale]}</strong>
      <div className="flight-views" role="group" aria-label={t('战场视图', 'Field view')}>
        {(['2d', '3d'] as const).map(option => <button type="button" key={option} aria-pressed={view === option}
          onClick={() => selectView(option)}>{option.toUpperCase()}</button>)}</div>
      <ChallengeSoundControl locale={locale} />
      <button ref={toggleRef} type="button" aria-pressed={fullscreen} aria-label={screenLabel} title={screenLabel}
        onClick={toggleFullscreen}><Icon name={fullscreen ? 'close' : 'fullscreen'} /></button>
    </header>
    <div className="flight-layout">
      <div className="flight-field" ref={field} tabIndex={0} role="group" aria-label={t('飞行战场', 'Flight field')}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={e => { if (drag.current?.id === e.pointerId) release() }}
        onPointerCancel={e => { if (drag.current?.id === e.pointerId) release() }}
        onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) release() }}
        onBlur={() => keys.current.clear()} onContextMenu={e => { if (phase === 'playing') e.preventDefault() }}>
        <FlightScene ref={scene} config={config} locale={locale} view={view} onFallback={fallback} />
        {bosses.length > 0 && phase === 'playing' && <div className="flight-boss">{bosses.map(boss => {
          const name = flightBossName(boss.kind, config, locale)
          return <div key={boss.id}><strong>{name}</strong><progress aria-label={t(name + '耐久', name + ' hull')} value={boss.hp} max={boss.maxHp} /></div>
        })}</div>}
        {phase !== 'playing' && phase !== 'shop' && <div className="flight-overlay"><div className="flight-message">
          <h2 aria-live="polite">{phase === 'ready' ? t('准备起飞', 'Ready for takeoff') : phase === 'paused' ? t('飞行已暂停', 'Flight paused')
            : won ? t('任务完成', 'Mission complete') : state.reason === 'time' ? t('航线已关闭', 'Sector closed') : t('机体耐久耗尽', 'Hull depleted')}</h2>
          <p>{phase === 'ended' ? `${objective} · ${progress}/${config.goal.count}`
            : phase === 'ready' ? objective : t('航线计时已暂停。', 'The mission clock is paused.')}</p>
          {phase === 'ready' && <p className="flight-guide">{t('拖动、方向键或 WASD 驾驶，航炮自动射击。击落敌机赚金币，点商店或按 B 可暂停改装。', 'Drag or use arrows or WASD to steer. Cannons fire automatically. Earn coins from kills, then tap the shop or press B to pause and refit.')}</p>}
          {phase === 'ended' && won && fullscreen && destination && <VictoryAction fullscreen destination={destination} />}
          <button type="button" ref={primaryAction} className="flight-primary" onClick={phase === 'paused' ? () => enter('playing') : start}>
            {phase === 'paused' ? t('继续飞行', 'Resume flight') : phase === 'ready' ? t('起飞', 'Take off') : t('再次起飞', 'Fly again')} <Icon name="next" /></button>
        </div></div>}
      </div>
      <aside className="flight-instruments" aria-label={t('飞行仪表', 'Flight instruments')}>
        {legIndex >= 0 && <div className="flight-leg" aria-live="polite"><span>{t('航段', 'Sector')} {legIndex + 1}/{legs.length}</span>
          <strong>{legs[legIndex].name[locale]}</strong></div>}
        <div className="flight-objective"><strong>{objective}</strong><b>{progress}/{config.goal.count}</b>
          <progress aria-label={t('航线目标', 'Mission progress')} value={progress} max={config.goal.count} />
          {progress === config.goal.count && extractionIn > 0 && state.status === 'running' &&
            <span className="flight-extraction">{t(`守住航线，${flightClock(extractionIn)} 后撤离`, `Hold the sector. Extraction in ${flightClock(extractionIn)}`)}</span>}</div>
        <dl className="flight-stats">
          <div className="flight-hull"><dt>{t('耐久', 'Hull')}</dt><dd>{state.player.hp}/{state.player.maxHp}</dd></div>
          <div><dt>{t('剩余时间', 'Time left')}</dt><dd>{flightClock(timeLeft)}</dd></div>
          <div><dt>{t('得分', 'Score')}</dt><dd>{state.score}</dd></div>
          <div><dt>{t('波次', 'Wave')}</dt><dd>{state.wave}/{config.waves.length}</dd></div>
          <div><dt>{arcade ? t('齐射', 'Volley') : t('火力', 'Cannons')}</dt><dd>×{arcade ? state.player.weapon * 2 : state.player.weapon}</dd></div>
        </dl>
        {(kit.wingmen > 0 || kit.missiles > 0 || kit.shield > 0 || kit.shieldCapacity > 1 || overdriveSeconds > 0) &&
          <ul className="flight-equipped" aria-label={t('机载装备', 'Onboard equipment')}>
            {kit.wingmen > 0 && <li>{t('僚机', 'Wingmen')} ×{kit.wingmen}</li>}
            {kit.missiles > 0 && <li>{t('导弹齐射', 'Missile salvo')} ×{kit.missiles}</li>}
            {(kit.shield > 0 || kit.shieldCapacity > 1) && <li>{t('护盾', 'Shield')} {kit.shield}/{kit.shieldCapacity}</li>}
            {overdriveSeconds > 0 && <li>{t('过载', 'Overdrive')} {overdriveSeconds}s</li>}
          </ul>}
        <div className="flight-controls">
          <button type="button" className="flight-market-button" disabled={phase === 'ended'} aria-haspopup="dialog" onClick={() => { tapShop(); openShop() }}
            title={t('金币商店（B）', 'Coin shop (B)')}><span>{t('金币商店', 'Coin shop')}</span>
            <strong className="flight-wallet"><i aria-hidden="true" />{kit.coins}</strong></button>
          <button type="button" className="flight-pulse" disabled={phase !== 'playing' || (arcade ? state.bombs === 0 : cooldown > 0)} onClick={queuePulse}
            title={arcade ? t('消耗一枚炸弹清除全屏敌弹，打击屏内敌机（空格）', 'Spend a bomb to clear enemy fire and hit all enemies on screen (Space)')
              : t('清除附近敌弹，同时打击敌机（空格）', 'Clear nearby hostile fire and hit drones (Space)')}>
            {arcade ? <>{t('全屏炸弹', 'Bomb')} <b>×{state.bombs}</b></> : <>{t('清弹脉冲', 'Pulse')} {cooldown > 0 && <b>{cooldown}s</b>}</>}</button>
          <button type="button" disabled={phase !== 'playing'} onClick={() => enter('paused')}>{t('暂停', 'Pause')}</button>
        </div>
        <p className="flight-note">{arcade
          ? t('按空格或点炸弹清屏。拾取 B 补给箱补充炸弹，蓝色箭头强化双翼散射。', 'Press Space or tap Bomb to clear the screen. B crates restock bombs. Blue chevrons widen your twin-wing volleys.')
          : t('按空格或点脉冲清除附近敌弹。金色菱形是芯片，绿色十字修复机体，蓝色箭头增强火力。', 'Press Space or tap Pulse to clear nearby shots. Gold diamonds are cores, green crosses repair hull, and blue chevrons upgrade cannons.')}</p>
        {viewFailed && <p className="flight-note" role="status">{t('当前设备已切换到 2D 视图。', 'Switched to 2D on this device.')}</p>}
      </aside>
    </div>
    {phase === 'shop' && <FlightShopPanel state={state} locale={locale} onShopTap={tapShop} onBuy={buy} onReturn={() => enter(returnPhase.current)} />}
  </section>
}
