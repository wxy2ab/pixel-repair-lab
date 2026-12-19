// Search for a common flank using only a visible force and its visible
// opposition. The objective is a region. Recompute real moves each turn.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {vulnerable,plan,step} from './mistvale-evolution-circuit-detachment.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'

export function flank(M,frame,target,side){
  const home=frame.units.find(u=>!u.side&&u.type==='leader')
  if(!home)return
  const d=M.distance,dist=d(home,target)
  if(dist<10)return
  const foes=frame.units.filter(t=>t.side>0&&t.id!==target.id)
  const own=frame.units.filter(t=>!t.side&&t.type!=='leader'&&t.hp>.4*t.maxHp)
  if(own.length<4)return
  const road=travel(frame,target),base=travel(frame,home)
  let best
  for(let y=0;y<frame.h;y++)for(let x=0;x<frame.w;x++){
    const tile=frame.tiles[y][x]
    if(!tile||'m?w'.includes(tile))continue
    const p={x,y},to=d(p,target)
    const lateral=((home.x-target.x)*(y-target.y)-(home.y-target.y)*(x-target.x))/dist
    if(lateral*side<dist*.15||to<8||to>dist*.7)continue
    const length=road.at(p)+base.at(p)
    if(length>dist*1.9)continue
    const near=own.map(u=>Math.max(0,d(u,p)-2)/Math.max(1,u.mp)).sort((a,b)=>a-b)
    const threat=foes.reduce((n,t)=>n+Math.max(0,2+(t.mp+t.reach-d(t,p))*.48),0)
    const cost=near[3]*1.25+.13*length+.15*road.at(p)+.35*Math.abs(to-dist*.4)+.72*threat
    if(!best||cost<best.cost)best={x,y,cost}
  }
  return best
}
export function release(frame,crew,point,age,d){
  if(age>=5)return true
  const gathered=frame.units.filter(t=>!t.side&&crew.has(t.id)&&d(t,point)<=4)
  return gathered.length>=Math.max(3,Math.ceil(.65*crew.size))
}
function rally(M,s,t,p){
  const {u,route,gap}=t,d=M.distance
  const unit=s.units.find(a=>a.id===u.id)
  if(!unit||unit.acted||!unit.mp||unit.transport)return
  let best
  for(const q of landings(M,s,u.id,{root:true})){
    if(q.z||q.special||q.hold)continue
    const noAdvance=d(unit,p)<=3
    if(noAdvance&&d(q,p)>3)continue
    const friends=s.units.filter(a=>!a.side&&a.id!==u.id&&a.hp>0&&d(a,q)<=2).length
    const risk=s.units.filter(a=>a.side>0&&a.hp&&(!s.fog||M.explored(s,a)))
      .reduce((n,a)=>n+Math.max(0,M.stats(a).reach+2-d(a,q)),0)
    const score=gap-route.at(q)-1.2*risk+.3*Math.min(friends,3)
    if(!best||score>best.score)best={score,action:{kind:'move',id:u.id,x:q.x,y:q.y,z:0}}
  }
  return best?.score>(d(unit,p)<=3?-2:-.5)?best.action:undefined
}
export function wave(M,ctx,parent,spec,log){
  let started=false,point,target,go=false,crew=new Set()
  const sweep=pursue(M,ctx,parent,{from:spec.from,cap:12,attack:false,spread:true},[])
  return v=>{
    if(v.round<spec.from)return parent(v)
    const frame=sighting(M,v)
    if(!started){
      started=true
      const u=vulnerable(M,frame)?.u
      if(u){
        point=flank(M,frame,u,spec.side)
        target=u.id
      }
    }
    if(!point)return parent(v)
    const boss=frame.units.find(u=>u.side>0&&u.id===target)
    if(!boss)return sweep(v)
    if(!go)go=release(frame,crew,point,v.round-spec.from,M.distance)
    const goal=go?boss:point
    const list=plan(M,v,frame,goal,crew,1)
    // Favour experienced and healthy troops and retain the actual
    // assembled cohort, even if other units now look slightly closer.
    const priority=t=>t.score-2.5*crew.has(t.u.id)-.035*t.u.hp
    list.sort((a,b)=>priority(a)-priority(b))
    const queue=list.slice(0,Math.min(spec.size,Math.floor(list.length*.65)))
    crew=new Set(queue.map(t=>t.u.id))
    let driver,pending
    const send=action=>{
      const event={round:v.round,stage:'wave',target,point,go,crew:[...crew],action}
      log.push(event)
      ctx.notify(event)
      return action
    }
    return {next(live=v){
      if(driver)return driver.next(live)
      const s=M.v4Visible(live)
      if(pending){
        const a=pending
        pending=null
        if(M.preview(s,a.id,a.target,a.attack))return send(a)
      }
      while(queue.length){
        const task=queue.shift()
        if(!go){
          const action=rally(M,s,task,point)
          if(action)return send(action)
        }else{
          const move=step(M,s,boss,task)
          if(move){pending=move.pending;return send(move.action)}
        }
      }
      driver=parent(live)
      return driver.next(live)
    }}
  }
}
