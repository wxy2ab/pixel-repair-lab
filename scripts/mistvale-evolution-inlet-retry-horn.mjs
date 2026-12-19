// Early incense was often consumed without leaving a second shot.
// Authorize the chase only after stocking the planned salvo, or when
// a visible attacker has already entered our lord's threat radius.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {train} from './mistvale-evolution-inlet-retry-pair.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

export const previous='f60e17033960fb9a362f0766a84226d1eda62385aedba7a42dcf98447d628f35'
export function menu(history,paid){
  const prior=[...history,...paid].map(t=>t.report)
  const danger=prior.map(r=>r.early??r.alive).sort((a,b)=>a-b)
  const fire=Math.max(4,Math.min(6,danger[Math.floor(danger.length/3)]-2))
  return [
    {mode:'reserve',start:3,fire,kind:'bow',budget:1,after:'counter'},
    {mode:'double',start:3,fire:fire+1,kind:'team',budget:2,after:'wings'},
    {mode:'flyer',start:2,fire,kind:'rider',budget:1,hero:'kiri',after:'wings'},
    {mode:'scout',start:2,fire:Math.max(4,fire-1),kind:'team',budget:1,after:'counter',edge:true}
  ]
}
export function stock(M,v,b,q){
  const {s,lord,friends}=b,{craft,build,pay}=M.v11Orders
  if(q.hero){
    const u=friends.find(u=>u.hero?.id===q.hero)
    if(u){
      const a=train(M,s,u,{train:false})
      if(a)return a
    }else if(!s.hired?.includes(q.hero)&&s.round<q.fire&&!M.atCapacity?.(s)){
      if(!M.economy.has(s,0,'hall'))return build(s,'hall',1)
      const t=M.heroOffers(v).find(t=>t.id===q.hero)
      if(t&&!t.hired){
        if(!t.cell)return clear(M,v)
        const a=pay(s,{kind:'hireHero',hero:q.hero},t.cost)
        if(a&&(a.kind==='economy'||!t.reason))return a
      }
    }
  }
  if((s.bag.skyhorn??0)<q.budget){
    const a=craft(s,'skyhorn')||build(s,'sanctum',4)||build(s,'capital',2)||build(s,'academy',1)
    if(a)return a
  }
  if(s.round>=q.fire)return
  const a=build(s,'academy',2)||build(s,'forge',2)||!s.bag.hawkbrew&&craft(s,'hawkbrew')||
    q.kind==='team'&&!s.bag.tailwind&&craft(s,'tailwind')
  if(a)return a
  if(!lord.acted&&b.direct&&!lord.gear&&M.usable(s,lord,'cloak'))return M.v11Orders.item(lord,'cloak','equip')
}
export function regroup(M,v,b,moved){
  const c=M.v7Context(b.s)
  const goal=c.ranked.find(t=>t.goal)?.goal
  if(!goal)return
  const candidates=c.line.filter(u=>u.id!==b.lord.id&&u.mp&&!u.guard&&!u.z&&!u.transport&&!u.acted&&
    c.range.get(u).reach>=2&&!moved.has(u.id))
  for(const u of candidates){
    moved.add(u.id)
    const a=approach(M,v,c,u,goal,7,0)
    if(a)return a
  }
}
export function save(M,ctx,base,assault,q){
  let go=false
  return live=>{
    const {round}=live
    if(round<q.start)return base(live)
    if(go)return assault(live)
    let turn,n=0
    const moved=new Set()
    return {next(v=live){
      if(!turn&&n++<50){
        const b=situation(M,v)
        if(!b)return {kind:'end'}
        const {s}=b
        const launch=round>=q.fire&&s.bag.skyhorn||round>q.fire||b.direct||
          b.foes.some(({u})=>u.type==='leader'&&b.friends.some(t=>M.distance(t,u)<=t.mp+M.stats(t).reach))
        const a=!launch&&stock(M,v,b,q)
        if(a){ctx.notify({stage:'stock',action:a,round});return a}
        if(!launch){
          const step=regroup(M,v,b,moved)
          if(step){ctx.notify({stage:'rendezvous',action:step,round});return step}
          return {kind:'end'}
        }
      }
      go=true
      turn??=assault(v)
      return turn.next(v)
    }}
  }
}
export function drive(M,ctx,base,record,risk,q){
  const proxy=q.edge?Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),new Set(),{bias:0,delay:false})}}):M
  const push=q.kind==='team'?wings(proxy,ctx,base,{...q,size:5,axis:0,wind:true}):
    rush(proxy,ctx,base,{kind:q.kind,at:q.fire,save:0})
  const pressure=monitor(M,ctx,push,record,{...styles.contact.strike,start:q.start,minimum:.45,keep:0})
  return afterKill(M,ctx,base,record,risk,save(M,ctx,base,pressure,q),q.after)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'horn',menu,drive,previous,stop:true})
