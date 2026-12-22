import type { Position } from '../shared/types'
import { warehouseMatches, warehousePushDestination } from '../shared/warehouse'
import { enhancedCargoLayout, newEnhancedDelivery } from './enhancedStationFrame'
import { enhancedPortalTints, enhancedSuitTints } from './enhancedWarehouseArt'
import type { StationFrame } from './station3d/types'

export type WarehouseCue = Position & {
  kind: 'step' | 'push' | 'park' | 'impact' | 'portal' | 'spark'
  color: string
  from?: Position
}

const cargoColors = { red: '#ff5541', blue: '#27aaff', blocker: '#abc3d2', plain: '#ff992e' }
const adjacent = (a: Position, b: Position) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1

export function warehouseDocked({ warehouse, enhanced }: StationFrame, { x, y }: Position) {
  if (enhanced) {
    const { board, peek } = enhanced, cell = y * board.width + x
    const tile = board.tiles[cell]
    return !peek && !!tile && '.i'.includes(tile[0]) && board.objects[cell] === '$' + tile[1]
  }
  return !!warehouse?.boxes.some(box => box.x === x && box.y === y && warehouse.targets.some(pad => warehouseMatches(box, pad)))
}

/** Compare displayed turns, never the saved route. A camera change or the seal
 * appearing a render later must not fire a second push. */
export function warehouseTransition(before: StationFrame, next: StationFrame) {
  const cues: WarehouseCue[] = []
  const a = before.warehouse, b = next.warehouse, old = before.enhanced?.board, board = next.enhanced?.board
  const first = before.gridTurn, turn = next.gridTurn
  if (!a || !b || before.enhanced?.peek || next.enhanced?.peek || !!old !== !!board ||
      first === undefined || turn === undefined || turn < first || turn > first + 1 ||
      next.tiles.length !== before.tiles.length || next.tiles[0].length !== before.tiles[0].length)
    return { clear: true, cues }

  const from = before.focusPosition ?? before.playerPosition, to = next.focusPosition ?? next.playerPosition
  const prior = before.warehouseEffect, effect = next.warehouseEffect
  const triggered = effect && (effect.id !== prior?.id || effect.effect !== prior.effect || effect.x !== prior.x || effect.y !== prior.y)
  if (triggered && effect.effect === 'impact') {
    cues.push({ kind: 'impact', x: effect.x, y: effect.y, from, color: '#ff8046' })
  }
  const activity = next.activity
  if (!activity || activity.action !== 'move' || activity.failed || activity.token === before.activity?.token) {
    return { clear: turn !== first || (!!old && old !== board && !activity), cues }
  }

  if (old && board && old !== board) {
    const point = (cell: number) => ({ x: cell % board.width, y: Math.floor(cell / board.width) })
    // Use the same sprite identity rule as both renderers. Portals, holes and
    // long ice slides replace a crate in place rather than sliding across walls.
    if (board.pushes === old.pushes + 1) {
      const previous = enhancedCargoLayout(old, undefined, true)
      const current = enhancedCargoLayout(board, previous, true)
      for (const { key, cell, token } of current.slots) {
        const source = previous.slots[key]?.cell
        if (source === undefined || source === cell) continue
        cues.push({ kind: 'push', from: point(source), ...point(cell),
          color: token === 'ob' ? '#ff784c' : enhancedSuitTints[token[1]] ?? cargoColors.blocker })
      }
    }
    const delivery = newEnhancedDelivery(old, board)
    if (delivery) {
      const push = cues.find(c => c.kind === 'push' && c.x === delivery.x && c.y === delivery.y)
      cues.push({ ...delivery, kind: 'park', color: '#55ffc5', from: push?.from })
    }
    // Portal endpoints and explosions are transient. Only the live action has
    // this trace and the final cell may already be beyond the exit.
    for (const event of activity.warehouseEvents ?? []) {
      if (event.via === 'portal' && event.from !== undefined && event.to !== undefined) {
        const color = enhancedPortalTints[old.tiles[event.from][1]] ?? '#b191ff'
        for (const cell of [event.from, event.to]) cues.push({ kind: 'portal', ...point(cell), color })
      } else if (event.kind === 'blast' && event.object === 'ob' && event.cell !== undefined) {
        cues.push({ kind: 'impact', ...point(event.cell), color: '#ff6a30' })
      } else if (event.kind === 'fall' && event.cell !== undefined) {
        cues.push({ kind: 'impact', ...point(event.cell), color: '#ef9464' })
      }
    }
    if (triggered && effect.effect === 'spark')
      cues.push({ kind: 'spark', x: effect.x, y: effect.y, color: '#ffe26a' })
  } else if (!board && turn === first + 1) {
    const box = warehousePushDestination({ turn: first, player: from, boxes: a.boxes }, { turn, player: to, boxes: b.boxes })
    if (box) {
      const color = cargoColors[box.type ?? box.color ?? 'plain']
      cues.push({ kind: 'push', x: box.x, y: box.y, from: to, color })
      if (b.targets.some(target => warehouseMatches(box, target)))
        cues.push({ kind: 'park', x: box.x, y: box.y, from: to, color: '#55ffc5' })
    }
  }
  if (!cues.length && turn === first + 1 && adjacent(from, to) && old?.active === board?.active)
    cues.push({ kind: 'step', x: to.x, y: to.y, from, color: '#81dce2' })
  return { clear: false, cues }
}
