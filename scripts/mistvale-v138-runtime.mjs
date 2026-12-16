import {M} from './mistvale-v137-runtime.mjs'
for(const file of ['v137-relay-weights','v137-relay','v138-actions','v138-finish','v138-march','v138-intercept','v138-weights','v138-policy'])
  await import('../games/mistvale/'+file+'.js')
export {M}
