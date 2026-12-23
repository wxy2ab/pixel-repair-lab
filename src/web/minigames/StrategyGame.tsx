import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Locale } from '../../shared/types'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../challengeSound'
import { miniGameLink } from './MiniGameCampaign'

interface StrategyControls {
  setLocale(locale: Locale): void
  setMuted(muted: boolean): void
  onComplete?: () => void
  onNext?: () => void
  onFreePlay?: () => void
  onSound(): void
}

export default function StrategyGame({ id, title, locale, level, nextHref, onComplete }: {
  id: 'mistvale' | 'jianghan'; title: string
  locale: Locale; level?: number; nextHref?: string; onComplete?: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const controls = () => (frame.current?.contentWindow as (Window & { stationGame?: StrategyControls }) | null)?.stationGame
  const sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled)
  const [failed, setFailed] = useState(false)
  // Changing language must not reload the battlefield or discard an open draft.
  const [src] = useState(() => import.meta.env.BASE_URL + 'games/' + id + '/index.html?lang=' + locale + (level ? '&level=' + level : ''))
  // The map consumes drag and wheel gestures, so expose the bottom action bar on entry.
  useLayoutEffect(() => {
    frame.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [])
  useEffect(() => { controls()?.setLocale(locale) }, [locale])
  useEffect(() => { controls()?.setMuted(!sound) }, [sound])

  function loaded() {
    const game = controls()
    if (!game) return setFailed(true)
    if (id === 'mistvale') {
      game.onComplete = onComplete
      game.onNext = () => { window.location.hash = nextHref ?? '#minigames' }
      game.onFreePlay = () => { window.location.hash = miniGameLink(id) }
    }
    game.onSound = toggleChallengeSound
    game.setLocale(locale)
    game.setMuted(!gameSoundEnabled())
  }
  const zh = locale === 'zh'
  if (failed) return <p role="alert">{zh ? '游戏未能载入。' : 'The game could not load.'}
    <button type="button" className="primary-button" onClick={() => setFailed(false)}>{zh ? '重新加载' : 'Reload game'}</button>
  </p>
  return <iframe ref={frame} className={'mini-strategy-frame ' + id + '-game'} title={title}
    data-mistvale={id === 'mistvale' ? '' : undefined} data-jianghan={id === 'jianghan' ? '' : undefined}
    tabIndex={0} src={src} onLoad={loaded} />
}
