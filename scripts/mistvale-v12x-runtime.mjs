import {M} from './mistvale-v12-runtime.mjs'
await import('../games/mistvale/v12-wide.js')
await import('../games/mistvale/v12-wide-weights.js')
await import('../games/mistvale/v12-budget.js')
await import('../games/mistvale/v12-budget-weights.js')
await import('../games/mistvale/v12x-policy.js')
export {M}
export const dir=new URL('../training/mistvale/q-v12x/',import.meta.url)
