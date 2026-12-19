// Preserve a scarce screen across a turn boundary. Re-evaluate danger,
// nearby replacements and actual visible strikes on every activation.
import {heading} from './mistvale-evolution-sally-strike.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {blend} from './mistvale-evolution-cairn-blend.mjs'
export function allowance(M,b,roles,limit,spare){
  if(!b||!b.s.fog)return limit
  const {s,lord,friends,direct}=b
  const escorts=friends.filter(t=>M.distance(t,lord)<=2)
  const assigned=escorts.filter(t=>roles.get(t.id)===s.round-1)
  if(!assigned.length)return limit
  const candidates=heading(M,M.v7Context(s)).slice(0,3)
  const atRisk=assigned.some(t=>candidates.some(({u,t:target})=>u.id===t.id&&!target.lord))
  if(!atRisk)return limit
  const replacement=escorts.some(t=>!assigned.includes(t)&&
    (['line','armor'].includes(M.formation(t))||M.abilities(t).includes('ward')))
  if(spare&&!direct&&replacement)return Math.min(1,limit)
  // This is a cap on spending to chase an unconfirmed target. It does
  // not pin the unit to a tile or prevent an actual finishing strike.
  return 0
}
export function handoff(M,ctx,spec,record,base,m,recipe,spare=false){
  const roles=new Map(),attack={...recipe.attack}
  const wrapped={...ctx,notify:e=>{
    if(e.stage==='shelter'&&['screen','blessing'].includes(e.why))roles.set(e.action.id,e.round)
    ctx.notify(e)
  }}
  const turn=blend(M,wrapped,spec,record,base,m,{...recipe,attack})
  return live=>{
    if(live.round>=attack.start&&live.round<=14){
      attack.blind=allowance(M,situation(M,live),roles,recipe.attack.blind,spare)
      if(attack.blind!==recipe.attack.blind)record({stage:'handoff',round:live.round,blind:attack.blind})
    }
    return turn(live)
  }
}
