// Only the inherited planner's discretionary movement budget is reduced.
// Do not modify the live unit, legal movement lookup, inventory or combat.
// Ordinary attacks and support stay available. A new turn releases the post.
import {vigil} from './mistvale-evolution-vigil-policy.mjs'

export function posted(M,v,order){
  if(!order||v.seat!==order.seat||v.round!==order.round)return v
  const guard=v.units.find(u=>!u.side&&u.hp>0&&u.id===order.id)
  const lord=v.units.find(u=>!u.side&&u.hp>0&&u.type==='leader')
  if(!guard||!lord||guard.acted||!guard.mp||M.distance(lord,guard)!==1)return v
  // Preserve lazy properties without evaluating them. In particular, this
  // must not read the match seed or clone the engine's random stream.
  const props=Object.getOwnPropertyDescriptors(v)
  const units=v.units.map(u=>u===guard?{...u,mp:0}:u)
  props.units={value:units,writable:true,enumerable:true,configurable:true}
  return Object.create(Object.getPrototypeOf(v),props)
}

function invalid(M,v,a,order){
  if(!a)return true
  if(a.kind==='use'||a.kind==='equip'){
    const u=v.units.find(u=>u.id===a.id&&!u.side&&u.hp>0)
    return !u||!M.usable(v,u,a.item)
  }
  if(a.kind==='order')return !M.recipients(v,a.id,a.order).length
  if(a.kind==='skill'&&a.target===order.id)return !M.skillPreview(v,a.id,a.skill,a.target)
  return a.kind==='move'&&a.id===order.id&&posted(M,v,order)!==v
}

export function remain(M,live,order,fallback){
  const initial=posted(M,live,order)
  if(initial===live)return fallback(live)
  let driver=fallback(initial),released=false
  return {next(v=live){
    if(released)return driver.next(v)
    const action=driver.next(posted(M,v,order))
    if(!invalid(M,v,action,order))return action
    // A full refill can make another refill illegal. An inherited planner
    // can also consult the engine's actual move menu. Discard that queue
    // and decide again from the untouched board, at most once per turn.
    released=true
    driver=fallback(v)
    return driver.next(v)
  }}
}

export function hold(M,ctx){
  let order,current
  const start=vigil(M,{
    notify:e=>{
      if(e.stage==='escort')order={id:e.action.id,round:e.round,seat:current}
      ctx.notify?.(e)
    },
    fallback:v=>remain(M,v,order,ctx.fallback)
  })
  return live=>{
    current=live.seat
    order=null
    return start(live)
  }
}
