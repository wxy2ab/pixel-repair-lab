import type { solveEnhancedWarehouse } from '../shared/enhancedWarehouseSolver'
import type { WarehouseSearchMode } from '../shared/warehouseSolver'

export type EnhancedSearchRequest = {
  input: Parameters<typeof solveEnhancedWarehouse>[0]
  search: WarehouseSearchMode
  reference?: string
  initial?: Parameters<typeof solveEnhancedWarehouse>[0]
}

export async function solveEnhancedWarehouseDraft(input: EnhancedSearchRequest['input'], signal: AbortSignal,
  search: WarehouseSearchMode = 'standard', reference?: string, initial?: EnhancedSearchRequest['initial']): Promise<ReturnType<typeof solveEnhancedWarehouse>> {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./enhancedWarehouseSolve.worker.ts', import.meta.url), { type: 'module' })
  let abort: (() => void) | undefined
  try {
    return await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = event => reject(new Error(event.message))
      worker.postMessage({ input, search, reference, initial } satisfies EnhancedSearchRequest)
    })
  } finally {
    if (abort) signal.removeEventListener('abort', abort)
    worker.terminate()
  }
}
