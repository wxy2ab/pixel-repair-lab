// Public observations only. Match allied roles to arrival times and keep a
// cohort together until its slowest useful fighters catch up. No archived
// actor, target position or order is supplied to this decision process.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {flank} from './mistvale-evolution-circuit-wave.mjs'
import {plan,step} from './mistvale-evolution-circuit-detachment.mjs'
import {settle} from './mistvale-evolution-circuit-relief-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'

export function intent(M,frame,history,prior){
  const d=M.distance,units=frame.units
  const allies=units.filter(u=>!u.side),chief=allies.find(u=>u.type==='leader')
  if(!chief)return []
  const old=new Map()
  for(const f of history)for(const t of f.units)if(t.side>0&&!old.has(t.id))
    old.set(t.id,{u:t,age:frame.round-f.round})
  const result=[]
  for(const home of frame.homes.filter(h=>h.side>0)){
    const enemy=units.filter(t=>t.side===home.side)
    const lord=enemy.find(t=>t.type==='leader')
    const unknown=frame.tiles[home.y][home.x]==='?'
    if(!lord&&!unknown)continue
    const goal=lord??home
    let away=0,guard=0,marching=0,close=0
    for(const e of enemy){
      if(e===lord)continue
      const near=d(e,goal)<=7
      if(near)guard++
      else away++
      const before=old.get(e.id)
      if(before&&before.age>0&&(d(e,goal)-d(before.u,goal))/before.age>=1.5)marching++
      if(d(e,chief)<=e.mp+e.reach+1)close++
    }
    const eta=allies.filter(u=>u!==chief).map(u=>Math.max(0,d(u,goal)-u.reach)/Math.max(1,u.mp))
      .sort((a,b)=>a-b)
    const arrival=eta[Math.min(3,eta.length-1)]??20
    const score=1.1*away+1.45*marching-1.6*guard+.55*close-1.5*arrival+
      (prior===home.side?9:0)+(lord?5-.055*lord.hp:0)
    result.push({goal,score,away,guard,marching,arrival,close,seen:!!lord})
  }
  return result.sort((a,b)=>b.score-a.score)
}
export function form(M,frame,crew,point,age,mode){
  if(!point||age>=4)return true
  const near=frame.units.filter(u=>crew.has(u.id)&&!u.side&&M.distance(u,point)<=5)
  const count=Math.max(2,Math.ceil(crew.size*.6))
  return near.length>=count&&(age>=2||mode==='direct'||
    near.some(t=>t.role==='armor'||t.role==='line')&&near.some(t=>t.reach>=2))
}
export function assign(M,v,frame,goal,keep,size){
  const list=plan(M,v,frame,goal,keep,1)
  const merits=t=>t.score-2.5*keep.has(t.u.id)-.04*t.u.hp-.4*(t.u.reach>=2)
  list.sort((a,b)=>merits(a)-merits(b))
  const count=Math.min(size,Math.ceil(list.length*.6))
  const crew=[]
  // A commander and at least two soldiers remain with the ordinary army.
  if(frame.units.filter(t=>!t.side).length<count+3)return []
  for(const check of [u=>u.role==='armor'||u.role==='line',u=>u.reach>=2]){
    const t=list.find(t=>!crew.includes(t)&&check(t.u)&&t.eta<=list[0].eta+1.5)
    if(t&&crew.length<count)crew.push(t)
  }
  for(const t of list)if(!crew.includes(t)&&crew.length<count)crew.push(t)
  return crew
}
function drift(M,s,t,point,stage){
  const {u,route,gap}=t,d=M.distance
  const self=s.units.find(a=>a.id===u.id)
  if(!self||self.acted||!self.mp||self.transport)return
  const friends=s.units.filter(a=>!a.side&&a.hp&&a.id!==u.id)
  const foes=s.units.filter(a=>a.side>0&&a.hp&&!a.guard)
  const covered=u.role==='armor'||u.role==='line'
  let best
  for(const q of landings(M,s,u.id,{root:true})){
    if(q.z||q.special||q.hold)continue
    const dist=d(q,point),progress=gap-route.at(q)
    if(stage&&d(self,point)<=4&&dist>4)continue
    const near=friends.filter(t=>d(t,q)<=2)
    const danger=foes.reduce((v,t)=>v+Math.max(0,M.stats(t).reach+2-d(q,t)),0)
    const follow=near.some(a=>d(a,point)<dist)
    const tile=M.mapOf(s).tiles[q.y][q.x]
    const score=progress+Math.min(3,near.length)*.38-danger*(covered||follow?.5:1.15)+
      M.groundPower(self,tile)*.045
    if(score>(best?.score??.25))best={score,action:{kind:'move',id:u.id,x:q.x,y:q.y,z:0}}
  }
  return best?.action
}
export function compass(M,ctx,prior,{from,axis,size,span,mode},log){
  let side=null,point,age=0,go=false,crew=new Set(),marked=null
  const frames=[]
  const sweep=pursue(M,ctx,ctx.fallback,{from,spread:true,attack:false,cap:8},[])
  return v=>{
    const round=v.round
    if(round<from-2)return prior(v)
    if(round>=from+span)return ctx.fallback(v)
    const frame=sighting(M,v),choice=intent(M,frame,frames,side)[0]
    frames.push(frame)
    if(frames.length>2)frames.shift()
    if(round<from)return prior(v)
    if(!choice)return sweep(v)
    const {goal,away,guard,marching,seen}=choice
    if(side!==goal.side){
      side=goal.side
      crew.clear()
      age=0
      go=mode==='direct'
      point=go?null:flank(M,frame,goal,axis)
      marked=seen?goal.id:null
    }
    if(seen)marked=goal.id
    if(!go)go=form(M,frame,crew,point,age,mode)
    age++
    const destination=go?goal:point
    const queue=assign(M,v,frame,destination,crew,size)
    crew=new Set(queue.map(t=>t.u.id))
    const held=new Set()
    let driver,pending
    const send=(action,role)=>{
      const e={round,stage:'compass',side,seen,point,go,away,guard,marching,role,crew:[...crew],
        target:marked,action}
      log.push(e);ctx.notify(e)
      return action
    }
    return {next(live=v){
      if(driver)return driver.next(live)
      const s=M.v4Visible(live)
      if(pending){
        const {hit,role}=pending
        pending=null
        if(M.preview(s,hit.id,hit.target,hit.attack))return send(hit,role)
      }
      while(queue.length){
        const t=queue.shift(),{u}=t
        if(go&&seen){
          const a=step(M,s,goal,t)
          if(a){
            if(a.pending)pending={hit:a.pending,role:u.role}
            return send(a.action,u.role)
          }
        }
        if(!go&&M.distance(u,point)<=3){
          held.add(u.id)
          continue
        }
        const move=drift(M,s,t,destination,!go)
        if(move)return send(move,u.role)
        if(!seen&&s.fog){
          const actor=s.units.find(a=>a.id===u.id)
          if(!actor||actor.acted||!actor.mp)continue
          const probe=approach(M,live,front(M,s),actor,destination,0,axis)
          if(probe)return send(probe,u.role)
        }
      }
      driver=settle(M,ctx,held,live)
      return driver.next(live)
    }}
  }
}
