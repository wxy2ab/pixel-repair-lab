import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Locale } from '../../shared/types'
import { gameSoundEnabled, subscribeChallengeSound } from '../challengeSound'
import { Icon } from '../icons'
import { useGameFullscreen } from '../useGameFullscreen'
import type { OpenGame } from './openGameShelf'
import './open-game-player.css'

type GamePhase = 'loading' | 'ready' | 'playing' | 'upgrade' | 'paused' | 'won' | 'lost'
type Action = 'start' | 'pause' | 'resume' | 'restart'
interface GameControls extends Record<Action, () => void> {
  phase(): GamePhase
  setMuted?(value: boolean): void
  setLocale(locale: Locale): void
}
type GameWindow = Window & { stationGame?: GameControls }

export default function OpenGamePlayer({ game, locale, level, nextHref, onComplete }: {
  game: OpenGame; locale: Locale; level?: number; nextHref?: string; onComplete?: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const [phase, setPhase] = useState<GamePhase>('loading')
  const [failed, setFailed] = useState(false)
  // Keep the iframe URL stable so changing language preserves a running game.
  const [frameLocale] = useState(locale)
  const [reload, setReload] = useState(0)
  const sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled)
  const zh = locale === 'zh'
  const controls = () => (frame.current?.contentWindow as GameWindow | null)?.stationGame
  const refresh = useCallback(() => {
    const api = controls()
    if (!api) return
    const next = api.phase()
    setPhase(next)
    if (next === 'won') onComplete?.()
  }, [onComplete])
  useLayoutEffect(() => {
    const changed = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.origin === location.origin && event.data?.type === 'station-game-phase') refresh()
    }
    window.addEventListener('message', changed)
    return () => window.removeEventListener('message', changed)
  }, [refresh])
  useEffect(() => { controls()?.setMuted?.(!sound) }, [sound])
  useEffect(() => { controls()?.setLocale(locale) }, [locale])
  useEffect(() => {
    const content = frame.current?.contentWindow
    if (!fullscreen || !content) return
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.fullscreenElement) return
      event.preventDefault()
      event.stopImmediatePropagation()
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
  function toggleView() {
    toggleFullscreen()
    if (!fullscreen && playing) frame.current?.contentWindow?.focus()
  }
  const action = phase === 'ready' ? 'start' : phase === 'paused' ? 'resume' : playing ? 'pause' : 'restart'
  const actionLabel = { start: zh ? '开始游戏' : 'Start game', pause: zh ? '暂停' : 'Pause',
    resume: zh ? '继续游戏' : 'Resume game', restart: zh ? '再来一局' : 'Play again' }[action]
  return <section ref={hostRef} tabIndex={-1} className="open-game-player" data-layout={game.layout}
    data-game={game.id} data-phase={phase} data-fullscreen={fullscreen || undefined}>
    <div className="open-game-screen">
      <iframe ref={frame} key={reload} tabIndex={0} title={game[locale]} onLoad={loaded}
        src={import.meta.env.BASE_URL + 'minigames/opengame/' + game.id + '/index.html?lang=' + frameLocale + (level ? '&level=' + level : '')} />
    </div>
    <div className="open-game-panel">
      <div className="open-game-actions">
        {fullscreen && phase === 'won' && level && <a className="mini-stage-step" href={nextHref ?? '#minigames'}>
          {nextHref ? (zh ? '下一关' : 'Next level') : (zh ? '返回小游戏' : 'All mini games')}<Icon name="next" /></a>}
        {failed ? <button className="primary-button" onClick={() => { setFailed(false); setPhase('loading'); setReload(n => n + 1) }}>{zh ? '重新加载' : 'Reload game'}</button>
          : <button className="primary-button" data-game-action={action} disabled={phase === 'loading'} onClick={() => act(action)}>
            {phase === 'loading' ? (zh ? '加载中…' : 'Loading…') : actionLabel}</button>}
        {(playing || phase === 'paused') && <button className="subtle-button" data-game-action="restart" onClick={() => act('restart')}>
          <Icon name="refresh" />{zh ? '重开' : 'Restart'}</button>}
        <button className="subtle-button" ref={toggleRef} aria-pressed={fullscreen} onClick={toggleView}>
          <Icon name="fullscreen" />{fullscreen ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen')}</button>
      </div>
      {failed ? <p role="alert">{zh ? '游戏未能载入。' : 'The game could not load.'}</p> : <p>{game.controls[zh ? 0 : 1]}</p>}
    </div>
  </section>
}
