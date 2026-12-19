// One actual economic decision. Until the first R5 hall order, both
// drivers issue the original moves. After changing it, re-plan from the
// spent resources. Future hero and building purchases are still legal.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'

export function pivot(round,a){
  return round===5&&a?.kind==='economy'&&a.op==='build'&&a.type==='hall'
}
export function posture(teams){
  const top=teams[0]
  if(!top)return 'unknown'
  if(top.press>=.5||teams.reduce((n,t)=>n+t.press,0)>=.65)return 'pressure'
  if(top.elsewhere>top.press&&top.elsewhere>=.25)return 'diversion'
  if(top.press>=.2||top.probe>=.2)return 'probe'
  return 'uncertain'
}
export function offer(M,live,history,intent){
  // Only use an immediate recruit. Never skip a preparatory order in
  // battery or preselect from an unrevealed variant of a unit.
  const action=M.v138Execute(live,{next:()=>null},'battery').next(live)
  if(action?.kind!=='recruit')return null
  const s=M.v4Visible(live),t=M.stats(M.twilightUnit(s,{type:action.type,side:0}))
  if(t.reach<3||t.cost>s.gold[0])throw Error('Bad ranged recruit')
  const teams=intentions(intent,history)
  const q=history.at(-1).units.filter(u=>!u.side)
  const x={players:s.gold.length,gold:s.gold[0],cost:t.cost,reach:t.reach,army:q.length,
    front:q.filter(u=>u.role==='armor'||u.role==='line').length,range:q.filter(u=>u.reach>=3).length,
    press:teams[0]?.press??0,posture:posture(teams)}
  return {action,x}
}
export function levy(M,ctx,intent,notify=()=>{},approve=()=>true){
  const history=[],base=staged(M,ctx,intent,'both')
  let seen=false
  return live=>{
    if(live.round>=3&&live.round<=5)history.push(sighting(M,live))
    const driver=base(live)
    if(live.round!==5)return driver
    let restart=false,rest
    return {next(v=live){
      if(restart){
        rest??=ctx.fallback(v)
        return rest.next(v)
      }
      const original=driver.next(v)
      if(seen||!pivot(v.round,original))return original
      seen=true
      const proposal=offer(M,v,history,intent)
      if(!proposal||!approve(proposal.x))return original
      const {action,x}=proposal
      restart=true
      notify({round:v.round,original,action,x})
      return action
    }}
  }
}
