// One episode starts when both positions are reachable. Replan for up
// to four further turns. Original commands are never deleted or reordered.
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'

export function duty(M,{fallback,notify},model,decide=()=>true){
  const history=[],monitor=watch()
  let old=[],lastPair=null,first=null,closed=false,contact=false
  return live=>{
    const base=fallback(live),{round,seat}=live
    if(closed||(first!==null?round>=first+5:round>24))return base
    if(monitor.start(live))contact=true
    history.push(sighting(M,live))
    if(history.length>3)history.shift()
    let end=null,phase=0,plan=null,roles
    return {next(v=live){
      const finish=()=>{monitor.end(v);return end}
      function send(action,stage,detail={}){
        notify?.({round,action,stage,...detail})
        return action
      }
      if(!end){
        const a=base.next(v)
        if(a?.kind==='attack'||a?.kind==='skill'&&M.skills[a.skill]?.kind==='attack')contact=true
        if(a?.kind!=='end')return a
        end=a
        if(round<2)return finish()
        const forecast=!contact?frontPredict(model,frontDesign(history,seat)):null
        roles=roster(M,v,forecast,old)
        old=roles
        const approach=forecast&&forecast.chance>=.5&&forecast.zones[0].step>=(first===null?3:2)
        if(!approach&&!contact)return finish()
        if(!roles.some(t=>t.screen&&t.hpRatio>=.58))return finish()
        plan=linePlan(M,v,roles,approach?forecast:null,lastPair)
        if(!plan||!allowed(M,v,plan.actions[0]))return finish()
        const opening=first===null
        if(opening){
          const x={...plan.x,players:v.gold.length,round,fog:+!!v.fog,contact:+contact,
            chance:forecast?.chance??0,rank:forecast?.zones[0].score??0,
            army:roles.length,medics:roles.filter(t=>t.role==='medic').length,
            walls:roles.filter(t=>t.screen).length,city:+!!M.mapOf(v).rules.city}
          if(!decide(x)){closed=true;return finish()}
          first=round
        }
        lastPair={gun:plan.gun,guard:plan.guard}
        phase=plan.actions.length===2?1:2
        return send(plan.actions[0],phase===1?'rear':'guard',{opening,roles,plan,forecast})
      }
      if(!plan||!phase)return finish()
      if(phase===1){
        const shield=plan.actions[1]
        const gun=v.units.find(t=>!t.side&&t.id===plan.gun&&t.hp>0)
        if(!gun||M.distance(gun,plan.rear)!==0||!allowed(M,v,shield)){
          phase=0
          return finish()
        }
        phase=2
        return send(shield,'guard')
      }
      while(phase<6){
        const now=phase++
        if(now===2||now===3){
          const id=now===2?plan.gun:plan.guard
          const shot=lineStrike(M,v,plan,roles,id)
          if(shot){
            contact=true
            return send(shot.action,now===2?'fire':'counterpress',{shot})
          }
        }else{
          const support=followLine(M,v,plan,roles,now===4?'medic':'harrier')
          if(support&&allowed(M,v,support.action))return send(support.action,support.kind,{support})
        }
      }
      return finish()
    }}
  }
}
