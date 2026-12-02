import type { WarehouseSolveResult, WarehouseSolverBoard } from '../shared/warehouseSolver'
import type { WarehousePosition } from '../engine/solveWarehousePosition'

export async function solveWarehouseDraft(board: WarehouseSolverBoard | WarehousePosition, signal: AbortSignal) {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./warehouseSolve.worker.ts', import.meta.url), { type: 'module' })
  let abort: (() => void) | undefined
  try {
    return await new Promise<WarehouseSolveResult>((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      worker.onmessage = ({ data }: MessageEvent<WarehouseSolveResult>) => resolve(data)
      worker.onerror = () => reject(new Error('warehouse-solver'))
      worker.postMessage(board)
    })
  } finally {
    if (abort) signal.removeEventListener('abort', abort)
    worker.terminate()
  }
}
