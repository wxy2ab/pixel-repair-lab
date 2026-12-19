// Public timing classifier. Only current visible context and a proposed
// attack enter the interaction terms, never a replay decision index.
import {vector} from './mistvale-evolution-inlet-splice-student.mjs'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
const combat=[9,10,11,12,13,14,15,17,18,19,20,21,22,23,24,25,26,27,31,32,33,34,38,39]
export const width=49+10*combat.length
export function expand(c,e,k){
  const v=vector(c,e,k),phase=Math.min(1,e.round/50)
  const context=[v[1],v[2],v[3],v[4],v[45],v[46],v[47],phase,v[14],v[38]]
  for(const t of context)for(const j of combat)v.push(t*v[j])
  return v
}
export function pick(model,c,e){
  let best=model.margin,choice=null
  for(const k of alternatives(e)){
    const score=value(model.weights,expand(c,e,k))
    if(score>best){choice=k;best=score}
  }
  return choice
}
export function player(build,model){
  return (M,ctx,base,record)=>{
    let choice
    return intervene(build,()=>choice,(M,v,a)=>{
      const e=decide(M,v,a)
      choice=e&&pick(model,v.config,e)
      return choice?e:null
    })(M,ctx,base,record)
  }
}
