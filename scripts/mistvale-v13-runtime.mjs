import {M} from './mistvale-v12d-runtime.mjs'
for(const name of ['search','tactical','command','economy','weights','policy','front','wave','siege','control-weights','control',
  'reserve','reserve-weights','release'])
  await import('../games/mistvale/v13-'+name+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v13/',import.meta.url)
