// Portable policy. The player sees just the current legal choices. A
// completed reference, map history and future labels belong to the lab.
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
export function value(w,x){
  if(!w)return 0
  if(w.length!==x.length)throw Error('Action model feature mismatch')
  const score=x.reduce((s,t,j)=>s+t*w[j],0)
  if(!Number.isFinite(score))throw Error('Non-finite action prediction')
  return score
}
export function live(model,c,event){
  let arm=null,best=model.margin
  for(const k of alternatives(event)){
    const y=value(model.live,features(c,event,k))
    if(y>best){arm=k;best=y}
  }
  return arm
}
// An ordinal counts only actionable decisions seen by the controller.
// Selection for a lab trial may be precommitted to a specific ordinal.
export function player(build,model,pinned=null){
  return (M,ctx,base,record)=>{
    let ordinal=-1,arm
    const inspect=(M,v,a)=>{
      const e=decide(M,v,a)
      if(!e)return null
      ordinal++
      arm=pinned?(ordinal===pinned.ordinal?pinned.k:null):live(model,v.config,e)
      return arm?e:null
    }
    return intervene(build,()=>arm,inspect)(M,ctx,base,record)
  }
}
