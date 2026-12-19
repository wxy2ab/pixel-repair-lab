// Try to win the tempo race when the risk model predicts a mass refill.
// March in waves. A unit that is already able to shoot does not consume
// another movement slot. All real shots are rechecked on the public board.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges,provision} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {react,commit} from './mistvale-evolution-inlet-outlook-guard.mjs'
import {tactics} from './mistvale-evolution-inlet-outlook-policy.mjs'

export const rushes=['together','sprint']
export const arms=[...tactics,...rushes]
const active=u=>u.hp>0&&!u.acted&&!u.z&&!u.guard&&!u.transport
const commander=b=>b.foes.find(t=>t.u.type==='leader')?.u
const power=r=>Math.max(0,...r.attacks.map(w=>w.strikes*w.damage))
function rank(P,b,t){
  const n=(b.s.bag.tailwind??0)+1
  return b.friends.filter(active).map(u=>{
    const r=P.stats(u),gap=P.distance(u,t)-r.reach
    const slack=u.mp+n*r.mp-gap
    const utility=power(r)+4*r.reach+2*Math.min(8,slack)
    return {u,r,utility,slack}
  }).filter(t=>t.slack>=0).sort((a,b)=>b.utility-a.utility)
}
// Value the benefit of the formation order while the group is adjacent.
// The extra refill used for ranking is optimistic, never issued directly.
export function rally(P,s,group,kind){
  const c=s.commands?.[0]
  if(!c||c.used||c.points<P.commandTypes[kind].cost)return
  let best
  for(const {u} of group){
    const ids=new Set(P.recipients(s,u.id,kind).map(t=>t.id))
    const friends=group.filter(t=>ids.has(t.u.id))
    if(friends.length<2)continue
    const value=friends.reduce((n,t)=>n+Math.max(...t.r.attacks.map(a=>a.strikes))+
      (kind==='march'?Math.max(0,5-t.slack):t.utility/20),0)
    if(!best||value>best.value)best={value,action:{kind:'order',order:kind,id:u.id}}
  }
  return best?.action
}
function advance(P,v,s,u,t){
  const d=P.distance,r=P.stats(u),start=d(u,t)
  if(!u.mp||start<=1)return
  let best
  for(const p of P.moves(v,u.id,false)){
    if(p.z||!p.path?.length||p.cost>u.mp||d(p,t)>=start)continue
    const known=!s.fog||P.explored(s,p)
    if(known&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
    const score=10*d(p,t)+p.cost*.15+Math.max(0,r.reach-d(p,t))
    if(!best||score<best.score)best={score,p}
  }
  if(best)return P.v11Orders.move(u,best.p)
}
function turn(P,ctx,base,record,mode,view){
  let supply=0,launched=false,boost=false,count=0,driver
  const moved=new Set()
  function propose(v){
    const b=situation(P,v)
    if(!b)return
    const {s,lord}=b,t=commander(b),goal=t??P.mapOf(s).spawns.find(t=>t.side&&t.type==='leader')
    if(!goal)return
    const group=rank(P,b,goal).slice(0,9)
    if(!launched){
      if(group.length<2||!s.bag.tailwind&&!provision(P,s,'tailwind'))return
      launched=true
      const a=rally(P,s,group,mode==='together'?'charge':'march')
      if(a)return {step:a.order,action:a}
    }
    if(t){
      const value=e=>e.dealt+45*e.kill-.15*e.taken-3*e.loss+.25*Number(e.p.hold)
      const edge=liveEdges(P,v,b,t).sort((a,b)=>value(b)-value(a))[0]
      if(edge){
        const u=s.units.find(a=>a.id===edge.id),pool=s.commands?.[0]
        if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
          return {step:'charge',action:{kind:'order',order:'charge',id:u.id}}
        if(!edge.p.hold)return {step:'close',action:P.v11Orders.move(u,edge.p)}
        if(!boost&&!s.bag.tailwind){
          boost=true
          const a=P.v11Orders.lesson(s,u,'flurry')
          if(a?.op==='train')return {step:'flurry',action:a}
        }
        return {step:'hit',action:{kind:'attack',id:u.id,target:t.id,attack:edge.attack}}
      }
    }
    for(const {u} of group){
      if(moved.has(u.id))continue
      moved.add(u.id)
      const a=advance(P,v,s,u,goal)
      if(a)return {step:'advance',action:a}
    }
    if(supply>=5||!group.some(t=>t.u.mp<t.r.mp))return
    if(P.usable(s,lord,'tailwind')){
      supply++;moved.clear()
      return {step:'refill',action:P.v11Orders.item(lord,'tailwind')}
    }
    const next=provision(P,s,'tailwind')
    if(next?.length)return {step:'supply',action:next[0]}
  }
  return {next(v=view){
    if(!driver&&count++<80){
      const q=propose(v)
      if(q){ctx.notify({stage:'outlook',round:v.round,...q});return q.action}
      record({stage:'rally-done',mode,round:v.round,supply,launched})
    }
    driver??=base(v)
    return driver.next(v)
  }}
}
export function response(model,mode){
  if(tactics.includes(mode))return react(model,mode)
  if(!rushes.includes(mode))throw Error('Unsupported intervention')
  return (M,ctx,base,record)=>commit(M,ctx,base,record,(M,c,driver,record)=>{
    const P=masked(visible(M))
    return v=>{
      const x=scan(M,v)
      if(!x)return driver(v)
      const risk=advice(model,x)
      if(!risk.alert)return driver(v)
      record({stage:'warning',round:v.round,tactic:mode,scores:risk.scores,x})
      return turn(P,c,driver,record,mode,v)
    }
  })
}
