// Looking beyond a discovered, now vacant starting fort. Only public
// spawns, our own previous attacker observations and the legal move menu
// are used. A heading never becomes an attack target.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {keys as before,drive as earlier,candidate,entry,rush,value} from './mistvale-evolution-estuary-hard-charge.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export const keys=[...before,'855d1c8079eef45b59cfa8703e7c7c58e76b8c6e4e6d19e3349b5fc05367420b']
export function edge(map,home,bias){
  const {x,y}=home,w=map.w-1,h=map.h-1
  const x1=x<w/2?0:w,y1=y<h/2?0:h
  const clamp=(n,m)=>Math.min(m,Math.max(0,n))
  const horizontal=Math.abs(y1-y)<=Math.abs(x1-x)+1
  if(Math.abs(x1-x)<=5&&Math.abs(y1-y)<=5)return {x:x1,y:y1,z:0}
  return horizontal?{x:clamp(x+bias,w),y:y1,z:0}:{x:x1,y:clamp(y+bias,h),z:0}
}
export function redirect(c,retired,q){
  const ranked=[]
  for(const t of c.ranked){
    if(retired.has(t.side)&&!t.lord)continue
    const home=c.map.spawns.find(u=>u.type==='leader'&&u.side===t.side)
    if(t.lord||!home||t.goal&&q.delay)ranked.push(t)
    else ranked.push({...t,goal:edge(c.map,home,q.bias)})
  }
  return {...c,ranked}
}
export function select(t){
  if(t.arm.startsWith('estuary-charge-'))return {version:'charge',p:t.q}
  return entry(t)
}
export function source(M,ctx,spec,record,risk,focus){
  return focus.version==='charge'?earlier(M,ctx,spec,record,risk,focus.p):candidate(M,ctx,spec,record,risk,focus)
}
export function menu(prior){
  const list=prior.filter(e=>e.report.kills)
  const order=list.sort((a,b)=>value(b.report)-value(a.report))
  const first=t=>t.report.own.find(e=>e.removed)
  const top=order[0],early=list.slice().sort((a,b)=>first(a).round-first(b).round)[0]
  const other=order.find(t=>first(t).target!==first(top).target)??early
  const make=(t,kind,bias,delay=false,wait=1)=>{
    const at=first(t).round+wait
    return {focus:select(t),at,bias,delay,kind,save:0}
  }
  return [make(top,'rider',0),make(early,'single',-2),make(other,'bow',2),
    make(top,'bow',0,true),make(early,'rider',2,true),make(other,'rider',-2,true),
    make(top,'single',0,true,2),make(early,'bow',0,false,2),make(other,'single',-3,true,2),
    make(early,'single',2),make(top,'bow',-2),make(other,'rider',0)]
    .filter((v,i,arr)=>arr.findIndex(t=>JSON.stringify(t)===JSON.stringify(v))===i)
}
export function drive(M,ctx,spec,record,risk,q){
  const retired=new Set()
  const P=masked(visible(M))
  const proxy=Object.create(P,{v7Context:{value:s=>redirect(P.v7Context(s),retired,q)}})
  const base=source(M,ctx,spec,record,risk,q.focus)
  const follow=rush(proxy,ctx,base,q)
  let watch
  return live=>{
    const turn=follow(live)
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v)
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0))retired.add(watch.side)
        watch=null
      }
      const a=turn.next(v)
      if(a.kind==='attack')watch=P.v4Visible(v).units.find(u=>u.side&&u.type==='leader'&&u.id===a.target)
      return a
    }}
  }
}
await search({url:new URL(import.meta.url),main:import.meta.main,round:'trail',keys,menu,drive,stop:3})
