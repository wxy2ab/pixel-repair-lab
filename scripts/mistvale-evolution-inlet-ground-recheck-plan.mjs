import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

// Rank the chance of reaching the opposing commander after one refresh.
// Re-evaluate from today's visible army. No input is a replay or map id.
export function window(P,b){
  if(!b)return {safe:false,shooters:0,pairs:0}
  const {s,friends,foes,lord}=b,targets=foes.filter(t=>t.u.type==='leader')
  const groups=targets.map(({u:t})=>friends.filter(u=>{
    if(u.acted||u.guard||u.mp<=0)return false
    const r=P.stats(u)
    return r.reach>=2&&P.distance(u,t)<=u.mp+r.mp+r.reach
  }).length)
  return {safe:!!lord.gear&&!!lord.training?.attribute,shooters:Math.max(0,...groups),
    pairs:groups.filter(t=>t>=2).length,refill:!!(s.bag?.elixir||P.v11Orders.craft(s,'elixir'))}
}
export function menu(players){
  return players===3?[
    {kind:'rider',trigger:'protected',at:6},
    {kind:'team',trigger:'fixed',at:6,axis:1},
    {kind:'bow',trigger:'fixed',at:5},
    {kind:'team',trigger:'fixed',at:5,axis:-1,guard:true},
    {kind:'rider',trigger:'fixed',at:6,hold:2},
    {kind:'team',trigger:'fixed',at:6,axis:0,hold:3}
  ]:[
    {kind:'rider',trigger:'fixed',at:6},
    {kind:'team',trigger:'fixed',at:7,axis:1},
    {kind:'team',trigger:'fixed',at:8,axis:-1,guard:true}
  ]
}
export function controller(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const defend=q.hold?hold(q.hold===2?{until:2,radius:0}:{until:3,radius:3,hire:'defend'})(M,ctx,base,record):base
    let launch
    return v=>{
      if(launch)return launch(v)
      const x=window(P,situation(P,v))
      const ready=q.trigger==='protected'?x.safe&&x.shooters>0&&x.refill:v.round>=q.at
      record({stage:'window',round:v.round,x,ready:!!ready})
      if(!ready)return defend(v)
      launch=q.kind==='team'?wings(M,ctx,base,{start:v.round,fire:v.round,axis:q.axis,guard:!!q.guard,size:5,wind:true}):
        rush(M,ctx,base,{kind:q.kind,at:v.round,save:0})
      return launch(v)
    }
  }
}
