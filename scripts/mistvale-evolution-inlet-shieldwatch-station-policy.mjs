// Reserve a single defender's remaining movement in the planning view
// only. Attacks, skills, other units, command order and the actual public
// state are unchanged. All issued actions go through the original checker.
import {shieldwatch} from './mistvale-evolution-inlet-shieldwatch-policy.mjs'

export const methods=['station']
export function assigned(v,id){
  if(id===undefined)return v
  const u=v.units.find(u=>u.id===id&&!u.side&&u.hp>0)
  if(!u||!u.mp)return v
  return {...v,units:v.units.map(t=>t===u?{...t,mp:0}:t)}
}
export function station(M,ctx,base,record,player){
  let onDuty,closed=false
  const commander=shieldwatch(M,{...ctx,notify:event=>{
    if(event.stage==='shieldwatch'&&event.why==='close'&&event.action.kind==='move')onDuty=event.action.id
    ctx.notify(event)
  }},base,t=>{
    if(t.stage==='decision'){closed=true;onDuty=undefined}
    record(t)
  },player,'escort')
  return live=>{
    onDuty=undefined
    const turn=commander(live)
    let first=true
    return {next(v=live){
      const id=onDuty
      if(id!==undefined&&first){
        first=false
        record({stage:'station-start',id,round:v.round,mp:v.units.find(u=>u.id===id)?.mp})
      }
      const a=turn.next(assigned(v,id))
      if(id!==undefined){
        if(a.kind==='move'&&a.id===id&&!closed)throw Error('Reserved defender moved off station')
        const refill=a.kind==='use'&&(a.item==='tailwind'||a.id===id&&['elixir','hourglass'].includes(a.item))
        if(a.kind==='end'||refill||closed){
          record({stage:'station-finish',id,round:v.round,reason:closed?'first-kill':refill?'refill':'end'})
          onDuty=undefined
        }
      }
      return a
    }}
  }
}
