import {M} from './mistvale-v131-runtime.mjs'
for(const f of ['routes','potential','value','weights','policy'])
  await import('../games/mistvale/v132-'+f+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v132/',import.meta.url)
