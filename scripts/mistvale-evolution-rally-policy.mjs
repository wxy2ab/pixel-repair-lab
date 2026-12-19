// Public tactical interventions after a prefix selected from training.
// Reinforce the offensive squad before a second push, or dispatch two
// columns that benefit from each global movement refill at once.
import {endgame,options} from './mistvale-evolution-expedition-end-policy.mjs'
import {expedition} from './mistvale-evolution-expedition-policy.mjs'
import {stockpile} from './mistvale-evolution-outrider-column.mjs'
import {approach,enlist} from './mistvale-evolution-outrider-wing.mjs'
const ready=u=>u.hp>0&&!u.acted&&!u.guard&&!u.z&&!u.transport
const point=p=>({x:p.x,y:p.y,z:p.z??0})
const known=(M,s,u)=>!s.fog||M.explored(s,u)
const key=p=>p.x+','+p.y
const move=(u,p)=>({kind:'move',id:u.id,...point(p)})
const power=r=>Math.max(0,...r.attacks.map(w=>w.strikes*w.damage))

export function aid(M,s,c,spec){
  const {line,range}=c,d=M.distance
  const need=u=>Math.max(0,range.get(u).hp-u.hp)
  const wounded=line.filter(u=>u.hp>0&&need(u)>=8&&!u.guard)
    .sort((a,b)=>power(range.get(b))-power(range.get(a))||a.hp-b.hp)
  const pool=s.commands[0]
  if(spec.heal&&!pool.used&&pool.points>=3){
    let best=0,id
    for(const u of line){
      const score=M.recipients(s,u.id,'heal').filter(x=>wounded.includes(x))
        .reduce((n,x)=>n+Math.min(12,need(x))*power(range.get(x)),0)
      if(score>best){id=u.id;best=score}
    }
    if(best)return {kind:'order',order:'heal',id}
  }
  if(spec.tide)for(const t of wounded){
    for(const u of line.filter(ready)){
      if(u.id===t.id)continue
      for(const skill of M.abilities(u)){
        const info=M.skills[skill]
        if(info.kind!=='heal'||M.skillPoints(u)<M.skillCost(skill))continue
        if(M.skillPreview(s,u.id,skill,t.id))return {kind:'skill',skill,id:u.id,target:t.id}
        if(spec.tide>1&&u.mp&&d(u,t)>info.reach&&d(u,t)<=u.mp+info.reach+5)return {towards:t,u}
      }
    }
  }
  if(spec.potion){
    const u=wounded.find(u=>need(u)>=14&&u.hp<=spec.potion)
    if(u){
      if(M.usable(s,u,'potion'))return M.v11Orders.item(u,'potion')
      if(!s.bag.potion)return M.v11Orders.craft(s,'potion')
    }
  }
}
export function reinforce(M,ctx,origin,spec,log){
  const p=structuredClone(origin)
  Object.assign(p.spec,{safety:spec.defense,stock:spec.stock,launch:spec.launch,axis:spec.axis,gate:spec.gate})
  const base=endgame(M,ctx,p,log)
  return live=>{
    const round=live.round
    if(round<spec.start||round>spec.stop)return base(live)
    let driver,n=0
    const moved=new Set()
    return {next(v=live){
      if(!driver&&n<7){
        const s=M.v4Visible(v),c=M.v7Context(s)
        const offer=aid(M,s,c,spec)
        let action=offer
        if(offer?.towards){
          const {u,towards}=offer
          action=!moved.has(u.id)&&approach(M,v,c,u,towards,1,0)
          moved.add(u.id)
        }
        if(action){
          n++
          ctx.notify({round,stage:'rally-aid',action})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}

// A split assignment is recomputed at the next rally only. The rear
// group advances before each wind, even if the first group is in range.
export function assign(M,c,spec){
  const groups=c.ranked.filter(t=>t.goal).sort((a,b)=>M.distance(b.goal,c.chief)-M.distance(a.goal,c.chief))
  if(!groups.length)return new Map()
  const far=groups[0],near=groups.at(-1)
  const rank=u=>{
    const r=c.range.get(u)
    return spec.race?3*r.mp+r.reach:2*r.reach+.1*power(r)
  }
  const team=c.line.filter(u=>!u.guard&&!u.transport&&!u.z&&u.hp>0).sort((a,b)=>rank(b)-rank(a)||a.id-b.id)
  const split=spec.split>0?Math.max(1,team.length-spec.split):team.length
  return new Map(team.map((u,i)=>[u.id,(i<split!==spec.reverse?far:near).side]))
}
export function walk(M,v,c,u,t,gate,spec,fields){
  const {s,range}=c,d=M.distance,r=range.get(u)
  if(s.fog||!spec.routes)return approach(M,v,c,u,t,gate,spec.axis)
  if(d(u,t)<=Math.max(gate,r.reach)||!u.mp)return
  const id=key(t)+'/'+JSON.stringify([r.mobility,r.mp])
  if(!fields.has(id))fields.set(id,M.routes(s,u,[t]))
  const field=fields.get(id)
  const distance=x=>field.get(key(x))?.cost??d(x,t)*2
  const cells=M.moves(v,u.id,true).filter(p=>!p.z&&p.cost>0&&p.cost<=u.mp&&d(p,t)>=gate&&
    !M.wildAt?.(s,p)&&distance(p)<distance(u))
  const value=p=>{
    const cross=(t.x-u.x)*(p.y-u.y)-(t.y-u.y)*(p.x-u.x)
    return -6*distance(p)-d(p,t)+spec.axis*Math.sign(cross)+
      (['h','f','c','k'].includes(c.map.tiles[p.y][p.x])?1:0)
  }
  const p=cells.sort((a,b)=>value(b)-value(a))[0]
  return p?move(u,p):approach(M,v,c,u,t,gate,spec.axis)
}
export function columns(M,ctx,origin,spec,log){
  const prior=expedition(M,ctx,origin,log),fields=new Map()
  let launched=false,assigned
  return live=>{
    const round=live.round
    if(round<spec.start)return prior(live)
    if(round>spec.stop)return ctx.fallback(live)
    let attempts=0,shop=0,done=false,ended=false,pushed=false
    const moved=new Set(),spent=new Set(),boosted=new Set()
    function choose(v){
      const s=M.v4Visible(v),c=M.v7Context(s),{range,line,chief}=c,d=M.distance
      if(!chief)return
      const groups=c.ranked.filter(t=>t.goal&&(!t.lord||known(M,s,t.lord)))
      if(!groups.length)return
      const offer=(action,stage,extra={})=>({round,action,stage,...extra})
      if(!assigned)assigned=assign(M,c,spec)
      const target=u=>groups.find(t=>t.side===assigned.get(u.id))||groups[0]
      if(!attempts)log.push({round,stock:s.bag.tailwind??0,n:line.length,units:line.map(u=>[u.id,u.type,u.hp,
        target(u).side,d(u,target(u).goal)]),hp:chief.hp})
      if(!done&&shop++<16){
        const supply=stockpile(M,s,spec)
        if(supply)return offer(supply,'rally-stock')
        const extra=line.length<spec.size&&enlist(M,v,c,groups[0].goal,spec)
        if(extra)return offer(extra,'rally-enlist')
        done=true
      }
      if((s.bag.tailwind??0)>=spec.stock||round>=spec.launch)launched=true
      const pool=s.commands[0]
      const shots=[]
      for(const g of groups){
        if(!g.lord)continue
        const squad=line.filter(u=>target(u).side===g.side)
        const opts=options(M,v,{...c,line:squad},g.lord,spec)
        for(const o of opts)shots.push({...o,t:g.lord})
      }
      if(shots.length){
        const rank=q=>q.value+20*Number(q.out>=q.t.hp)
        const best=shots.sort((a,b)=>rank(b)-rank(a))[0]
        const {u,from,t,attack,here,out,counter}=best
        if(!pool.used&&pool.points>=3)return offer({kind:'order',id:u.id,order:'charge'},'rally-boost')
        if(here&&!boosted.has(u.id)){
          const a=attack===0&&M.v11Orders.lesson(s,u,'flurry')
          if(a)return offer(a,'rally-train')
          boosted.add(u.id)
        }
        const action=here?{kind:'attack',id:u.id,target:t.id,attack}:move(u,from)
        return offer(action,'rally-shot',{target:t.id,before:t.hp,out,counter})
      }
      if(!launched&&!spec.gate)return
      const gate=launched?0:spec.gate
      const score=u=>d(u,target(u).goal)-2*range.get(u).reach
      const lineUp=line.filter(ready).sort((a,b)=>score(a)-score(b))
      for(const u of lineUp){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const foe=target(u),a=walk(M,v,c,u,foe.goal,gate,spec,fields)
        if(a){spent.add(u.id);return offer(a,'rally-move',{side:foe.side})}
      }
      const group=lineUp.filter(u=>spent.has(u.id)&&u.mp<range.get(u).mp)
      if(launched&&group.length&&M.usable(s,chief,'tailwind')){
        moved.clear();spent.clear()
        return offer(M.v11Orders.item(chief,'tailwind'),'rally-wind')
      }
      if(launched&&!pushed&&!pool.used&&pool.points>=2&&group.length){
        const u=group.find(u=>M.recipients(s,u.id,'march').length)
        if(u){
          pushed=true
          moved.clear()
          return offer({kind:'order',order:'march',id:u.id},'rally-march')
        }
      }
    }
    return {next(v=live){
      if(ended)return {kind:'end'}
      const e=attempts<180&&choose(v)
      if(e){
        attempts++
        ctx.notify(e)
        return e.action
      }
      ended=true
      const action={kind:'end'}
      ctx.notify({round,action,stage:'rally-hold'})
      return action
    }}
  }
}
