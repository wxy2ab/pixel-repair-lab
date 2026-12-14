import {M} from './mistvale-v4-runtime.mjs'
for(const name of ['v4-weights','v4-fog-weights','v5-command','v5-policy','v5-weights'])
  await import('../games/mistvale/'+name+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v5/',import.meta.url)
