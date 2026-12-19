// An ablation of "stay". Keep the newly placed pair together through
// fallback only while staging. Release on a real shot, lost HP, or risk.
// Movement points in the game itself are untouched.
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {protect} from './mistvale-evolution-duty-stay.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'

export function staging(M,v,order){
  if(!order?.completed||order.round!==v.round||!order.forecast)return false
  const s=M.v4Visible(v)
  const pair=s.units.filter(u=>!u.side&&u.hp>0&&(u.id===order.plan.gun||u.id===order.plan.guard))
  if(pair.length!==2||M.distance(...pair)!==1)return false
  if(pair.some(u=>u.hp<.6*M.stats(u).hp))return false
  for(const t of s.units){
    if(!t.side||t.hp<=0||t.z)continue
    const spec=M.stats(t)
    const skill=M.abilities(t).map(k=>M.skills[k]).filter(k=>k.kind==='attack'&&k.spCost<=M.skillPoints(t))
    const risk=Math.max(spec.reach,...skill.map(k=>k.reach))+(t.guard?0:spec.mp)
    if(pair.some(u=>M.distance(t,u)<=risk))return false
  }
  return true
}
export function precontact(M,ctx,model){
  const health=watch()
  let contact=false,order
  const notify=e=>{
    if(e.plan)order={round:e.round,plan:e.plan,forecast:!!e.forecast,completed:false}
    if(e.stage==='guard')order.completed=true
    ctx.notify?.(e)
  }
  function fallback(live){
    if(contact||!staging(M,live,order))return ctx.fallback(live)
    let active=true
    const driver=ctx.fallback(protect(M,live,order))
    return {next(v=live){
      if(active&&(contact||!staging(M,v,order)))active=false
      return driver.next(active?protect(M,v,order):v)
    }}
  }
  const play=firstDuty(M,{notify,fallback},model)
  return live=>{
    if(health.start(live))contact=true
    const driver=play(live)
    return {next(v=live){
      const a=driver.next(v)
      if(a?.kind==='attack'||a?.kind==='skill'&&M.skills[a.skill]?.kind==='attack')contact=true
      if(a?.kind==='end')health.end(v)
      return a
    }}
  }
}
