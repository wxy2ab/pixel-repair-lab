// Change a legal destination, not the soldier, resources, turn order or
// attack rights. The original controller still owns every contact turn.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {predict} from './mistvale-evolution-compass-zones.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {group,plans,exposure} from './mistvale-evolution-maneuver-policy.mjs'

export function focus(teams){
  const order=teams.map(t=>({...t,weight:t.press+.3*t.probe}))
    .sort((a,b)=>b.weight-a.weight)
  if(!order.length)return null
  const [first,second]=order
  // Keep the uncommitted mass at home. A feint is not a second army.
  const split=second&&second.weight>=.12&&second.weight>=.5*first.weight
  const direct=first.press>=.35&&!split&&first.press>first.elsewhere
  return {first,other:split?second:null,mode:direct?'intercept':'reserve'}
}
export function alternatives(M,v,e,teams){
  if(e.stage!=='deploy'||e.role==='lord'||e.action.kind!=='move')return
  const f=focus(teams)
  if(!f||local(M,v))return
  const team=group(M,v,plans.bait),unit=team?.own.find(t=>t.id===e.action.id)
  if(!unit||unit.acted||!unit.mp||unit.z)return
  const s=team.s,d=M.distance,frame=sighting(M,v),actor=frame.units.find(t=>t.id===unit.id)
  if(!actor)return
  const primary=predict(M,frame,[f.first])
  const other=f.other?predict(M,frame,[f.other]).meeting:primary.home
  const front=primary.meeting,home=primary.home
  if(d(front,home)<3)return
  const rear=['medic','striker','archer'].includes(e.role)
  const stand=rear?Math.min(3,Math.max(2,actor.reach-1)):e.role==='decoy'?1:0
  const allies=team.roles.filter(t=>t.u.id!==unit.id&&t.role!=='lord')
  const risk=exposure(M,team,e.action),moves=[]
  for(const p of landings(M,s,unit.id,{root:true})){
    if(p.special||p.z||p.hold||d(team.anchor,p)>(rear?6:8))continue
    const tile=frame.tiles[p.y]?.[p.x]
    if(!tile||'mw?'.includes(tile))continue
    const danger=exposure(M,team,p)
    if(danger>risk+(e.role==='screen'?1:0))continue
    const near=allies.filter(t=>d(t.u,p)<=3)
    if(!near.length&&e.role!=='decoy')continue
    const protectedBy=near.some(t=>t.role==='screen'&&d(t.u,front)<d(p,front))
    const buddy=near.some(t=>t.role==='medic'&&d(p,t.u)<=2)
    const at={...unit,x:p.x,y:p.y}
    const cover=.14*M.groundPower(at,tile)+.07*M.evasion(s,at)
    const support=(rear?2.4*protectedBy:e.role==='screen'?2*buddy:0)+.45*Math.min(3,near.length)
    const value=cover+support-.18*p.cost-.6*danger
    // Compare time to be in supporting range along each public corridor.
    // Forecast at most four more moves. The first move alone is committed.
    const field=travel(frame,{...actor,x:p.x,y:p.y})
    const eta=q=>Math.min(4,Math.max(0,field.at(q)-stand)/Math.max(1,actor.mp))
    const a=eta(front),b=eta(other),h=eta(home)
    const intercept=value-3*a-.7*Math.abs(d(front,p)-stand)
    const reserve=value-3*Math.max(a,b)-1.1*h-.55*Math.abs(d(home,p)-(rear?3:4))
    moves.push({x:p.x,y:p.y,a,b,h,cover,support,intercept,reserve})
  }
  const old=moves.find(p=>d(e.action,p)===0)
  if(!old)return
  const choice={}
  for(const k of ['intercept','reserve']){
    const best=moves.slice().sort((a,b)=>b[k]-a[k])[0]
    choice[k]=best[k]>old[k]+.35?best:old
  }
  if(d(choice.reserve,choice.intercept)===0)return
  return {round:v.round,role:e.role,prior:e.action,old,choice,mode:f.mode,press:f.first.press,
    probe:f.first.probe,elsewhere:f.first.elsewhere,split:!!f.other,front,other}
}
export function reserveDriver(M,ctx,intent,rule,observe){
  const log=[]
  let event,done=false
  const base=staged(M,{fallback:ctx.fallback,notify:t=>{event=t}},intent,'both',log)
  return live=>{
    const driver=base(live)
    return {next(v=live){
      event=null
      const action=driver.next(v)
      if(!event)return action
      if(event.action!==action)throw Error('Mismatched order')
      if(!done&&event.stage==='deploy'){
        const row=log.at(-1)
        if(row.round!==v.round||row.contact)throw Error('Expected deployment turn')
        const offer=alternatives(M,v,event,row.teams)
        if(offer){
          done=true
          const mode=rule==='intent'?offer.mode:rule
          const p=offer.choice[mode],selected={...action,x:p.x,y:p.y}
          observe({...offer,selected,mode})
          ctx.notify?.({...event,action:selected,stage:mode})
          return selected
        }
      }
      ctx.notify?.(event)
      return action
    }}
  }
}
