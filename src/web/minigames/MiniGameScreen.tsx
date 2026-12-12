import { createContext, useContext, useRef, type ReactNode } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { useGameFullscreen } from '../useGameFullscreen'

type Props = {
  title: string; locale: Locale; campaign: ReactNode; children: ReactNode; level?: number
  cleared: boolean; nextHref?: string
}
// Put the continuation next to the result when the level bar has scrolled away.
const ContinueContext = createContext<ReactNode>(null)
export function ContinueCampaign() {
  return useContext(ContinueContext)
}
export default function MiniGameScreen({ title, locale, campaign, children, level, cleared, nextHref }: Props) {
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  const lastControl = useRef<HTMLElement | null>(null)
  const zh = locale === 'zh'
  function toggle() {
    toggleFullscreen()
    if (!fullscreen && lastControl.current?.isConnected && !lastControl.current.matches(':disabled')) {
      lastControl.current.focus({ preventScroll: true })
    }
  }
  return <section className="mini-game-screen" ref={hostRef} tabIndex={-1} data-fullscreen={fullscreen || undefined}
    onKeyDownCapture={event => {
      if (fullscreen && !document.fullscreenElement && event.key === 'Escape' && !event.currentTarget.querySelector('dialog[open]')) {
        event.preventDefault()
        event.stopPropagation()
        toggleFullscreen()
      }
    }}>
    <header className="mini-play-heading">
      <h1>{title}{fullscreen && level ? <small>{zh ? '第 ' + level + ' 关' : 'Level ' + level}</small> : null}</h1>
      {fullscreen && cleared && <a className="mini-stage-step" href={nextHref ?? '#minigames'}>
        {nextHref ? (zh ? '下一关' : 'Next level') : (zh ? '返回小游戏' : 'All mini games')}<Icon name="next" /></a>}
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
  </section>
}
