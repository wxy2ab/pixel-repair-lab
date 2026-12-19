// Clear lines of attack on a short public horizon. Keep the rest of the
// army under normal orders so that recruiting and local defense continue.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intent} from './mistvale-evolution-compass-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {options,mark} from './mistvale-evolution-expedition-end-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'
export function priority(M,frame,history,focus){
  const own=frame.units.filter(u=>!u.side&&u.type!=='leader')
  let best
  for(const q of intent(M,frame,history)){
    if(!q.seen)continue
    const e=own.map(u=>(M.distance(u,q.goal)-u.reach)/Math.max(1,u.mp)).sort((a,b)=>a-b)
    const immediate=e.filter(x=>x<=1).length
    const weight=3*Math.min(7,immediate)+1.4*e.filter(x=>x<=2).length+
      (q.goal.id===focus?6:0)-.085*q.goal.hp+.26*q.score-1.85*(e[2]??10)
    if(!best||weight>best.weight)best={...q,weight,immediate}
  }
  return best
}
function refill(M,s,c,lord,craft){
  const available=c.line.filter(t=>!t.guard&&!t.z&&!t.acted&&!t.transport&&t.hp>0&&
    t.mp<c.range.get(t).mp&&M.distance(t,lord)>t.mp+c.range.get(t).reach&&
    M.distance(t,lord)<=c.range.get(t).mp+c.range.get(t).reach+1)
  if(!available.length)return
  const shop=M.v11Orders
  if(available.length>=2&&M.usable(s,c.chief,'tailwind'))return shop.item(c.chief,'tailwind')
  const u=available.find(t=>M.usable(s,t,'elixir'))
  if(u)return shop.item(u,'elixir')
  const bank=s.commands?.[0]
  if(bank&&!bank.used&&bank.points>=M.commandTypes.march.cost){
    const actor=available.find(t=>M.distance(t,lord)<=t.mp+c.range.get(t).reach+3)
    if(actor&&M.recipients(s,actor.id,'march').length)return {kind:'order',id:actor.id,order:'march'}
  }
  if(craft){
    const item=available.length>=2?'tailwind':'elixir'
    if(!s.bag[item])return shop.craft(s,item)
  }
}
export function drive(M,ctx,prior,{start,span,bold},log){
  const frames=[]
  let focus
  const sweep=pursue(M,ctx,ctx.fallback,{from:start,spread:true,attack:false,cap:8},[])
  return v=>{
    if(v.round<start-2)return prior(v)
    if(v.round>=start+span)return ctx.fallback(v)
    const f=sighting(M,v),p=priority(M,f,frames,focus)
    frames.push(f)
    if(frames.length>2)frames.shift()
    if(v.round<start)return prior(v)
    if(!p)return sweep(v)
    focus=p.goal.id
    let driver,pending,n=0,store=0,boost=false,buff=false,refills=0
    const send=(action,role)=>{
      const e={round:v.round,stage:'drive',role,action,target:focus,immediate:p.immediate,
        marching:p.marching,guard:p.guard}
      log.push(e);ctx.notify(e)
      return action
    }
    const moved=new Set()
    return {next(live=v){
      if(driver)return driver.next(live)
      const s=M.v4Visible(live),c=front(M,s),lord=c.foes.find(t=>t.id===focus)
      if(!lord||++n>24){
        driver=ctx.fallback(live)
        return driver.next(live)
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(s,a.id,a.target,a.attack))return send(a,'complete')
      }
      const shots=options(M,live,c,lord,{risk:bold?.18:.72,position:bold?.2:.75})
      if(shots.length){
        if(!buff){
          buff=true
          const pick=mark(M,live,c,lord,shots)
          if(pick)return send(pick,'debuff')
        }
        if(!boost){
          boost=true
          const bank=s.commands?.[0],u=shots[0].u
          if(bank&&!bank.used&&bank.points>=M.commandTypes.charge.cost&&M.recipients(s,u.id,'charge').length)
            return send({kind:'order',id:u.id,order:'charge'},'support')
        }
        const {u,here,from,attack}=shots[0]
        const hit={kind:'attack',id:u.id,target:lord.id,attack}
        if(here)return send(hit,'strike')
        pending=hit
        return send({kind:'move',id:u.id,x:from.x,y:from.y,z:0},'position')
      }
      if(moved.size<(bold?7:4)){
        const actors=c.line.filter(u=>!u.z&&!u.guard&&!u.transport&&!u.acted&&u.mp&&!moved.has(u.id))
        const eta=u=>(M.distance(u,lord)-c.range.get(u).reach)/Math.max(1,u.mp)
        for(const u of actors.sort((a,b)=>eta(a)-eta(b))){
          if(eta(u)>(bold?3:2.2))break
          const a=approach(M,live,c,u,lord,0,bold?1:-1)
          if(!a)continue
          moved.add(u.id)
          return send(a,'advance')
        }
      }
      if(refills<3&&store<5){
        const a=refill(M,s,c,lord,bold)
        if(a){
          if(a.kind==='economy')store++
          else {refills++;moved.clear()}
          return send(a,'resupply')
        }
      }
      driver=ctx.fallback(live)
      return driver.next(live)
    }}
  }
}
