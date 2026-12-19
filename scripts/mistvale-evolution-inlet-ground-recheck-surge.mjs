// Save a command cycle, then compare issuing Surge before dispersal
// against retaining the same points for the first confirmed firing lane.
import {batch} from './mistvale-evolution-inlet-ground-recheck-play.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export function reserve(v){
  if(!v.commands?.[0]||v.commands[0].used)return v
  const commands=v.commands.slice()
  commands[0]={...commands[0],used:true}
  return {...v,commands}
}
export function company(P,b){
  if(!b)return
  const {lord,friends,foes,s}=b,points=s.commands?.[0]
  if(!points||points.used||points.points<P.commandTypes.charge.cost)return
  const targets=foes.filter(f=>f.u.type==='leader')
  const goal=targets.sort((a,c)=>P.distance(lord,a.u)-P.distance(lord,c.u))[0]?.u
  if(!goal)return
  let best
  for(const u of [lord,...friends]){
    const members=P.recipients(s,u.id,'charge').filter(f=>f!==lord&&f.type!=='leader'&&
      !f.guard&&!f.transport&&!f.acted&&f.hp>0&&f.mp>0&&!f.z)
    let score=0
    for(const f of members){
      const r=P.stats(f)
      const gap=P.distance(f,goal)-r.reach
      const moves=Math.max(0,gap-f.mp)/Math.max(1,r.mp)
      // Price the +2 bonus for every strike a member might actually deliver.
      const strikes=Math.max(0,...r.attacks.map(a=>a.strikes))
      score+=2*strikes*(r.reach>=2?1.2:1)/(1+moves*moves)
    }
    if(members.length>=2&&score>0&&(!best||score>best.score))
      best={score,ids:members.map(t=>t.id),action:{kind:'order',id:u.id,order:'charge'}}
  }
  return best
}
export function offers(players){
  const q=players===3?{at:6,hold:3,axis:0}:{at:7,axis:1}
  return [{...q,when:'formation'},{...q,when:'lane'},
    {...q,when:'formation',axis:-1},{...q,when:'lane',axis:-1},
    {...q,when:'formation',size:7},{...q,when:'formation',at:q.at-1},
    {...q,when:'lane',size:7},{...q,when:'formation',at:q.at+1}]
}
export function drive(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const defend=q.hold?hold({until:q.hold,radius:3,hire:'defend'})(M,ctx,base,record):base
    const attack=wings(M,ctx,base,{start:q.at,fire:q.at,axis:q.axis,size:q.size??5,wind:true})
    return view=>{
      if(view.round<q.at-1)return defend(view)
      if(view.round===q.at-1){
        record({stage:'reserve',round:view.round,ready:true})
        const d=defend(reserve(view))
        return {next(v=view){return d.next(reserve(v))}}
      }
      const surge=q.when==='formation'&&company(P,situation(P,view))
      record({stage:'launch',round:view.round,formation:surge?.ids??[],points:view.commands?.[0]?.points??0})
      if(!surge)return attack(view)
      let issued=false,driver
      return {next(v=view){
        if(!issued){
          issued=true
          ctx.notify({stage:'formation',round:v.round,...surge})
          return surge.action
        }
        driver??=attack(v)
        return driver.next(v)
      }}
    }
  }
}
export const opts={title:'surge',drive,offers,script:'mistvale-evolution-inlet-ground-recheck-surge.mjs'}
if(import.meta.main)batch(opts)
