import {M} from './mistvale-v134-release.mjs'
await import('../games/mistvale/v135-front.js')
await import('../training/mistvale/q-v135/league/relay.js')
await import('../games/mistvale/v135-reserve.js')
M.v135Trial=(s,arm,track)=>{
  const reserve=['plate','screen','crystal'].includes(arm)
  if(!reserve&&!['net','both','push','raid','supply','economy','relay','swift'].includes(arm))throw Error('Unknown plan '+arm)
  const base=M.v134Turn(s)
  if(!base)return null
  let front=reserve?M.v135Reserve(s,arm,track):['relay','swift'].includes(arm)?M.v135Relay(s,arm,track):M.v135Front(s,arm,track)
  return {...base,next(live){
    const a=front?.(live)
    if(a)return a
    front=null
    return base.next(live)
  }}
}
export {M}
