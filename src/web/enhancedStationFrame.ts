import { enhancedProjection, type EnhancedState } from '../shared/enhancedWarehouse'
import type { Locale, Position } from '../shared/types'
import type { StationFrame } from './station3d/types'

type CargoSlot = { cell: number; token: string; key: number }
export type EnhancedCargoLayout = { board: EnhancedState; slots: CargoSlot[]; nextKey: number }

// Published boards store occupancy by cell. Preserve a sprite across a single
// adjacent push, but never animate it across a portal, a hole or a replay jump.
export function enhancedCargoLayout(board: EnhancedState, previous?: EnhancedCargoLayout, includeBombs = false): EnhancedCargoLayout {
  const old = previous?.slots ?? []
  const standing = new Map(old.filter(({ cell, token }) => board.objects[cell] === token).map(s => [s.cell, s]))
  const moving = previous && board.width === previous.board.width && board.height === previous.board.height &&
    board.steps === previous.board.steps + 1 && board.pushes === previous.board.pushes + 1
    ? old.filter(s => !standing.has(s.cell)) : []
  let nextKey = previous?.nextKey ?? 0
  const slots: CargoSlot[] = []
  for (const [cell, token] of board.objects.entries()) {
    if (!token || (token[0] !== '$' && !(includeBombs && token === 'ob'))) continue
    const same = standing.get(cell)
    if (same) { slots.push(same); continue }
    const neighbors = moving.filter(s => s.token === token &&
      Math.abs(cell % board.width - s.cell % board.width) + Math.abs(Math.floor(cell / board.width) - Math.floor(s.cell / board.width)) === 1)
    const moved = neighbors.length === 1 ? neighbors[0] : undefined
    if (moved) moving.splice(moving.indexOf(moved), 1)
    slots.push({ cell, token, key: moved?.key ?? nextKey++ })
  }
  return { board, slots, nextKey }
}

/** A filled target can change on a walk or a mechanism turn, even without a push beside the target. */
export function newEnhancedDelivery(before: EnhancedState, next: EnhancedState): Position | undefined {
  if (next.fallen || next.width !== before.width || next.height !== before.height ||
      next.steps < before.steps || next.steps > before.steps + 1) return
  const i = next.tiles.findIndex((tile, at) => (tile[0] === '.' || tile[0] === 'i') &&
    next.objects[at] === '$' + tile[1] && before.objects[at] !== next.objects[at])
  if (i >= 0) return { x: i % next.width, y: Math.floor(i / next.width) }
}

export function enhancedStationFrame(board: EnhancedState, locale: Locale, peek = false): StationFrame {
  function worker(id: 1 | 2): Position | undefined {
    const at = board.objects.indexOf('@' + id)
    return at < 0 ? undefined : { x: at % board.width, y: Math.floor(at / board.width) }
  }
  const sprout = worker(1), partner = worker(2)
  const focus = (board.active === 1 ? sprout : partner) ?? sprout ?? partner ?? { x: 0, y: 0 }
  const { boxes, targets } = enhancedProjection(board)
  const tiles = Array.from({ length: board.height }, (_, y) =>
    board.tiles.slice(y * board.width, (y + 1) * board.width).map(t => t === '##' ? '#' : '.').join(''))
  return {
    gridTurn: board.steps, tiles, playerPosition: sprout ?? focus, playerDown: !sprout,
    focusPosition: focus, enhanced: { board, peek }, warehouse: { boxes, targets },
    opponents: partner ? [{ ...partner, id: 'worker-2', label: '2', name: locale === 'zh' ? '二号机器人' : 'Worker 2' }] : [],
    items: [],
  }
}
