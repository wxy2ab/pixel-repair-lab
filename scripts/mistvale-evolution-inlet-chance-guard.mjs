// A single substitution is optional. When the proposal would abandon a
// low-risk commander strike in an open town game, leave the whole native
// continuation intact (including the rest of this turn's queue).
import {pick as timing} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {pick as ordinary} from './mistvale-evolution-inlet-splice-student.mjs'
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
export function hold(c,e,k){
  if(c.victory!=='leaders'||c.townLimits?.actions)return false
  const a=e.options[e.index],b=e.options[e.picks[k]]
  return !!a.commander&&!b.commander&&a.loss<.5
}
function choice(model,c,e){
  if(![49,289].includes(model.weights.length))throw Error('Unexpected player shape')
  return (model.weights.length===49?ordinary:timing)(model,c,e)
}
export function select(model,c,events,protect){
  for(const e of events){
    const k=choice(model,c,e)
    if(k)return protect&&hold(c,e,k)?null:{offset:e.offset,k}
  }
  return null
}
export function student(model,protect){
  return (M,ctx,base,record)=>{
    let change
    return intervene((_M,_ctx,base)=>base,()=>change,(M,v,a)=>{
      const e=decide(M,v,a)
      if(!e)return null
      const k=choice(model,v.config,e)
      if(!k)return null
      change=protect&&hold(v.config,e,k)?null:k
      return e
    })(M,ctx,base,record)
  }
}
