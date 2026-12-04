import { solveWarehouse, warehouseSearchBudgets, type WarehouseSearchMode, type WarehouseSolverBoard } from '../shared/warehouseSolver'
import { solveWarehousePosition, type WarehousePosition } from '../engine/solveWarehousePosition'

export type WarehouseSearchRequest = { board: WarehouseSolverBoard | WarehousePosition; search: WarehouseSearchMode }

self.onmessage = ({ data: { board, search } }: MessageEvent<WarehouseSearchRequest>) => {
  const budget = warehouseSearchBudgets[search]
  self.postMessage('level' in board ? solveWarehousePosition(board, budget) : solveWarehouse(board, budget))
}
