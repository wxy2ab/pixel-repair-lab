// The present transfer is restricted to fully public multiplayer games.
// Reconsider the second attack when the number of opposing leaders falls.
import {batch} from './mistvale-evolution-inlet-ground-recheck-play.mjs'
import {drive as first} from './mistvale-evolution-inlet-ground-recheck-surge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export function second(b,previous){
  if(!b||b.s.fog||previous<2)return
  const goals=b.foes.filter(t=>t.u.type==='leader')
  if(goals.length===1)return goals[0].u
}
export function offers(players){
  if(players!==3)return []
  return ['stage','recover','stage','pause','stage','recover','pause','stage'].map((mode,j)=>({
    mode,hold:3,at:6,when:'formation',axis:[0,0,-1,0,1,-1,1,0][j],line:j===7?10:5,
    group:j===7?7:5}))
}
function position(P,ctx,view,q){
  const moved=new Set()
  let rested=false
  return {next(v=view){
    const b=situation(P,v),goal=second(b,2)
    if(!goal)return {kind:'end'}
    const {s,lord,friends}=b,c=P.v7Context(s)
    const order=(step,action)=>{
      ctx.notify({stage:'regroup',step,action,round:v.round})
      return action
    }
    const {item,craft}=P.v11Orders
    if(!rested&&lord.hp<P.stats(lord).hp*.7){
      if(P.usable(s,lord,'potion')){
        rested=true
        return order('heal',item(lord,'potion'))
      }
      const buy=!s.bag.potion&&craft(s,'potion')
      if(buy)return order('buy',buy)
    }
    const pool=s.commands?.[0]
    if(pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
      return order('ward',{kind:'order',id:lord.id,order:'ward'})
    if(q.mode==='stage')for(const f of friends){
      if(!f.mp||f.acted||moved.has(f.id))continue
      moved.add(f.id)
      const a=approach(P,v,c,f,goal,q.line,q.axis)
      if(a)return order('stage',a)
    }
    return {kind:'end'}
  }}
}
export function drive(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),opening=first(q)(M,ctx,base,record)
    let previous=0,follow
    return view=>{
      if(follow)return follow(view)
      const b=situation(P,view),t=second(b,previous)
      previous=Math.max(previous,b?.foes.filter(t=>t.u.type==='leader').length??0)
      if(!t)return opening(view)
      const start=view.round+1
      follow=wings(M,ctx,base,{start,fire:start,axis:q.axis,size:q.group,wind:true})
      record({stage:'regroup',round:view.round,mode:q.mode,friends:b.friends.length,hp:b.lord.hp,goal:t.id})
      return q.mode==='recover'?base(view):position(P,ctx,view,q)
    }
  }
}
export const opts={title:'next',drive,offers,script:'mistvale-evolution-inlet-ground-recheck-next.mjs'}
if(import.meta.main)batch(opts)
