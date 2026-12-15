import {M} from './mistvale-v13-runtime.mjs'
for(const f of ['cohort','economy','air','flow','muster','rally','weights','policy'])
  await import('../games/mistvale/v131-'+f+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v131/',import.meta.url)
