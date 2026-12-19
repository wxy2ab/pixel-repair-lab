// Diagnostic two-leaf policy. Only the public fog rule is required.
// The five earliest losses informed this split. Always report the other
// maps separately, including the other physical seat on each held-out map.
import {response} from './mistvale-evolution-inlet-jetty-sanctuary-response.mjs'
import {surge} from './mistvale-evolution-inlet-jetty-surge.mjs'
export function route(c){
  if(c?.sides!==2||c.victory!=='leaders')return 'base'
  return c.fog==='off'?'refuge':'west'
}
export function branch(k){
  if(k==='base')return (M,ctx,base)=>base
  if(k==='west')return surge(k)
  return response(k)
}
export function duel(M,ctx,base,record){
  let driver
  return v=>{
    if(!driver)driver=branch(route(v.config))(M,ctx,base,record)
    return driver(v)
  }
}
