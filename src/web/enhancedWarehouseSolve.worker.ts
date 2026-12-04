import { solveEnhancedWarehouse } from '../shared/enhancedWarehouseSolver'
import { warehouseSearchBudgets } from '../shared/warehouseSolver'
import type { EnhancedSearchRequest } from './solveEnhancedWarehouseDraft'

self.onmessage = ({ data }: MessageEvent<EnhancedSearchRequest>) => {
  const { input, search, reference, initial } = data
  self.postMessage(solveEnhancedWarehouse(input, { ...(search === 'expanded' && warehouseSearchBudgets.expanded), reference, initial }))
}
