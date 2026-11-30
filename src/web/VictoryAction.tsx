import { createContext, useContext, useEffect, useId, useRef } from 'react'
import { advanceFullscreenMap, useArenaMapMode } from './ArenaMapMode'
import { Icon } from './icons'
import './victory-action.css'

export type VictoryDestination = { label: string; nextTitle?: string; open: () => void }
export const MapVictoryContext = createContext<{
  inline?: VictoryDestination; fullscreen?: VictoryDestination
}>({})

export function VictoryAction({ destination, fullscreen = false, nextShortcut = false }: {
  destination: VictoryDestination; fullscreen?: boolean; nextShortcut?: boolean
}) {
  const titleId = useId()
  const { label, nextTitle, open } = destination
  const button = useRef<HTMLButtonElement>(null)
  const canAdvanceWithKey = nextShortcut && Boolean(nextTitle)
  useEffect(() => {
    if (!canAdvanceWithKey) return
    function nextLevel(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'n' || event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      const action = button.current
      if (!action?.isConnected || !action.getClientRects().length || action.closest('[inert], [hidden]')) return
      const target = event.target
      if (!(target instanceof Element) || target.closest('input, textarea, select, [role="textbox"], [role="combobox"], [contenteditable]:not([contenteditable="false"])')) return
      const modal = target.closest('dialog, [aria-modal="true"]')
      if (modal && !modal.contains(action)) return
      const scope = action.closest(fullscreen ? '.arena-map-workspace' : 'main')
      if (target !== document.body && target !== document.documentElement && !scope?.contains(target) && target !== document.fullscreenElement) return
      event.preventDefault()
      action.click()
    }
    window.addEventListener('keydown', nextLevel)
    return () => window.removeEventListener('keydown', nextLevel)
  }, [canAdvanceWithKey, fullscreen])
  return <button type="button" ref={button} className="primary-button victory-action" data-map-keyboard-exclude
    aria-keyshortcuts={canAdvanceWithKey ? 'N' : undefined}
    aria-label={label} aria-describedby={nextTitle ? titleId : undefined} title={nextTitle}
    onClick={event => fullscreen && nextTitle ? advanceFullscreenMap(event.currentTarget, open) : open()}>
    <span>{label}</span>
    {canAdvanceWithKey && <kbd aria-hidden="true">N</kbd>}
    {nextTitle && <small id={titleId}>{nextTitle}</small>}
    <Icon name={nextTitle ? 'next' : 'modules'} size={16} />
  </button>
}

// The result that actually won owns this action, including on a replay of a completed level.
export function MapVictoryAction({ nextShortcut = false }: { nextShortcut?: boolean }) {
  const fullscreen = useArenaMapMode()
  const destinations = useContext(MapVictoryContext)
  const destination = fullscreen ? destinations.fullscreen : destinations.inline
  return destination ? <VictoryAction destination={destination} fullscreen={fullscreen} nextShortcut={nextShortcut} /> : null
}
