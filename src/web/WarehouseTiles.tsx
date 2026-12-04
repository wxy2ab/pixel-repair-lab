import { useState, type CSSProperties } from 'react'
import type { Locale, WarehouseCell, WarehouseColor } from '../shared/types'
import { cargoArrivalDuration, type WarehouseArrival } from './station3d/types'
import { tr } from './text'
import { warehouseMatches } from '../shared/warehouse'
import { drawingTile, paintColor } from '../shared/warehouseDrawingTile'
import './warehouse-tiles.css'

export const warehouseTints = { red: '#ff8178', blue: '#6dbbff' }
const cratePaint = {
  red: { lid: '#ffa381', front: '#ba4a3e', side: '#743535', strap: '#ffe1b2' },
  blue: { lid: '#8fd5ff', front: '#3075a5', side: '#244c70', strap: '#d6f4ff' },
}

function paintName(color: WarehouseColor | undefined, locale: Locale) {
  if (color === 'red') return tr(locale, '红色三角', 'Red triangle')
  if (color === 'blue') return tr(locale, '蓝色圆形', 'Blue circle')
  return tr(locale, '普通', 'Plain')
}

type CargoMark = Pick<WarehouseCell, 'color' | 'type'>

export function cargoLabel(box: CargoMark | undefined, pad: CargoMark | undefined, locale: Locale) {
  if (box?.type === 'blocker') {
    const label = tr(locale, '灰色障碍箱', 'Gray blocker crate')
    return pad ? label + ' · ' + paintName(pad.color, locale) + tr(locale, '货位被占', ' bay blocked') : label
  }
  if (box?.color || pad?.color) {
    const labels = []
    if (box) labels.push(paintName(box.color, locale) + tr(locale, '箱', ' crate'))
    if (pad) labels.push(paintName(pad.color, locale) + tr(locale, '货位', ' bay'))
    if (box && pad) labels.push(box.color === pad.color ? tr(locale, '已归位', 'Parked') : tr(locale, '颜色不匹配', 'Color mismatch'))
    return labels.join(' · ')
  }
  if (box && pad) return tr(locale, '已归位的货箱', 'Parked crate')
  if (box) return tr(locale, '货箱', 'Crate')
  if (pad) return tr(locale, '空货位', 'Empty loading pad')
}

export function drawingTileLabel(symbol: string, locale: Locale) {
  const { crate, bay, start } = drawingTile(symbol)
  const box = crate === 'blocker' ? { type: crate } : crate && { color: paintColor(crate) }
  const label = cargoLabel(box, bay && { color: paintColor(bay) }, locale)
  return [start && tr(locale, '芽芽的起点', 'Start'), label].filter(Boolean).join(' · ')
}

function ColorMark({ color }: { color: WarehouseColor }) {
  return color === 'red' ? <path d="m16 8 8 14H8z" /> : <circle cx="16" cy="16" r="7" />
}

export function DrawingCargo({ symbol }: { symbol: string }) {
  const { crate, bay, start } = drawingTile(symbol)
  return <>
    {bay && <LoadingPadGlyph color={paintColor(bay)} />}
    {crate && <CargoGlyph blocker={crate === 'blocker'} color={paintColor(crate)} parked={crate === bay} />}
    {start && <span className="pixel-bot" aria-hidden="true" />}
  </>
}

export function LoadingPadGlyph({ color }: { color?: WarehouseColor }) {
  return <svg className="loading-pad" data-color={color} style={color && { color: warehouseTints[color] }} aria-hidden="true" viewBox="0 0 32 32" fill="none">
    {color ? <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d={color === 'red'
        ? 'M2 10V6l4-4h4m12 0h4l4 4v4m0 12v4l-4 4h-4m-12 0H6l-4-4v-4'
        : 'M2 10V7a5 5 0 0 1 5-5h3m12 0h3a5 5 0 0 1 5 5v3m0 12v3a5 5 0 0 1-5 5h-3m-12 0H7a5 5 0 0 1-5-5v-3'} />
      <ColorMark color={color} />
    </g> : <>
      <path d="M3 11V3h8m10 0h8v8m0 10v8h-8m-10 0H3v-8" stroke="currentColor" strokeWidth="3" />
      <path d="m16 10 6 6-6 6-6-6z" stroke="currentColor" strokeWidth="2" />
    </>}
  </svg>
}

export function CargoGlyph({ parked = false, color, blocker }: { parked?: boolean; color?: WarehouseColor; blocker?: boolean }) {
  if (blocker) return <svg className="cargo-glyph" data-blocker viewBox="0 0 32 32" aria-hidden="true">
    <rect x="2" y="4" width="28" height="26" rx="3" fill="#34404a" />
    <rect x="2" y="2" width="28" height="25" rx="3" fill="#8995a1" stroke="#34404a" strokeWidth="1.5" />
    <rect x="5" y="5" width="22" height="19" rx="2" fill="#444f5b" />
    <path d="M11 11c0-5 10-5 10 0 0 3-5 3-5 7" stroke="#f7fafc" fill="none" strokeWidth="3" strokeLinecap="round" />
    <circle cx="16" cy="21.5" r="1.6" fill="#f7fafc" />
  </svg>
  if (color) {
    const paint = cratePaint[color]
    return <svg className="cargo-glyph" viewBox="0 0 32 32" aria-hidden="true" data-parked={parked || undefined}>
      <g stroke="#182a35" strokeWidth="1.25" strokeLinejoin="round">
        <path d="M2 9 7 3h20l3 4-4 4Z" fill={paint.lid} />
        <path d="m26 11 4-4v17l-4 5Z" fill={paint.side} />
        <path d="m2 9 24 2v18L2 27Z" fill={paint.front} />
      </g>
      <path d="m11 9 5-5h5l-5 6v4l-5-.4Z" fill={paint.strap} />
      <path d="m4 23 20 1.6v2L4 25Z" fill={paint.side} />
      <g transform="translate(5.2 10) scale(.54)" fill="#fff5dd"><ColorMark color={color} /></g>
      {parked && <g>
        <circle cx="25" cy="25" r="6" fill="#195e4a" stroke="#abffd0" strokeWidth="1.3" />
        <path d="m22 25 2 2 4-4.5" fill="none" stroke="#effff1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>}
    </svg>
  }
  return <svg className="cargo-glyph" viewBox="0 0 32 32" aria-hidden="true" data-parked={parked || undefined}>
    <rect x="2" y="4" width="28" height="26" rx="3" fill="#50382c" />
    <rect x="2" y="2" width="28" height="25" rx="3" fill="#f3af62" stroke="#573a2a" strokeWidth="1.5" />
    <path d="M6 6h20v17H6z" fill="#ab653c" />
    <path d="m7 7 18 15M25 7 7 22" fill="none" stroke="#ffd194" strokeWidth="3" />
    {parked && <g>
      <rect x="5" y="5" width="22" height="19" rx="3" fill="#256852" stroke="#acffd1" strokeWidth="1.5" />
      <path d="m10 14 4 4 8-9" fill="none" stroke="#d8ffde" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>}
  </svg>
}

function CargoArrival({ arrival }: { arrival: WarehouseArrival }) {
  // Switching board views during a delivery keeps the same point in the animation.
  const [elapsed] = useState(() => Math.max(0, performance.now() - arrival.id))
  if (elapsed >= cargoArrivalDuration) return null
  return <span style={{ '--crate-x': arrival.x, '--crate-y': arrival.y,
    '--arrival-duration': cargoArrivalDuration + 'ms', '--arrival-delay': -elapsed + 'ms' } as CSSProperties}>
    <svg className="cargo-arrival" data-x={arrival.x} data-y={arrival.y} viewBox="0 0 40 40" aria-hidden="true">
      <rect className="cargo-arrival__ring" x="2" y="2" width="36" height="36" rx="6" stroke="#8affd2" strokeWidth="2.6" fill="none" />
      <g className="cargo-arrival__seal">
        <path d="m20 0 8 4.6v8.8L20 18l-8-4.6V4.6Z" fill="#174f43" stroke="#ffde83" strokeWidth="1.9" />
        <path d="m15.8 8.7 2.9 3 5.7-6" stroke="#d6ffcd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="m7 11 1.1 2.5L11 15l-2.9 1.3L7 19l-1.1-2.7L3 15l2.9-1.5Zm26-6 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" fill="#ffde83" />
      </g>
    </svg>
  </span>
}

// Stable elements let the crates slide between the tiles that carry their inspection coordinates.
export function CargoOverlay({ boxes, targets, arrival }: { boxes: readonly WarehouseCell[]; targets: readonly WarehouseCell[]; arrival?: WarehouseArrival }) {
  return <div className="cargo-overlay" aria-hidden="true">{boxes.map((box, index) =>
    <span key={index} style={{ '--crate-x': box.x, '--crate-y': box.y } as CSSProperties}>
      <CargoGlyph blocker={box.type === 'blocker'} color={box.color} parked={targets.some(pad => warehouseMatches(box, pad))} />
    </span>)}
    {arrival && boxes.some(box => box.x === arrival.x && box.y === arrival.y && targets.some(pad => warehouseMatches(box, pad))) && <CargoArrival key={arrival.id} arrival={arrival} />}
  </div>
}
