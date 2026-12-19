// When the armies are separated by water and the regular policy spends one
// flask every turn, save enough to cross as a group. Full visibility only.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges,provision} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {team} from './mistvale-evolution-inlet-ground-intercept-team.mjs'
import {notice,shelter} from './mistvale-evolution-inlet-keepguard-policy.mjs'

const key=p=>p.x+','+p.y
const able=u=>!u.acted&&u.hp>0&&!u.guard&&!u.transport&&!u.z
const reserve=v=>{
  if(!v.bag.tailwind)return v
  const bag={...v.bag}
  delete bag.tailwind
  return {...v,bag}
}
export function paths(P,s,u,target){
  if(s.fog)throw Error('Full map visibility required')
  const map=P.mapOf(s),reach=P.stats(u).reach,targets=[]
  const enemies=new Set(s.units.filter(t=>t.side&&t.hp>0&&!t.z).map(key))
  // Exclude hostile units but allow our own column to vacate the bridge.
  // Every actual step still has to appear in this actor's current menu.
  for(let y=Math.max(0,target.y-reach);y<=Math.min(map.h-1,target.y+reach);y++)
    for(let x=Math.max(0,target.x-reach);x<=Math.min(map.w-1,target.x+reach);x++){
      const p={x,y,z:0}
      if(enemies.has(key(p))||P.distance(p,target)>reach||!P.canStand(s,p,u))continue
      if(!P.sight(s,p,target,map.tiles)||P.defensePreview?.(s,u,p))continue
      targets.push(p)
    }
  return P.routes(s,u,targets,false,p=>!p.z&&!enemies.has(key(p)))
}
function march(P,v,b,t,st){
  const {s,lord}=b
  const merit=e=>e.dealt+35*e.kill-.12*e.taken-3*e.loss+.5*Number(e.p.hold)
  const edge=liveEdges(P,v,b,t).sort((a,b)=>merit(b)-merit(a))[0]
  if(edge){
    const u=s.units.find(a=>a.id===edge.id),pool=s.commands?.[0]
    if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
      return {step:'charge',action:{kind:'order',order:'charge',id:u.id}}
    if(!edge.p.hold)return {step:'land',action:P.v11Orders.move(u,edge.p)}
    const a=P.v11Orders.lesson(s,u,'flurry')
    if(a?.op==='train')return {step:'train',action:a}
    return {step:'hit',action:{kind:'attack',id:u.id,target:t.id,attack:edge.attack}}
  }
  const candidates=b.friends.filter(u=>able(u)&&u.mp&&!st.spent.has(u.id))
  function rank(u){
    const r=P.stats(u)
    return (st.lead==='bows'?6*r.reach:3*r.mp)-P.distance(t,u)
  }
  for(const u of candidates.sort((a,b)=>rank(b)-rank(a))){
    st.spent.add(u.id)
    const field=paths(P,s,u,t),cost=p=>field.get(key(p))?.cost??Infinity
    const origin=cost(u)
    const moves=P.moves(v,u.id,true).filter(p=>!p.z&&p.path?.length&&p.cost<=u.mp&&
      cost(p)<origin&&!P.wildAt?.(s,p)&&!P.defensePreview?.(s,u,p))
    const best=moves.sort((a,b)=>cost(a)-cost(b)||P.distance(a,t)-P.distance(b,t))[0]
    if(best)return {step:'cross',from:origin,left:cost(best),action:P.v11Orders.move(u,best)}
  }
  if(P.usable(s,lord,'tailwind')&&b.friends.some(u=>able(u)&&u.mp<P.stats(u).mp)){
    st.spent.clear()
    return {step:'refill',action:P.v11Orders.item(lord,'tailwind')}
  }
}
export function bridge(q,{depth,lead,freeze=false}){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),normal=team(q)(M,ctx,base,record)
    let launched=false
    return view=>{
      if(view.fog||view.round<5||view.round>12||launched)return normal(view)
      let driver,end,waiting=false,gate=false,moved=false,n=0
      const st={spent:new Set(),lead}
      const hidden=v=>{
        const bag=reserve(v)
        if(!freeze||!bag.round||!v.bag.tailwind)return bag
        return {...bag,units:bag.units.map(u=>!u.side&&u.type!=='leader'?{...u,mp:0}:u)}
      }
      function step(v){
        const b=situation(P,v),t=b?.foes.find(f=>f.u.type==='leader')?.u
        if(!t)return
        const s=b.s,stock=s.bag.tailwind??0
        if(!gate){
          const supply=stock<depth&&provision(P,s,'tailwind')
          if(supply?.length)return {step:'stock',action:supply[0]}
          gate=true
          waiting=stock<depth
          if(!waiting){
            launched=true
            record({stage:'launch',round:v.round,stock})
          }
        }
        if(!waiting&&lead!=='base')return march(P,v,b,t,st)
      }
      return {next(v=view){
        if(!driver&&n++<70){
          const order=step(v)
          if(order){
            ctx.notify({stage:'bridge',round:v.round,...order})
            return order.action
          }
        }
        if(!end){
          const live=waiting?hidden(v):v
          driver??=(waiting?normal:base)(live)
          const a=driver.next(live)
          if(a.kind!=='end')return a
          end=a
        }
        if(!moved&&launched){
          moved=true
          const b=situation(P,v),w=notice(P,b),move=w&&shelter(P,b,w)
          if(move){
            ctx.notify({stage:'bridge',step:'evade',round:v.round,action:move.action})
            return move.action
          }
        }
        return end
      }}
    }
  }
}
