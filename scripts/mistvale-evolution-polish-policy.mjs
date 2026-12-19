// A guard operates on relative, quantized, public observations only.
// The shadow controller advances on its own recommendations. A successful
// local revision may itself become the parent of a subsequent revision.
import {campaign} from './mistvale-evolution-campaign-policy.mjs'
import {values,accepts} from './mistvale-evolution-reactive-policy.mjs'
import {category} from './mistvale-evolution-adaptive-recipe.mjs'

const name=p=>JSON.stringify(category(p))
export function keyOf(e,j){
  const o=e.options[j]
  return [e.phase,e.mode,e.role,e.options[0].name,o.name,o.rank].join('|')
}
export function apply(policy,state,event){
  const e={...event,phase:state.phase}
  for(let k=state.phase;k<policy.rules.length;k++){
    const rule=policy.rules[k]
    if(rule.phase!==state.phase||rule.role!==e.role||rule.mode!==e.mode)continue
    for(const [j,o] of e.options.entries()){
      if(keyOf(e,j)===rule.key&&rule.tests.every(t=>accepts(o.f,t))){
        state.phase=k+1
        return j
      }
    }
  }
  return e.base
}
export function player(shared,policy,events){
  const buffer=[],shadow=campaign(shared,policy.seed,buffer)
  const state={phase:0}
  return (kind,plans)=>{
    const base=shadow(kind,plans)
    const {mode,role,picks}=buffer.pop()
    const counts=new Map()
    const options=plans.map(p=>{
      const tag=name(p),rank=counts.get(tag)??0
      counts.set(tag,rank+1)
      const x=p.x
      return {name:tag,rank,f:values(p),priority:x.priority??0}
    })
    const e={mode,role,options,base,picks,phase:state.phase}
    const choice=apply(policy,state,e)
    if(events)events.push({...e,choice,after:state.phase})
    return choice
  }
}
export function follows(policy,events){
  const state={phase:0}
  return events.every(e=>apply(policy,state,e)===e.choice)
}
export function dominates(candidate,incumbent){
  if(!candidate.win)return false
  if(!incumbent.win)return true
  if(candidate.rounds!==incumbent.rounds)return candidate.rounds<incumbent.rounds
  if(candidate.losses!==incumbent.losses)return candidate.losses<incumbent.losses
  return candidate.ownActions<incumbent.ownActions
}
