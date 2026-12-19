// The original pivot executes normally. Only discretionary movement in
// the rest of this turn sees a different view. Never change live MP.
import {pilot} from './mistvale-evolution-pressure-policy.mjs'

export function reserve(live,order){
  if(!order||live.round!==order.round||live.side!==0)return live
  const unit=live.units.find(t=>t.id===order.id&&!t.side&&t.hp>0)
  if(!unit?.mp)return live
  return {...live,units:live.units.map(t=>t===unit?{...t,mp:0}:t)}
}
export function accepts(M,live,action,id){
  if(!action)return false
  // Elixirs and area refills can appear usable solely because MP was
  // hidden in the planning view, even when aimed at another ally.
  if(action.kind==='use'){
    const who=live.units.find(t=>t.id===action.id&&t.hp>0&&!t.side)
    return !!who&&M.usable(live,who,action.item)
  }
  if(action.id!==id)return true
  if(action.kind==='move')return false
  if(action.kind==='attack')return !!M.preview(live,id,action.target,action.attack)
  if(action.kind==='skill')return M.skillTargets(live,id,action.skill).includes(action.target)
  return true
}
export function following(M,ctx,order,v,log){
  let driver=ctx.fallback(reserve(v,order)),released=false
  return {next(s=v){
    if(released)return driver.next(s)
    const view=reserve(s,order),a=driver.next(view)
    if(view!==s)log.planning++
    // Recheck the selected unit's orders on the unmodified position.
    // The engine still validates every order including all other units.
    if(accepts(M,s,a,order.id))return a
    released=true
    log.released.push({round:s.round,action:a??null})
    driver=ctx.fallback(s)
    return driver.next(s)
  }}
}
export function hold(M,ctx,model,log){
  let order
  const notify=e=>{
    order={round:e.round,id:e.action.id}
    ctx.notify(e)
  }
  const fallback=v=>order?.round===v.round?following(M,ctx,order,v,log):ctx.fallback(v)
  return pilot(M,{...ctx,notify,fallback},model)
}
