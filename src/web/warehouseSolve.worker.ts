import { solveWarehouse, type WarehouseSolverBoard } from '../shared/warehouseSolver'
import { solveWarehousePosition, type WarehousePosition } from '../engine/solveWarehousePosition'

self.onmessage = ({ data }: MessageEvent<WarehouseSolverBoard | WarehousePosition>) =>
  self.postMessage('level' in data ? solveWarehousePosition(data) : solveWarehouse(data))
