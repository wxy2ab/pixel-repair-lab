// Let the unmodified planner act normally until it would undo its new
// formation. Reserve just the guard's remaining movement for this turn.
import {driver} from './mistvale-evolution-inlet-lance-merlin-company.mjs'
export function reserve(v,id){
  const units=v.units.map(u=>u.id===id&&!u.side&&u.mp?{...u,mp:0}:u)
  const fields=Object.getOwnPropertyDescriptors(v)
  fields.units={value:units,enumerable:true,writable:true,configurable:true}
  return Object.create(Object.getPrototypeOf(v),fields)
}
export function protect(M,v,a){
  // The real board can be fully replenished even if the overlay isn't.
  if(a?.kind==='use'&&['elixir','tailwind'].includes(a.item)){
    const u=v.units.find(u=>!u.side&&u.id===a.id)
    return !!u&&M.usable(v,u,a.item)
  }
  if(a?.kind==='order'&&a.order==='march')return !!M.recipients(v,a.id,a.order).length
  return true
}
export function hold(build,{net},propose){
  return (M,ctx,base,record=()=>{})=>{
    let held
    const start=driver(build,{arm:'shield',net},propose)(M,{...ctx,notify:e=>{
      if(e.stage==='merlin-company'&&e.kind==='shield')held=e.action.id
      ctx.notify(e)
    }},base,record)
    return v=>{
      held=undefined
      const turn=start(v)
      let reserved,unlocked
      return {next(live=v){
        if(unlocked)return unlocked.next(live)
        let prior
        if(!reserved){
          // The insertion itself notifies us inside next(). Only an
          // assignment already in force can veto this command.
          const assigned=held
          prior=turn.next(live)
          if(assigned===undefined||prior?.kind!=='move'||prior.id!==assigned)return prior
        }
        const local=reserve(live,held)
        reserved??=base(local)
        let action=reserved.next(local)
        if(!protect(M,live,action)||action?.kind==='move'&&action.id===held){
          unlocked=base(live)
          action=unlocked.next(live)
        }
        if(prior){
          const e={stage:'merlin-hold',round:live.round,held,proposed:prior,unlocked:!!unlocked}
          record(e);ctx.notify({...e,action})
        }
        return action
      }}
    }
  }
}
