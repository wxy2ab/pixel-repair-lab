import {M} from './mistvale-v132-runtime.mjs'
// The browser loads these before all large-map controllers. Node can also
// use the optional greedy and minimax APIs without a second runtime import.
await import('./mistvale-ehp-runtime.mjs')
await import('../games/mistvale/ehp-six.js')
for(const f of ['response','response-weights','features','weights','growth','selection','policy'])
  await import('../games/mistvale/v133-'+f+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v133/',import.meta.url)
