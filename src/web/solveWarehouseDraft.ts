import type { WarehouseSearchMode, WarehouseSolveResult, WarehouseSolverBoard } from '../shared/warehouseSolver'
import type { WarehousePosition } from '../engine/solveWarehousePosition'
import type { WarehouseSearchRequest } from './warehouseSolve.worker'

export async function solveWarehouseDraft(board: WarehouseSolverBoard | WarehousePosition, signal: AbortSignal, search: WarehouseSearchMode = 'standard') {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./warehouseSolve.worker.ts', import.meta.url), { type: 'module' })
  let abort: (() => void) | undefined
  try {
    return await new Promise<WarehouseSolveResult>((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      worker.onmessage = ({ data }: MessageEvent<WarehouseSolveResult>) => resolve(data)
      worker.onerror = () => reject(new Error('warehouse-solver'))
      worker.postMessage({ board, search } satisfies WarehouseSearchRequest)
    })
  } finally {
    if (abort) signal.removeEventListener('abort', abort)
    worker.terminate()
  }
}
