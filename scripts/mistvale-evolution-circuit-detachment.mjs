// Opponents can keep their mobile force away from home. Once our
// main force can cover it, commit a fraction of our own to a visible
// under-defended leader. Only the next legal move is actually executed.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'

export function vulnerable(M,frame,prior){
  const foes=frame.units.filter(q=>q.side>0)
  const targets=[]
  for(const u of foes){
    if(u.type!=='leader')continue
    const same=foes.filter(t=>u!==t&&t.side===u.side)
    const far=same.filter(t=>M.distance(u,t)>8).length
    const guard=same.length-far
    const away=far-guard*.7
    const priority=away+4*(u.id===prior)-.015*u.hp
    targets.push({u,priority,guard,far})
  }
  return targets.sort((a,b)=>b.priority-a.priority)[0]
}
export function plan(M,s,frame,goal,keep,ratio){
  const routes=new Map(),list=[],d=M.distance
  const own=frame.units.filter(q=>!q.side&&q.type!=='leader')
  const count=Math.min(Math.floor(own.length*ratio),12)
  for(const u of own){
    const actor=s.units.find(t=>t.id===u.id)
    if(!actor||actor.transport||actor.acted||!actor.mp||!(u.mp>0))continue
    const key=[u.fly,u.hills,u.woods].join('/')
    if(!routes.has(key))routes.set(key,travel(frame,{...goal,fly:u.fly,hills:u.hills,woods:u.woods}))
    const route=routes.get(key),gap=route.at(u)
    if(gap>=100)continue
    const eta=Math.max(0,gap-u.reach)/u.mp
    const nearby=frame.units.filter(t=>t.side>0&&t.id!==goal.id&&d(u,t)<=u.reach).length
    const score=eta+.6*nearby-.35*u.hp/u.maxHp-1.6*keep.has(u.id)-.09*u.reach
    list.push({u,score,route,eta,gap})
  }
  return list.sort((a,b)=>a.score-b.score).slice(0,count)
}
export function step(M,s,goal,task){
  const {u,gap,route}=task
  const actor=s.units.find(t=>t.id===u.id)
  const target=s.units.find(t=>t.id===goal.id&&t.hp>0&&t.side>0&&(!s.fog||M.explored(s,t)))
  if(!actor||!target||actor.acted||actor.hp<=0||actor.transport)return
  const d=M.distance,r=M.stats(actor),menu=landings(M,s,u.id,{root:true})
  let best
  for(const p of menu){
    if(p.z||p.special)continue
    const progress=gap-route.at(p)
    const action=p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}
    if(d(p,target)<=r.reach){
      const board=p.hold?s:place(s,u.id,p)
      for(const i of r.attacks.keys()){
        const desc=M.preview(board,u.id,target.id,i)
        if(!desc)continue
        const e=M.exchangeOdds(board.units.find(t=>t.id===u.id),target,desc)
        const score=25+e.dealt+38*e.kill-.65*e.taken-12*e.loss-.1*p.cost
        const hit={kind:'attack',id:u.id,target:target.id,attack:i}
        if(score>5&&(!best||score>best.score))best={score,action:action??hit,pending:action?hit:null}
      }
    }
    if(!action||progress<.5)continue
    const friends=s.units.filter(t=>!t.side&&t.hp&&t.id!==u.id&&d(p,t)<=2).length
    const risk=s.units.filter(t=>t.hp&&t.side>0&&(!s.fog||M.explored(s,t))&&d(p,t)<=M.stats(t).reach).length
    const score=progress+.24*Math.min(friends,3)-.35*risk
    if(score>.1&&(!best||best.score<score))best={action,score}
  }
  return best
}
export function detachment(M,ctx,parent,spec,log){
  let prior,keep=new Set()
  const after=pursue(M,ctx,parent,{from:spec.from,cap:12,attack:false,spread:true},[])
  return v=>{
    if(v.round<spec.from)return parent(v)
    const frame=sighting(M,v)
    const selected=vulnerable(M,frame,prior)
    if(!selected)return after(v)
    if(prior!==selected.u.id)keep.clear()
    const queue=plan(M,v,frame,selected.u,keep,spec.ratio)
    prior=selected.u.id
    keep=new Set(queue.map(t=>t.u.id))
    let driver,pending
    const send=(action,eta)=>{
      const event={round:frame.round,stage:'detachment',side:selected.u.side,focus:prior,
        far:selected.far,guard:selected.guard,eta,action}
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
        if(M.preview(s,a.id,a.target,a.attack))return send(a,0)
      }
      while(queue.length){
        const t=queue.shift(),order=step(M,s,selected.u,t)
        if(!order)continue
        pending=order.pending
        return send(order.action,t.eta)
      }
      driver=parent(live)
      return driver.next(live)
    }}
  }
}
