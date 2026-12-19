// Estimate arrival at publicly observed groups rather than the exact
// positions they may choose. Actual destinations are engine-legal moves.
import {travel} from './mistvale-evolution-march-field.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {initiative} from './mistvale-evolution-circuit-relief-initiative.mjs'

export function fronts(M,frame){
  const foes=frame.units.filter(u=>u.side>0)
  const d=M.distance
  const groups=[]
  for(const u of foes.toSorted((a,b)=>+(b.type==='leader')-+(a.type==='leader')||b.hp-a.hp)){
    const near=groups.filter(t=>t.side===u.side&&d(t,u)<=5).sort((a,b)=>d(a,u)-d(b,u))[0]
    if(near){near.members.push(u);continue}
    groups.push({...u,members:[u]})
  }
  const own=frame.units.filter(t=>!t.side&&t.type!=='leader')
  return groups.map(t=>{
    const need=2+t.members.length*1.55+2*(t.type==='leader')
    const present=own.filter(u=>t.members.some(z=>d(u,z)<=u.reach+u.mp)).length
    return {...t,need,present,assigned:0,paths:new Map()}
  })
}
function road(frame,u,t){
  const k=[u.woods,u.hills,u.fly].join('/')
  if(!t.paths.has(k))t.paths.set(k,travel(frame,{...t,woods:u.woods,hills:u.hills,fly:u.fly}))
  return t.paths.get(k)
}
export function rear(M,v,frame,groups,spread){
  const d=M.distance,byId=new Map(v.units.map(t=>[t.id,t]))
  const units=frame.units.filter(u=>{
    const t=byId.get(u.id)
    return !u.side&&u.type!=='leader'&&t.mp>0&&!t.acted&&!t.transport&&
      !groups.some(g=>g.members.some(f=>d(f,t)<=u.reach+t.mp))
  })
  const queue=[]
  for(const u of units)for(const t of groups){
    const field=road(frame,u,t)
    const initial=field.at(u)
    if(initial>=100)continue
    const eta=Math.max(0,initial-u.reach)/Math.max(1,u.mp)
    queue.push({u,t,eta,field,initial})
  }
  const assigned=new Set(),targets=[]
  // Keep an early detachment heading to a second front even if the
  // closest enemy has not been eliminated yet.
  while(queue.length){
    let best
    for(const task of queue){
      const {u,t,eta}=task
      if(assigned.has(u.id))continue
      const committed=(t.assigned+t.present)/t.need
      const score=eta+(spread?3.8:.35)*committed-.65*(t.type==='leader')
      if(!best||best.score>score)best={...task,score}
    }
    if(!best)break
    best.t.assigned++
    targets.push(best)
    assigned.add(best.u.id)
  }
  return targets
}
export function push(M,s,frame,task){
  const {u,t,field,initial}=task,d=M.distance
  const actor=s.units.find(a=>a.id===u.id)
  if(!actor||actor.acted||!actor.mp||actor.x!==u.x||actor.y!==u.y)return
  const known=s.units.filter(a=>a.hp>0&&a.side>0&&!a.guard&&!a.z&&(!s.fog||M.explored(s,a)))
  if(!known.some(a=>a.id===t.id)||known.some(a=>d(actor,a)<=actor.mp+u.reach))return
  let best
  for(const p of landings(M,s,actor.id,{root:true})){
    if(p.hold||p.special||p.z)continue
    const tile=frame.tiles[p.y]?.[p.x]
    if(!tile||tile==='?'||tile==='m')continue
    const gain=initial-field.at(p)
    if(gain<.5)continue
    const gap=Math.min(...known.map(a=>d(a,p)))
    const line=u.role==='armor'||u.role==='line'
    const ally=s.units.filter(a=>!a.side&&a.hp&&a.id!==actor.id&&d(a,p)<=2).length
    const ahead=s.units.some(a=>!a.side&&a.id!==actor.id&&d(a,p)<=3&&d(a,t)<d(p,t))
    const danger=gap<=4&&!line&&!ahead?2.5:0
    const merit=gain-danger+Math.min(2,ally)*.19+.04*M.groundPower(actor,tile)
    if(merit>.2&&(!best||best.merit<merit))
      best={merit,gain,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
  }
  return best
}
export function pursue(M,ctx,parent,{from,spread,attack,cap},log){
  const volley=initiative(M,ctx,parent,{start:from,span:100},[])
  return live=>{
    if(live.round<from)return parent(live)
    const frame=sighting(M,live),groups=fronts(M,frame)
    if(!groups.length)return parent(live)
    const tasks=rear(M,live,frame,groups,spread)
    let driver,k=0,n=0
    return {next(v=live){
      if(driver)return driver.next(v)
      while(k<tasks.length&&n<cap){
        const task=tasks[k++],best=push(M,M.v4Visible(v),frame,task)
        if(!best)continue
        n++
        const {u,t,eta}=task
        const e={round:v.round,stage:'pursue',role:u.role,group:t.side,goal:[t.x,t.y],
          members:t.members.length,present:t.present,eta,gain:best.gain,action:best.action}
        ctx.notify(e)
        log.push(e)
        return best.action
      }
      driver=attack?volley(v):parent(v)
      return driver.next(v)
    }}
  }
}
