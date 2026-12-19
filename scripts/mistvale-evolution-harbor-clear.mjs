// Isolate the live candidate from the old volley closure. In fog a
// speculative forecast needs a known firing cell and a visible clear ray.
import {publicAPI} from './mistvale-evolution-relief-public.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {driver as original,enabled} from './mistvale-evolution-harbor-driver.mjs'

export {enabled}
export function visible(M){
  const api=publicAPI(M)
  function inReach(s,u,v,d){
    if(!s.fog)return M.inReach(s,u,v,d)
    if(M.distance(u,v)>d)return false
    const field=publicField(M,s)
    return field.safe(u)&&field.safe(v)&&M.sight(s,u,v,field.tiles)
  }
  return Object.create(api,{inReach:{value:inReach,enumerable:true}})
}
export function driver(M,ctx,config,record){
  return original(visible(M),ctx,config,record)
}
