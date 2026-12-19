// Hold the completed pair through this friendly turn only. The engine
// never loses MP. Only the inherited planner's discretionary movement
// budget for these two units is zero. Shooting and healing remain legal.
import {firstDuty} from './mistvale-evolution-duty-first.mjs'

export function protect(M,v,order){
  if(!order||order.round!==v.round||!order.completed)return v
  const {gun,guard}=order.plan
  const rear=v.units.find(u=>u.id===gun&&!u.side&&u.hp>0)
  const wall=v.units.find(u=>u.id===guard&&!u.side&&u.hp>0)
  if(!wall||!rear||M.distance(wall,rear)!==1||!wall.mp&&!rear.mp)return v
  const units=v.units.map(u=>u===rear||u===wall?{...u,mp:0}:u)
  return {...v,units}
}
export function stay(M,ctx,model){
  let order
  const notify=e=>{
    if(e.plan)order={plan:e.plan,round:e.round,completed:false}
    if(e.stage==='guard')order.completed=true
    ctx.notify?.(e)
  }
  const fallback=live=>{
    const view=protect(M,live,order)
    if(view===live&&(!order||order.round!==live.round||!order.completed))return ctx.fallback(live)
    const driver=ctx.fallback(view)
    return {next(v=live){return driver.next(protect(M,v,order))}}
  }
  return firstDuty(M,{...ctx,fallback,notify},model)
}
