import {M} from './mistvale-v133-runtime.mjs'
for(const f of ['duel','siege','weights','policy'])await import('../games/mistvale/v134-'+f+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v134/',import.meta.url)
