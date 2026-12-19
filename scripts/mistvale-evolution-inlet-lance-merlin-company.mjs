// Three paired implementations. The opening choice uses only public rules.
// Once the action is changed, abandon the stale queue and replan in place.
import {prior,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {shift,targets} from './mistvale-evolution-inlet-lance-merlin-shift.mjs'
import {escort} from './mistvale-evolution-inlet-lance-merlin-escort.mjs'

export const arms=['shield','shift','joint']
export function keys(config){
  const n=config.sides,g=config.victory,l=Number(!!config.townLimits?.actions)
  return ['all','n/'+n,'goal/'+g,'limited/'+l,n+'/'+g+'/'+l]
}
export function pick(table,config){
  let best=.008,choice='keep'
  for(const arm of arms){
    const avg=keys(config).reduce((sum,key)=>{
      const r=table[key]?.[arm]
      return r?sum+(r.value-.4*Math.sqrt(r.flips))/(10+r.n):sum
    },0)/5
    if(avg>best){best=avg;choice=arm}
  }
  return choice
}
export function suggest(M,v,a,arm,net,old){
  if(v.side||v.phase!=='playing'||v.round<3||v.round>20)return
  const move=a?.kind==='move'&&!a.z
  if(!(move||a?.kind==='end')||move&&targets(M,v,a))return
  if(arm!=='shift'){
    const guard=escort(M,v,net,old)
    if(guard){
      if(move&&guard.action.id===a.id&&same(a,guard.action))return
      return {...guard,kind:'shield'}
    }
  }
  if(arm!=='shield'&&move){
    const change=shift(M,v,a,net,old)
    if(change)return {...change,kind:'shift'}
  }
}
export function driver(build,{arm,net,table},propose=suggest){
  if(![...arms,'auto','keep'].includes(arm))throw Error('Unknown company')
  return (M,ctx,base,record=()=>{})=>{
    let pending,last=0,previous=new Map(),chosen,used=0
    const send=(fn,e)=>pending?pending.push([fn,e]):fn(e)
    const notify=e=>ctx.notify(e)
    const original=build(M,{...ctx,notify:e=>send(notify,e)},base,e=>send(record,e))
    return initial=>{
      chosen??=arm==='auto'?pick(table,initial.config):arm
      if(chosen==='keep'||used>=2||initial.round>20)return original(initial)
      const old=initial.round===last+1?previous:new Map()
      previous=prior(M,initial);last=initial.round
      if(last<3)return original(initial)
      pending=[]
      const turn=original(initial)
      let changed=false,next
      return {next(v=initial){
        if(changed){
          next??=base(v)
          return next.next(v)
        }
        pending??=[]
        const a=turn.next(v),calls=pending
        pending=null
        const change=propose(M,v,a,chosen,net,old)
        if(!change){
          for(const [f,e] of calls)f(e)
          return a
        }
        changed=true;used++
        const {action,...detail}=change
        const e={stage:'merlin-company',round:v.round,arm:chosen,proposed:a,...detail}
        record(e)
        notify({...e,action})
        return action
      }}
    }
  }
}
