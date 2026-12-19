// Public-view policy. The current player never sees a trace, a physical
// map identifier, a board seed, the winning tactic or a future target.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const active=u=>!u.acted&&u.hp>0&&!u.z&&!u.guard&&!u.transport
const force=r=>Math.max(...r.attacks.map(w=>w.damage*w.strikes))
export function budget(P,b,q){
  const {s,lord}=b,{build,craft,item,lesson}=P.v11Orders
  if(q.shelter&&s.round<=5&&lord.gear!=='cloak'){
    if(P.usable(s,lord,'cloak'))return item(lord,'cloak','equip')
    const a=build(s,'forge',1)||craft(s,'cloak')
    if(a)return a
  }
  if(q.shelter&&s.round<=6&&!lord.training?.attribute){
    const a=build(s,'academy',1)||lesson(s,lord,'vigor')
    if(a)return a
  }
  if((s.bag.tailwind??0)<q.store){
    const a=build(s,'sanctum',3,1)||build(s,'capital',2)||craft(s,'tailwind')
    if(a)return a
  }
}
function recruit(P,v,b,q,target){
  if(v.round>3||!q.recruit)return
  const {s}=b,cells=P.recruitCells(v)
  if(!cells.length)return
  const opts=P.recruitTypes(s).map(type=>{
    const r=P.stats(P.twilightUnit(s,{type,side:0}))
    const value=force(r)+r.mp*(q.recruit==='fast'?10:3)+r.reach*7+
      (r.mobility.fly?17:0)+(q.recruit==='magic'&&r.attacks.some(w=>w.magic)?45:0)
    return {type,cost:r.cost,value}
  }).filter(t=>t.cost<=s.gold[0]-4).sort((a,b)=>b.value-a.value)
  if(!opts.length)return
  const spot=cells.sort((a,b)=>P.distance(a,target)-P.distance(b,target))[0]
  return {kind:'recruit',type:opts[0].type,...spot}
}
function push(P,v,b,u,target,q){
  const d=P.distance,{s}=b,field=publicField(P,s)
  const dx=target.x-u.x,dy=target.y-u.y,dist=d(u,target)
  let best
  for(const p of P.moves(v,u.id,false)){
    const gap=d(p,target)
    if(p.z||!p.path?.length||p.cost>u.mp||gap>=dist)continue
    const known=field.safe(p)
    if(known&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
    const side=((p.x-u.x)*dy-(p.y-u.y)*dx)/Math.max(1,dist)
    const shelter=known?P.evasion(s,{...u,x:p.x,y:p.y}):0
    const score=(dist-gap)*8-.12*p.cost+side*q.flank+.028*shelter
    if(!best||score>best.score)best={score,p}
  }
  if(best)return P.v11Orders.move(u,best.p)
}
function order(P,v,units,kind){
  const pool=v.commands[0]
  if(pool.used||pool.points<P.commandTypes[kind].cost)return
  let score=0,action
  const priority=new Map(units.map((u,j)=>[u.id,1+3/(j+1)]))
  for(const u of units){
    const value=P.recipients(v,u.id,kind).reduce((s,t)=>s+(priority.get(t.id)??0),0)
    if(value<=score)continue
    score=value;action={kind:'order',order:kind,id:u.id}
  }
  return action
}
export function offensive(P,v,b,q,state){
  const {s,lord}=b
  const visible=b.foes.find(t=>t.u.type==='leader')?.u
  const goal=visible??P.mapOf(s).spawns.find(t=>t.side&&t.type==='leader')
  if(!goal)return
  const emit=(step,action)=>({step,action})
  if(!state.drafted){
    state.drafted=true
    const a=recruit(P,v,b,q,goal)
    if(a)return emit('recruit',a)
  }
  const d=P.distance
  const ready=b.friends.filter(active)
  const value=u=>{
    const r=P.stats(u)
    return 3*r.mp+force(r)+5*r.reach-8*(d(u,goal)-r.reach)/Math.max(1,r.mp)
  }
  const line=ready.sort((a,b)=>value(b)-value(a))
  if(!line.length)return
  const hit=visible&&liveEdges(P,v,b,visible)
  if(hit?.length){
    const weight=e=>e.dealt+45*e.kill-.08*e.taken-.5*e.loss+(q.fastHit&&e.p.hold?7:0)
    const best=hit.sort((a,b)=>weight(b)-weight(a))[0]
    const unit=line.find(t=>t.id===best.id)
    const a=order(P,v,[unit,...line.filter(u=>u!==unit)],'charge')
    if(a)return emit('charge',a)
    if(!best.p.hold)return emit('angle',P.v11Orders.move(unit,best.p))
    return emit('hit',{kind:'attack',id:best.id,target:visible.id,attack:best.attack})
  }
  if(v.round<q.start)return
  if(v.round>=q.at&&q.march&&!visible&&!state.refills){
    const a=order(P,v,line,'march')
    if(a)return emit('march',a)
  }
  const selected=line.slice(0,q.width)
  for(const u of selected){
    if(!u.mp||state.moved.has(u.id))continue
    state.moved.add(u.id)
    const a=push(P,v,b,u,goal,q)
    if(a)return emit('advance',a)
  }
  if(state.refills>=4||(!visible&&v.round<q.at))return
  const used=line.filter(u=>u.mp<P.stats(u).mp)
  if(used.length<(visible?1:2))return
  if(P.usable(s,lord,'tailwind')){
    state.refills++;state.moved.clear()
    return emit('tailwind',P.v11Orders.item(lord,'tailwind'))
  }
  const rider=used.find(u=>P.usable(s,u,'elixir'))
  if(rider){
    state.refills++;state.moved.delete(rider.id)
    return emit('elixir',P.v11Orders.item(rider,'elixir'))
  }
}
export function drive(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    return live=>{
      if(live.round>q.at+3)return base(live)
      const state={moved:new Set(),refills:0,drafted:false}
      let driver,n=0
      return {next(v=live){
        if(!driver&&n++<96){
          const b=situation(P,v)
          if(b){
            const a=budget(P,b,q)
            const e=a?{action:a,step:'invest'}:offensive(P,v,b,q,state)
            if(e){
              ctx.notify({stage:'supply',round:v.round,...e})
              return e.action
            }
            record({stage:'handover',round:v.round,refills:state.refills,wind:b.s.bag.tailwind??0})
          }
        }
        driver??=base(v)
        return driver.next(v)
      }}
    }
  }
}

