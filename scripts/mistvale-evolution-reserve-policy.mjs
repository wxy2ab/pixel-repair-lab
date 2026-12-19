// Only supplement a completed turn. A declined proposal leaves the current
// cursor and all later turns untouched. An accepted order can be cancelled
// if the next board changes its legality, exposes danger or loses a unit.
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {reservePlan} from './mistvale-evolution-reserve-plan.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'

export function reserve(M,{fallback,notify},model,decide=()=>true){
  const monitor=watch(),history=[]
  let stopped=false,team=null,firstRound=null
  return live=>{
    const driver=fallback(live),{round,seat}=live
    if(stopped||round>24||firstRound!==null&&round-firstRound>=3||monitor.start(live)){
      stopped=true
      return driver
    }
    const field=sighting(M,live)
    history.push(field)
    if(history.length>3)history.shift()
    if(!field.units.some(u=>u.side===0&&u.type==='leader')){
      stopped=true
      return driver
    }
    let end=null,pending=null
    function finish(v){
      monitor.end(v)
      return end
    }
    return {next(v=live){
      if(end){
        if(pending){
          const action=pending
          pending=null
          if(allowed(M,v,action)){
            notify?.({round,action,partner:true})
            return action
          }
        }
        return finish(v)
      }
      const a=driver.next(v)
      if(stopped||!a)return a
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        stopped=true
        return a
      }
      if(a.kind!=='end')return a
      end=a
      if(round<2)return finish(v)
      const prediction=frontPredict(model,frontDesign(history,seat))
      const eta=prediction.zones[0].step
      if(prediction.chance<.5||eta<(team?2:3))return finish(v)
      const plan=reservePlan(M,v,prediction,team)
      if(!plan||!allowed(M,v,plan.actions[0]))return finish(v)
      const opening=!team
      if(opening){
        if(!decide(plan.x)){
          stopped=true
          return finish(v)
        }
        team=plan.actions.map(t=>t.id)
        firstRound=round
      }
      const [action,partner]=plan.actions
      pending=partner
      notify?.({round,action,opening,prediction,...plan})
      return action
    }}
  }
}
