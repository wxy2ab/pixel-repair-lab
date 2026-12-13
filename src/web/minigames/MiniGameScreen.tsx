import { createContext, useContext, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { motionEnabled, motionReduced, subscribeCardMotion, toggleCardMotion } from './cardMotion'
import { CardCelebration } from './CardCelebration'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { LandscapeToggle, useMiniGameView } from './LandscapeToggle'

type Props = {
  title: string; locale: Locale; campaign: ReactNode; children: ReactNode; level?: number
  cleared: boolean; nextHref?: string; cardWins?: number; supportsLandscape: boolean
}
// Put the continuation next to the result when the level bar has scrolled away.
const ContinueContext = createContext<ReactNode>(null)
export function ContinueCampaign() {
  return useContext(ContinueContext)
}
export default function MiniGameScreen({ title, locale, campaign, children, level, cleared, nextHref, cardWins, supportsLandscape }: Props) {
  const [startWins] = useState(cardWins)
  const motion = useSyncExternalStore(subscribeCardMotion, motionEnabled)
  const reduced = useSyncExternalStore(subscribeCardMotion, motionReduced)
  const { hostRef, toggleRef, fullscreen, toggleFullscreen, landscape, setLandscape } = useMiniGameView()
  const lastControl = useRef<HTMLElement | null>(null)
  const zh = locale === 'zh'
  const label = reduced ? (zh ? '已跟随系统减少动画' : 'Motion reduced by your system') : (zh ? '卡牌动画' : 'Card animations')
  function toggle() {
    toggleFullscreen()
    if (!fullscreen && lastControl.current?.isConnected && !lastControl.current.matches(':disabled')) {
      lastControl.current.focus({ preventScroll: true })
    }
  }
  return <section className="mini-game-screen" ref={hostRef} tabIndex={-1} data-fullscreen={fullscreen || undefined}
    data-landscape={landscape || undefined}
    data-card-motion={cardWins === undefined ? undefined : motion ? 'on' : 'off'}
    onKeyDownCapture={event => {
      if (fullscreen && !document.fullscreenElement && event.key === 'Escape' && !event.currentTarget.querySelector('dialog[open]')) {
        event.preventDefault()
        event.stopPropagation()
        toggleFullscreen()
      }
    }}>
    <div className="mini-view-stage">
      <header className="mini-play-heading">
        <h1><span>{title}</span>{fullscreen && level ? <small>{zh ? '第 ' + level + ' 关' : 'Level ' + level}</small> : null}</h1>
        {fullscreen && cleared && <a className="mini-stage-step" href={nextHref ?? '#minigames'}>
          {nextHref ? (zh ? '下一关' : 'Next level') : (zh ? '返回小游戏' : 'All mini games')}<Icon name="next" /></a>}
        {cardWins !== undefined && <button className="subtle-button mini-motion-toggle" type="button" title={label}
          aria-label={label} disabled={reduced} aria-pressed={motion} onClick={toggleCardMotion}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <rect x="10" y="4" width="11" height="16" rx="2" transform="rotate(12 15 12)" />
            <path d="M2 8h5M4 12h2M1 16h4M14 12h3m-1.5-1.5v3" />
            {!motion && <path d="M3 3l18 18" />}
          </svg><span>{zh ? '动画' : 'Motion'}</span>
        </button>}
        {fullscreen && supportsLandscape && <LandscapeToggle locale={locale} landscape={landscape} setLandscape={setLandscape} />}
        <button type="button" className="subtle-button mini-view-toggle" ref={toggleRef} aria-pressed={fullscreen} onClick={toggle}>
          <Icon name="fullscreen" />{fullscreen ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen')}
        </button>
      </header>
      <div hidden={fullscreen}>{campaign}</div>
      <div className="mini-play-content" onFocusCapture={event => { lastControl.current = event.target }}>
        <ContinueContext.Provider value={!fullscreen && nextHref &&
          <a className="mini-result-next" href={nextHref}>{zh ? '继续闯关' : 'Continue campaign'}<Icon name="next" /></a>}>
          {children}
        </ContinueContext.Provider>
      </div>
      {cardWins !== undefined && cardWins > (startWins ?? 0) && <CardCelebration key={cardWins} />}
    </div>
  </section>
}
