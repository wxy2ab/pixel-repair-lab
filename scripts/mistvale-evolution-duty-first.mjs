// The first variant preserves the role assignments, pair ranking, health
// monitor and command budget. Construct the normal driver only after the
// formation finishes, so it sees the true board, movement points and HP.
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'

export function firstDuty(M,{fallback,notify},model,mode='first',decide=()=>true){
  let old=[],lastPair=null,start=null,contact=false,stop=false
  const monitor=watch(),history=[]
  return live=>{
    const {round,seat}=live
    if(stop||(start===null?round>24:round>=start+5))return fallback(live)
    if(monitor.start(live))contact=true
    const field=sighting(M,live)
    history.push(field)
    if(history.length>3)history.shift()
    const forecast=contact||round<2?null:frontPredict(model,frontDesign(history,seat))
    const approach=mode==='first'&&forecast&&forecast.chance>=.5&&forecast.zones[0].step>=(start===null?3:2)
    const roles=roster(M,live,forecast,old)
    old=roles
    const nearby=field.units.some(t=>t.side&&field.units.some(u=>!u.side&&u.type!=='leader'&&
      M.distance(u,t)<=Math.max(u.mp+u.reach,t.reach)))
    const can=round>=2&&(approach||nearby&&(mode==='close'||contact))&&
      roles.some(t=>t.screen&&t.hpRatio>=.58)
    let plan=can?linePlan(M,live,roles,approach?forecast:null,lastPair):null
    if(plan&&!allowed(M,live,plan.actions[0]))plan=null
    const opening=start===null
    let x
    if(plan){
      x={...plan.x,players:field.players,round,fog:field.fog,contact:+contact,
        chance:forecast?.chance??0,rank:forecast?.zones[0].score??0,city:field.city,
        army:roles.length,medics:roles.filter(t=>t.role==='medic').length,
        walls:roles.filter(t=>t.screen).length}
      if(opening&&!decide(x)){stop=true;return fallback(live)}
      start??=round
      lastPair={gun:plan.gun,guard:plan.guard}
    }
    let driver,cursor=0
    const stages=plan?[...plan.actions.map((a,i)=>a.id===plan.gun?'rear':'guard'),
      'fire','counterpress','medic','harrier']:[]
    return {next(v=live){
      while(cursor<stages.length){
        const i=cursor++,stage=stages[i]
        let action,extra={}
        if(i<plan.actions.length){
          action=plan.actions[i]
          if(i===0)extra={plan,roles,forecast,opening,x}
          if(!allowed(M,v,action)||i>0&&!v.units.some(t=>!t.side&&t.hp>0&&
              t.id===plan.gun&&M.distance(t,plan.rear)===0)){
            cursor=stages.length
            break
          }
        }else if(stage==='fire'||stage==='counterpress'){
          const shot=lineStrike(M,v,plan,roles,stage==='fire'?plan.gun:plan.guard)
          if(!shot)continue
          contact=true
          action=shot.action
          extra={shot}
        }else{
          const support=followLine(M,v,plan,roles,stage)
          if(!support||!allowed(M,v,support.action))continue
          action=support.action
          extra={support}
        }
        notify?.({round,action,stage,...extra})
        return action
      }
      driver??=fallback(v)
      const a=driver.next(v)
      if(a?.kind==='attack'||a?.kind==='skill'&&M.skills[a.skill]?.kind==='attack')contact=true
      if(a?.kind==='end')monitor.end(v)
      return a
    }}
  }
}
