import {M} from './mistvale-v5-runtime.mjs'
for(const name of ['q-state','q-company-state','q-company-weights','v7-command'])
  await import('../games/mistvale/'+name+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v7/',import.meta.url)
