import { solveWarehouse, type WarehouseSolverBoard } from '../shared/warehouseSolver'

self.onmessage = ({ data }: MessageEvent<WarehouseSolverBoard>) => self.postMessage(solveWarehouse(data))
