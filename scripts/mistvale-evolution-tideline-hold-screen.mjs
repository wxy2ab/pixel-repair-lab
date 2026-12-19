// A live branch is armed by either a deadline or a confirmed disappearance
// immediately following our own attack. No earlier commands are imported.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {execute} from './mistvale-evolution-delta-mutate.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {mobilize} from './mistvale-evolution-estuary-scout.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {hire} from './mistvale-evolution-delta-cover.mjs'
import {sector,escort} from './mistvale-evolution-harbor-shield.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {restrict,duty} from './mistvale-evolution-harbor-retain.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'

export function originalTurn(M,ctx,base,record,risk,q){
  const aim=monitor(M,ctx,base,record,{...styles.contact.strike,minimum:q.minimum,keep:q.keep})
  const assault=execute(M,ctx,aim,record,q.build)
  const move=q.march?mobilize(M,ctx,assault,record,q.march):assault
  const cover=shelter(M,ctx,move,risk,responses[q.guard],record)
  return rebuild(M,ctx,v=>v.round>=q.at?cover(v):move(v),record,repairs[q.rebuild])
}
export function order(history){
  return history.filter(t=>t.report.kills).sort((a,b)=>b.report.kills-a.report.kills||
    b.report.alive-a.report.alive||a.result.losses-b.result.losses)
}
export function menu(history){
  const group=order(history),t=group[0],r=t.report,n=t.n
  const kill=r.own.find(e=>e.removed).round
  const start=Math.max(3,Math.min(kill,r.early??kill)-1)
  return [
    {n,q:{after:true,start:kill,mode:'regroup',keep:16,duration:3}},
    {n,q:{after:true,start:kill,mode:'counter',kind:'rider',bias:0,delay:true}},
    {n,q:{after:false,start,mode:'refuge',lane:'conceal',role:'left',gear:'wind',duration:4}},
    {n,q:{after:false,start,mode:'picket',keep:56,duration:3}}
  ]
}
export function guard(M,ctx,base,q){
  return live=>{
    const round=live.round
    if(round<q.start||round>=q.start+q.duration)return base(live)
    let turn,n=0
    const sent=new Set(),held=new Set()
    function plan(v){
      const b=situation(M,v)
      if(!b)return
      const {lord,s}=b,{lesson,craft,item}=M.v11Orders
      const buy=(k,equip=false)=>M.usable(s,lord,k)?item(lord,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,q.keep)
      const aid=lord.hp+10<M.stats(lord).hp&&buy('potion')
      if(aid)return aid
      const outfit=(!lord.gear&&buy('cloak',true))||lesson(s,lord,'vigor',q.keep)||
        (lord.gear==='cloak'&&lesson(s,lord,'temper',q.keep))
      if(outfit)return outfit
      for(const i of duty(M,b,true))held.add(i)
      if(sent.size<2){
        const step=escort(M,b,sector(M,b),sent)
        if(step){sent.add(step.id);held.add(step.id);return step}
      }
      if(M.v11Orders.funds(s)>q.keep+20){
        const a=hire(M,v,b,true)
        if(a)return a
      }
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length)
        return {kind:'order',order:'ward',id:lord.id}
    }
    return {next(v=live){
      if(!turn&&n++<22){
        const a=plan(v)
        if(a){ctx.notify({stage:'tideline',round,action:a,why:q.mode});return a}
      }
      const view=restrict(v,[...held])
      turn??=base(view)
      return turn.next(view)
    }}
  }
}
export function branch(M,initial,after,q,retired){
  let watch,active=false
  return live=>{
    let turn
    return {next(v=live){
      if(watch){
        if(!M.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0)){
          retired.add(watch.side)
          if(q.after&&!active){active=true;turn=null}
        }
        watch=null
      }
      if(!q.after&&v.round>=q.start)active=true
      turn??=(active?after:initial)(v)
      const a=turn.next(v)
      if(a.kind==='attack')watch=M.v4Visible(v).units.find(t=>t.side&&t.type==='leader'&&t.id===a.target)
      return a
    }}
  }
}
export function drive(M,ctx,base,record,risk,p,q){
  const initial=originalTurn(M,ctx,base,record,risk,p)
  const retired=new Set()
  let next
  if(q.mode==='refuge'){
    next=budget(M,ctx,initial,{...q,mode:q.gear,span:q.duration})
  }else if(q.mode==='counter'){
    const proxy=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),retired,q)}})
    next=rush(proxy,ctx,base,{...q,at:q.start,save:0})
  }else{
    const cover=q.after?monitor(M,ctx,base,record,styles.contact.strike):initial
    next=guard(M,ctx,cover,q)
  }
  const reset=rebuild(M,ctx,next,record,{...repairs.split,start:q.start+1})
  return branch(M,initial,reset,q,retired)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'screen',menu,drive})
