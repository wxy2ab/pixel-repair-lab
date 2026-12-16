import {M} from './mistvale-v136-runtime.mjs'
await import('../games/mistvale/v136-window.js')
await import('../games/mistvale/v136-safety.js')
for(const m of ['operations','sequence','company','weights','policy'])await import('../games/mistvale/v137-'+m+'.js')
export {M}
