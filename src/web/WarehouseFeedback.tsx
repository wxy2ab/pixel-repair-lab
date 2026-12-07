import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Direction, GridSnapshot, Locale, Position, WarehouseCell, Warehouse } from '../shared/types'
import { gridOffsets } from '../shared/gridDevices'
import type { EnhancedState } from '../shared/enhancedWarehouse'
import { warehouseMatches, warehousePushDestination } from '../shared/warehouse'
import { newEnhancedDelivery } from './enhancedStationFrame'
import type { WarehouseArrival, WarehouseEffect } from './station3d/types'
import { useArenaMapMode } from './ArenaMapMode'
import { MapVictoryAction } from './VictoryAction'
import { pixelEffectSprites } from './pixelEffectSprites'
import { tr } from './text'
import './warehouse-feedback.css'

export function useWarehouseActionEffect() {
  const [effect, setEffect] = useState<WarehouseEffect>()
  useEffect(() => {
    if (!effect) return
    const timer = window.setTimeout(() => setEffect(undefined), pixelEffectSprites[effect.effect].duration)
    return () => window.clearTimeout(timer)
  }, [effect])
  function show(kind: WarehouseEffect['effect'], cell: Position) {
    setEffect({ ...cell, id: performance.now(), effect: kind })
  }
  function blocked(actor: Position, direction: Direction, width: number, height: number) {
    const delta = gridOffsets[direction]
    const cell = { x: actor.x + delta.x, y: actor.y + delta.y }
    show('impact', cell.x < 0 || cell.x >= width || cell.y < 0 || cell.y >= height ? actor : cell)
  }
  return { effect, show, blocked, clear: () => setEffect(undefined) }
}

// Compare the frames that the child actually watched. A jump to a result, an undo or a restored
// draft can also put a crate on a pad, but none represents a push the child just performed.
export function useWarehouseArrival(warehouse: Warehouse | undefined, snapshot: GridSnapshot) {
  const previous = useRef<{ warehouse: Warehouse; snapshot: GridSnapshot } | undefined>(undefined)
  const [arrival, setArrival] = useState<WarehouseArrival>()
  const clear = useCallback(() => { previous.current = undefined; setArrival(undefined) }, [])
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = warehouse ? { warehouse, snapshot } : undefined
    if (!warehouse || warehouse !== before?.warehouse || snapshot.turn < before.snapshot.turn) {
      setArrival(undefined)
      return
    }
    if (snapshot.enhanced) {
      const delivery = before.snapshot.enhanced && newEnhancedDelivery(before.snapshot.enhanced, snapshot.enhanced)
      if (delivery) setArrival({ ...delivery, id: performance.now() })
      return
    }
    const destination = warehousePushDestination(before.snapshot, snapshot)
    if (destination && warehouse.targets.some(pad => warehouseMatches(destination, pad))) {
      setArrival({ ...destination, id: performance.now() })
    }
  }, [warehouse, snapshot])
  useEffect(() => {
    if (!arrival) return
    const timer = window.setTimeout(() => setArrival(current => current === arrival ? undefined : current), 1150)
    return () => window.clearTimeout(timer)
  }, [arrival])
  return { arrival, clear }
}

type PadLayout = { targets: readonly WarehouseCell[]; boxes: readonly WarehouseCell[] } | { board: EnhancedState }

export function WarehousePads(props: PadLayout & { arrival?: WarehouseArrival; locale: Locale }) {
  const { arrival, locale } = props
  const targets = 'board' in props ? props.board.tiles.flatMap((tile, i) => tile[0] === '.' || tile[0] === 'i'
    ? [{ x: i % props.board.width, y: Math.floor(i / props.board.width), parked: props.board.objects[i] === '$' + tile[1] }] : [])
    : props.targets.map(pad => ({ ...pad, parked: props.boxes.some(box => warehouseMatches(box, pad)) }))
  const parked = targets.filter(pad => pad.parked).length
  return <span className="warehouse-pads">{tr(locale, '货位', 'Pads')} <b>{parked}/{targets.length}</b>
    <span className="warehouse-pads__lights" aria-hidden="true">{targets.map(({ x, y, parked }, index) => {
      const active = parked && arrival?.x === x && arrival.y === y
      return <i key={active ? 'lit-' + arrival.id : index} data-filled={parked || undefined} data-lit={active || undefined}>
        {parked && '✓'}
      </i>
    })}</span>
  </span>
}

export function warehouseDeliveryText(crates: number, moves: number, pushes: number) {
  return { zh: `${crates} 箱全部就位 · ${moves} 步 · 推箱 ${pushes} 次`,
    en: `${crates === 1 ? '1 crate delivered' : `All ${crates} crates delivered`} · ${moves} ${moves === 1 ? 'move' : 'moves'} · ${pushes} ${pushes === 1 ? 'push' : 'pushes'}` }
}

export function WarehouseReceipt({ locale, crates, moves, pushes, hasSummary }: {
  locale: Locale; crates: number; moves: number; pushes: number; hasSummary: boolean
}) {
  const fullscreen = useArenaMapMode()
  return <div className="warehouse-receipt" data-testid="warehouse-receipt">
    <svg viewBox="0 0 52 52" className="warehouse-receipt__seal" fill="none" aria-hidden="true">
      <path d="m26 2 6 3.2 6.8.8 3 6.1 4.9 4.8-.7 6.8 1.8 6.6-4.3 5.4-2.4 6.4-6.6 1.7-5.6 3.9-6.6-2-6.8.3-4.5-5.1-5.9-3.4-.3-6.9L2 26l3.2-6-.1-6.8 5.5-4.1 3.7-5.7 6.8.3Z" fill="#efc476"/>
      <circle cx="26" cy="25" r="16" stroke="#66461c" strokeWidth="1.6" strokeDasharray="2 2"/>
      <path d="m17 25 6 6 12-14" stroke="#3b351d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
    <div role="status"><strong>{tr(locale, '整仓交付！', 'Shipment complete!')}</strong>
      <span>{warehouseDeliveryText(crates, moves, pushes)[locale]}</span></div>
    <MapVictoryAction nextShortcut />
    {hasSummary && !fullscreen && <button type="button" className="text-button" onClick={() => {
      const summary = document.getElementById('challenge-completion-title')?.closest<HTMLElement>('.challenge-completion')
      summary?.focus({ preventScroll: true })
      summary?.scrollIntoView({ block: 'start' })
    }}>{tr(locale, '看成绩', 'See score')} <span aria-hidden="true">↗</span></button>}
  </div>
}
