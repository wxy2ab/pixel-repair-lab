import { cardsToPython } from '../shared/cards'
import type { GridLevel, GridSnapshot } from '../shared/types'
import { warehouseMoveFrames, warehouseRunPushes, warehouseTapRoute } from '../shared/warehouse'
import { solveWarehouse, warehouseSearchBudgets, type WarehouseSolveResult } from '../shared/warehouseSolver'
import { runProgram } from './run'
import { initialSnapshot } from './snapshot'

export type WarehousePosition = { level: GridLevel; state: GridSnapshot }

// A published puzzle can have a long verified solution. Rejoin it wherever the
// crates match and the player can walk to that point without moving any crates.
function rejoinSolution({ level, state }: WarehousePosition): WarehouseSolveResult | undefined {
  if (!level.solutionCards.length) return
  const run = runProgram(level, cardsToPython(level.cards, level.solutionCards))
  if (!run.won) return
  const frames = warehouseMoveFrames(run.frames)
  const start = initialSnapshot(level)
  let best: Extract<WarehouseSolveResult, { status: 'solved' }> | undefined
  const budget = (level.turnLimit ?? Infinity) - state.turn
  for (let index = frames.length; index >= 0; index--) {
    const remaining = frames.length - index
    if (remaining > budget || (best && remaining >= best.moves.length)) break
    const checkpoint = index ? frames[index - 1].state : start
    if (!checkpoint.boxes?.every(box => state.boxes!.some(actual =>
      actual.x === box.x && actual.y === box.y && actual.type === box.type && actual.color === box.color))) continue
    const walk = warehouseTapRoute(level.tiles, state, checkpoint.player)
    if (!walk.length && (state.player.x !== checkpoint.player.x || state.player.y !== checkpoint.player.y)) continue
    const length = remaining + walk.length
    if (length > budget || (best && length >= best.moves.length)) continue
    const path = frames.slice(index)
    best = { status: 'solved', moves: [...walk, ...path.map(frame => frame.value)], pushes: warehouseRunPushes(checkpoint, path) }
  }
  return best
}

export function solveWarehousePosition(position: WarehousePosition, budget = warehouseSearchBudgets.standard): WarehouseSolveResult {
  const { level, state } = position
  return rejoinSolution(position) ?? solveWarehouse({
    tiles: level.tiles, start: state.player, warehouse: { boxes: state.boxes!, targets: level.warehouse!.targets },
  }, budget)
}
