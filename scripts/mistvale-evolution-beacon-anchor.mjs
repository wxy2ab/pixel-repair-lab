// An earlier intervention than escort. Preserve a just-established pair
// when a routine deployment pulls the guard onto a different approach.
// Only moves in quiet preparation are eligible. No fallback queue edits.
import {rally} from './mistvale-evolution-compass-muster.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {group,plans,exposure} from './mistvale-evolution-maneuver-policy.mjs'

export function linked(members,e){
  return [...members.values()].filter(t=>t.id!==e.action.id&&t.side!==e.side&&
    e.round>=t.round&&e.round-t.round<=2&&['archer','striker','medic','decoy'].includes(t.role))
}
export function holdLine(M,v,members,event){
  if(event.stage!=='deploy'||event.role!=='screen'||event.action.kind!=='move')return
  const assigned=linked(members,event)
  if(!assigned.length||local(M,v))return
  const team=group(M,v,plans.bait)
  if(!team)return
  const {action:a}=event,d=M.distance
  const guard=team.own.find(u=>u.id===a.id)
  const rest=team.roles.filter(t=>t.u!==guard&&t.role==='screen')
  const allies=assigned.flatMap(t=>{
    const u=team.own.find(x=>x.id===t.id)
    if(!u||d(u,guard)>3||d(u,a)<=2||d(u,a)<=d(u,guard))return []
    if(rest.some(b=>d(b.u,u)<=1))return []
    return [{...t,u}]
  })
  if(!guard||!allies.length)return
  const cells=landings(M,team.s,a.id,{root:true}).filter(t=>!t.special&&!t.hold&&!t.z)
  const prior=cells.find(p=>p.x===a.x&&p.y===a.y)
  if(!prior)return
  const tile=M.mapOf(team.s).tiles
  const grade=p=>{
    const terrain=M.groundPower({...guard,x:p.x,y:p.y},tile[p.y][p.x])
    const protect=allies.reduce((s,t)=>s+(d(t.u,p)<=1?4:d(t.u,p)===2?2:0)-
      .25*Math.max(0,d(t.meeting,p)-d(t.meeting,t.u)),0)
    return protect+.12*terrain-.16*p.cost-.6*exposure(M,team,p)
  }
  let best
  for(const p of cells){
    if(!allies.some(t=>d(p,t.u)<=1)||d(p,team.anchor)>8)continue
    if(exposure(M,team,p)>exposure(M,team,prior)+1)continue
    const gain=grade(p)-grade(prior)
    if(gain<2||best&&gain<=best.gain)continue
    best={prior:a,action:{...a,x:p.x,y:p.y},role:event.role,round:v.round,
      side:event.side,protect:allies.map(({id,side,u})=>({id,side,from:d(u,a),to:d(u,p)})),gain}
  }
  return best
}
export function anchor(M,ctx,intent,observe=()=>{}){
  const members=new Map()
  let event,edits=0
  const start=rally(M,{fallback:ctx.fallback,notify:e=>{event=e}},intent,t=>{
    members.set(t.action.id,{id:t.action.id,round:t.round,role:t.role,side:t.side,meeting:t.zone.meeting})
  })
  return live=>{
    const driver=start(live)
    return {next(v=live){
      event=null
      const a=driver.next(v)
      if(!event)return a
      if(event.action!==a)throw Error('Deployment has already changed')
      const move=edits<2&&holdLine(M,v,members,event)
      if(move){
        edits++
        observe(move)
        event={...event,stage:'anchor',action:move.action}
      }
      ctx.notify?.(event)
      return event.action
    }}
  }
}
