import {M} from './mistvale-v134-release.mjs'
for(const f of ['races','front','reserve','weights','policy','observation'])await import('../games/mistvale/v135-'+f+'.js')
export {M}
export const dir=new URL('../training/mistvale/q-v135/',import.meta.url)
