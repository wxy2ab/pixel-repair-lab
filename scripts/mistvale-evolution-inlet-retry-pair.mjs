// Form a mobile battery from a flying hero and an extant archer.
// Talent and bond choices are based only on legal live menus.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {enlist} from './mistvale-evolution-outrider-wing.mjs'

export const options=[
  {mode:'incense',start:3,fire:4,pair:[],supply:1,train:false,after:'wings'},
  {mode:'falcon',start:3,fire:5,pair:['kiri'],supply:1,train:true,after:'counter'},
  {mode:'hunter',start:2,fire:5,pair:['feye','kiri'],supply:0,train:false,after:'wings'},
  {mode:'rider',start:3,fire:6,pair:['lark','feye'],supply:1,train:true,after:'wings'}
]
export function train(P,s,u,q){
  const info=P.heroInfo(u)
  if(!info)return
  if(!u.acted){
    const value=row=>Math.max(...row.attacks.map(a=>(a.strikes+1)*(a.damage+3)+17*a.reach))
    const choices=P.heroBonds(s,u)
    const active=choices.find(r=>r.active)
    const better=choices.filter(r=>!r.reason&&value(r)>value(active)+2).sort((a,b)=>value(b)-value(a))[0]
    if(better)return {kind:'bond',id:u.id,type:better.type,branch:better.branch}
  }
  if(!q.train)return
  if(info.points){
    const path=u.hero.id==='kiri'?'footwork':'strength'
    const talent=P.heroTree(s,u).find(n=>!n.reason&&n.id===path)
    if(talent)return {kind:'talent',id:u.id,talent:talent.id}
  }
  if(info.level>=3)return
  const g=P.heroUpgrade(s,u)
  if(g.methods.some(m=>!m.reason&&m.id==='xp'))return {kind:'levelHero',id:u.id,method:'xp'}
  if(s.round>=q.fire)return
  const action={kind:'levelHero',id:u.id,method:'resources'}
  const trade=P.v11Orders.pay(s,action,g.cost,12)
  if(trade?.kind==='economy'||trade&&g.methods.some(m=>!m.reason&&m.id==='resources'))return trade
}
export function prepare(P,v,b,q){
  const {s,friends}=b,{build,pay,craft}=P.v11Orders
  for(const id of q.pair){
    const u=friends.find(t=>t.hero?.id===id)
    if(u){
      const a=train(P,s,u,q)
      if(a)return a
    }
    if(u||s.round>=q.fire||P.atCapacity?.(s)||s.hired?.includes(id))continue
    if(!P.economy.has(s,0,'hall'))return build(s,'hall',1,1,8)
    const offer=P.heroOffers(v).find(t=>t.id===id)
    if(!offer||offer.hired)continue
    if(!offer.cell)return clear(P,v)
    const buy=pay(s,{kind:'hireHero',hero:id},offer.cost,4)
    if(buy&&(!offer.reason||buy.kind==='economy'))return buy
  }
  if(s.round>=q.fire)return
  if(q.supply&&(s.bag.tailwind??0)<q.supply){
    const a=craft(s,'tailwind')||build(s,'sanctum',3,1)||P.capitalLevel(s,0)<2&&build(s,'capital',2,1)
    if(a)return a
  }
  const c=P.v7Context(s),goal=c.ranked.find(t=>t.goal)?.goal
  if(goal&&friends.filter(u=>P.stats(u).reach>=3).length<2)
    return enlist(P,v,c,goal,{bows:2,keep:12})
}
export function setup(M,ctx,base,q){
  return live=>{
    if(live.round<q.start||live.round>q.fire+1)return base(live)
    let turn,n=0
    return {next(v=live){
      if(!turn&&n++<40){
        const b=situation(M,v)
        const action=b&&prepare(M,v,b,q)
        if(action){
          ctx.notify({stage:'pair',round:v.round,action})
          return action
        }
      }
      turn??=base(v)
      return turn.next(v)
    }}
  }
}
export function drive(M,ctx,base,record,risk,q){
  const team=wings(M,ctx,base,{start:q.start,fire:q.fire,axis:0,size:5,guard:false,wind:true})
  return afterKill(M,ctx,base,record,risk,setup(M,ctx,team,q),q.after)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'pair',menu:()=>options,drive})
