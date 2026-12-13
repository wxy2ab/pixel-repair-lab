import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MiniGameLevel } from '../../shared/miniGameLevel'
import type { Locale } from '../../shared/types'
import { gameSoundEnabled, subscribeChallengeSound } from '../challengeSound'
import { Icon } from '../icons'
import { LandscapeToggle, useMiniGameView } from './LandscapeToggle'
import type { OpenGame } from './openGameShelf'
import './open-game-player.css'

type GamePhase = 'loading' | 'ready' | 'playing' | 'upgrade' | 'paused' | 'won' | 'lost'
type Action = 'start' | 'pause' | 'resume' | 'restart'
interface GameControls extends Record<Action, () => void> {
  phase(): GamePhase
  recordValue(): number
  cancelAction?(): boolean
  setMuted?(value: boolean): void
  setLocale(locale: Locale): void
}
type GameWindow = Window & { stationGame?: GameControls }

const metrics = {
  cinderwatch: ['最高剩余生命值', 'Most health remaining', 'health'],
  'lantern-hop': ['最远距离', 'Longest run', 'm'],
  'starlight-bastion': ['最高得分', 'High score', 'points'],
  'castle-crush': ['最少投石', 'Fewest shots', 'shots'],
  'merge-bakery': ['最快达标', 'Fastest service', 's'],
  'rooftop-roast': ['最快送达', 'Fastest delivery', 's'],
  'slime-swell': ['最大体积', 'Largest volume', 'volume'],
  'sort-stack': ['最少步数', 'Fewest moves', 'moves'],
  'tilt-temple': ['最快通关', 'Fastest escape', 's'],
} as const
function readBest(key: string) {
  try {
    const value = Number(localStorage.getItem(key))
    if (Number.isFinite(value) && value > 0) return value
  } catch { /* Local records are optional. */ }
}

export default function OpenGamePlayer({ game, locale, stage, nextHref, onComplete }: {
  game: OpenGame; locale: Locale; stage?: MiniGameLevel; nextHref?: string; onComplete?: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const { hostRef, toggleRef, fullscreen, toggleFullscreen, landscape, setLandscape } = useMiniGameView()
  const [phase, setPhase] = useState<GamePhase>('loading')
  const cinderwatch = game.id === 'cinderwatch'
  const endlessWatch = cinderwatch && !stage
  const [zhMetric, enMetric, unit] = endlessWatch ? ['最高波数', 'Highest wave', 'waves'] as const : metrics[game.id]
  const recordKey = 'pixel-repair-lab:mini-best:' + (stage?.id ?? game.id + ':free')
  const [best, setBest] = useState(() => readBest(recordKey))
  const [result, setResult] = useState<{ value: number; better: boolean }>()
  const previous = useRef<GamePhase>('loading')
  const [failed, setFailed] = useState(false)
  // Keep the iframe URL stable so changing language preserves a running game.
  const [frameLocale] = useState(locale)
  const base = import.meta.env.BASE_URL + 'minigames/' + (cinderwatch ? '' : 'opengame/') + game.id + '/'
  const scenario = stage ? '&level=' + stage.scenario + (stage.seed ? '&seed=' + stage.seed : '') : ''
  const [reload, setReload] = useState(0)
  const sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled)
  const zh = locale === 'zh'
  const controls = () => (frame.current?.contentWindow as GameWindow | null)?.stationGame
  const refresh = useCallback(() => {
    const api = controls()
    if (!api) return
    const next = api.phase()
    if (previous.current === next) return
    previous.current = next
    setPhase(next)
    if (next === 'won') onComplete?.()
    if (next === 'won' || ((game.id === 'lantern-hop' || endlessWatch) && next === 'lost')) {
      const value = api.recordValue()
      if (!Number.isFinite(value) || value <= 0) return
      const old = readBest(recordKey) ?? best
      const lower = unit === 's' || unit === 'moves' || unit === 'shots'
      const better = old === undefined || (lower ? value < old : value > old)
      setResult({ value, better })
      setBest(better ? value : old)
      if (better) {
        try { localStorage.setItem(recordKey, String(value)) } catch { /* Keep the in-memory best. */ }
      }
    } else setResult(undefined)
  }, [onComplete, game.id, endlessWatch, unit, recordKey, best])
  useLayoutEffect(() => {
    const element = frame.current
    element?.addEventListener('station-game-phase', refresh)
    return () => element?.removeEventListener('station-game-phase', refresh)
  }, [refresh, reload])
  useLayoutEffect(() => {
    // The 3D canvas captures touch drags. Bring its controls into reach without a swipe over the map.
    if (cinderwatch && matchMedia('(orientation: portrait) and (max-width: 820px)').matches) {
      toggleRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [cinderwatch, toggleRef, locale])
  useEffect(() => { controls()?.setMuted?.(!sound) }, [sound])
  useEffect(() => { controls()?.setLocale(locale) }, [locale])
  useEffect(() => {
    const content = frame.current?.contentWindow
    if (!fullscreen || !content) return
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.fullscreenElement) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (controls()?.cancelAction?.()) return
      toggleFullscreen()
    }
    content.addEventListener('keydown', exitOnEscape, true)
    return () => content.removeEventListener('keydown', exitOnEscape, true)
  }, [fullscreen, toggleFullscreen])
  function loaded() {
    const api = controls()
    setFailed(!api)
    if (!api) return
    api.setMuted?.(!gameSoundEnabled())
    if (frameLocale !== locale) api.setLocale(locale)
    refresh()
  }
  function act(action: Action) {
    const api = controls()
    if (!api) return
    api[action]()
    if (action !== 'pause') frame.current?.contentWindow?.focus()
    refresh()
  }
  const playing = phase === 'playing' || phase === 'upgrade'
  const format = (value: number) => {
    const amount = unit === 's' ? value.toFixed(1) : value.toLocaleString(zh ? 'zh-CN' : 'en-US')
    return amount + (unit === 's' ? zh ? ' 秒' : ' s' : unit === 'm' ? zh ? ' 米' : ' m' : '')
  }
  function toggleView() {
    toggleFullscreen()
    if (!fullscreen && playing) frame.current?.contentWindow?.focus()
  }
  const action = phase === 'ready' ? 'start' : phase === 'paused' ? 'resume' : playing ? 'pause' : 'restart'
  const actionLabel = { start: zh ? '开始游戏' : 'Start game', pause: zh ? '暂停' : 'Pause',
    resume: zh ? '继续游戏' : 'Resume game', restart: zh ? '再来一局' : 'Play again' }[action]
  return <section ref={hostRef} tabIndex={-1} className="open-game-player" data-layout={game.layout}
    data-game={game.id} data-phase={phase} data-fullscreen={fullscreen || undefined} data-landscape={landscape || undefined}>
    {cinderwatch && !fullscreen && <p className="open-game-goal">
      <strong>{stage ? stage.title[locale] : zh ? '无尽模式' : 'Endless mode'}</strong>{' '}
      {stage ? game.rule[zh ? 0 : 1] : zh ? '守护烽火，挑战更高波数。' : 'Keep the beacon burning for as many waves as you can.'}
    </p>}
    <div className="mini-view-stage">
      <div className="open-game-screen">
        <iframe ref={frame} key={reload} tabIndex={0} title={game[locale]} onLoad={loaded}
          src={base + 'index.html?lang=' + frameLocale + scenario} />
      </div>
      <div className="open-game-panel">
        <div className="open-game-actions">
          {phase === 'won' && stage && (fullscreen || nextHref) && <a className="mini-stage-step" href={nextHref ?? '#minigames'}>
            {nextHref ? (zh ? '下一关' : 'Next level') : (zh ? '返回小游戏' : 'All mini games')}<Icon name="next" /></a>}
          {failed ? <button className="primary-button" onClick={() => { setFailed(false); setPhase('loading'); setReload(n => n + 1) }}>{zh ? '重新加载' : 'Reload game'}</button>
            : <button className="primary-button" data-game-action={action} disabled={phase === 'loading'} onClick={() => act(action)}>
              {phase === 'loading' ? (zh ? '加载中…' : 'Loading…') : actionLabel}</button>}
          {(playing || phase === 'paused') && <button className="subtle-button" data-game-action="restart" onClick={() => act('restart')}>
            <Icon name="refresh" />{zh ? '重开' : 'Restart'}</button>}
          {fullscreen && game.layout === 'wide' && <LandscapeToggle locale={locale} landscape={landscape} setLandscape={setLandscape} />}
          <button className="subtle-button" ref={toggleRef} aria-pressed={fullscreen} onClick={toggleView}>
            <Icon name="fullscreen" />{fullscreen ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen')}</button>
        </div>
        {!failed && best !== undefined && (!fullscreen || result) &&
          <div className="open-game-best" role="status" data-new={result?.better || undefined}>
            <Icon name="challenge" />
            {result && (result.better ? <strong>{zh ? '新纪录！' : 'New best!'}</strong> :
              <span>{zh ? '本局 ' : 'This run '}{format(result.value)}</span>)}
            <span>{zh ? zhMetric : enMetric} <b>{format(best)}</b></span>
          </div>}
        {failed ? <p role="alert">{zh ? '游戏未能载入。' : 'The game could not load.'}</p> : <>
          {!cinderwatch && <p className="open-game-goal">{game.rule[zh ? 0 : 1]}</p>}
          <p>{game.controls[zh ? 0 : 1]}</p>
          {cinderwatch && <p>Cinderwatch · kevintngo · <a href={base + 'LICENSE.txt'} target="_blank" rel="noopener noreferrer">
            {zh ? '查看 MIT 许可' : 'MIT license'}</a></p>}
        </>}
      </div>
    </div>
  </section>
}
