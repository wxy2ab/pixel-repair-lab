import { useEffect, useRef } from 'react'
import type { Direction, Locale } from '../shared/types'
import { tr } from './text'

export const autoWalkStepMs = 220

const arrows = {
  up: ['↑', '向上', 'Move up'], left: ['←', '向左', 'Move left'],
  down: ['↓', '向下', 'Move down'], right: ['→', '向右', 'Move right'],
} as const
const keys = new Map<string, Direction>([['ArrowUp', 'up'], ['ArrowDown', 'down'], ['ArrowLeft', 'left'], ['ArrowRight', 'right']])

type Controls = 'direct' | 'program'
export function WarehousePlayModes({ mode, onChange, locale }: { mode: Controls; onChange: (mode: Controls) => void; locale: Locale }) {
  return <div className="warehouse-play-modes segmented" role="group" aria-label={tr(locale, '推箱方式', 'Sokoban controls')}>
    <button type="button" aria-pressed={mode === 'direct'} onClick={() => onChange('direct')}>{tr(locale, '直接推箱', 'Push by hand')}</button>
    <button type="button" aria-pressed={mode === 'program'} onClick={() => onChange('program')}>{tr(locale, '指令卡 / Python', 'Cards / Python')}</button>
  </div>
}

export function WarehouseMovePad({ locale, onMove, won }: { locale: Locale; onMove: (dir: Direction) => void; won: boolean }) {
  const pad = useRef<HTMLDivElement>(null)
  function moveWithKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const direction = keys.get(event.key)
    if (!direction || won) return
    event.preventDefault()
    event.stopPropagation()
    onMove(direction)
    return true
  }
  // A new lesson can accept arrows before the first click. Focused board inspection and other controls keep their keys.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (!pad.current?.isConnected || !pad.current.getClientRects().length || pad.current.closest('[inert], [hidden]')) return
      if (event.target === document.body || event.target instanceof HTMLElement && event.target.matches('.arena-map-workspace[data-map-fullscreen]')) moveWithKey(event)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return <div ref={pad} className="warehouse-pad" role="group" tabIndex={-1} aria-label={tr(locale, '移动方向', 'Move direction')}
    onKeyDown={event => { if (moveWithKey(event.nativeEvent)) event.stopPropagation() }}>
    {(Object.keys(arrows) as Direction[]).map(dir => {
      const [icon, zh, en] = arrows[dir]
      const label = tr(locale, zh, en)
      return <button key={dir} type="button" className="subtle-button" disabled={won}
        data-push-direction={dir} aria-label={label} title={label} onClick={() => onMove(dir)}>{icon}</button>
    })}
  </div>
}
