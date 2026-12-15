import {M} from './mistvale-v135-runtime.mjs'
await import('../games/mistvale/v136-assault.js')
await import('../games/mistvale/v136-tools.js')
M.v136Trial=(s,arm,track)=>{
  const base=M.v135Turn(s)
  if(!base||s.round<17)return base
  return M.v136Option(s,base,arm,track)
}
export {M}
