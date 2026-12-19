// Preserve a multi-kill opening through its final observed finish or
// switch to a smaller contingent at the first confirmed victory.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {originalTurn,order} from './mistvale-evolution-tideline-hold-screen.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'

const keys=['f14a92d1d757ad165cae824172a6630350ff3e0a774a15c931875144ee4bcfdd','520e59e71b9ff87966c8a12365df51426e54971faaa4b5f65643197b72ea05c9']
export function menu(history,paid){
  const group=order(history),top=group[0],last=group.at(-1)
  const e=paid.find(t=>t.q.mode==='wings')
  const make=(t,mode,count,extra={})=>{
    const start=t.report.own.filter(t=>t.removed)[count-1].round
    return {n:t.n,q:{mode,count,after:true,start,fire:start,wind:true,guard:false,axis:0,...extra}}
  }
  const size=e.report.own.length<=top.report.own.length?5:3
  return [
    make(top,'delay',top.report.kills,{size,delay:true,axis:1,bias:2}),
    make(last,'far',last.report.kills,{size:4,far:true,bias:-2}),
    make(top,'screen',top.report.kills,{size:4,bias:0,guard:true}),
    make(top,'flight',1,{size:3,bias:2,delay:false}),
    make(last,'lance',1,{kind:'single',bias:-2,delay:true})
  ]
}
export function drive(M,ctx,base,record,risk,p,q){
  const retired=new Set()
  const proxy=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),retired,q)}})
  const initial=originalTurn(M,ctx,base,record,risk,p)
  const team=q.mode==='lance'?rush(proxy,ctx,base,{...q,at:q.start,save:0}):wings(proxy,ctx,base,q)
  const cover=q.mode==='flight'?budget(M,ctx,team,{lane:'conceal',mode:'march',role:'right',start:q.start,span:4}):team
  const next=rebuild(M,ctx,shelter(M,ctx,cover,risk,responses.brace,record),record,{...repairs.return,start:q.start+2})
  let watch
  return live=>{
    let turn
    return {next(v=live){
      if(watch){
        if(!M.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0)){
          retired.add(watch.side)
          if(retired.size===q.count)turn=null
        }
        watch=null
      }
      turn??=(retired.size>=q.count?next:initial)(v)
      const a=turn.next(v)
      if(a.kind==='attack')watch=M.v4Visible(v).units.find(t=>t.side&&t.type==='leader'&&t.id===a.target)
      return a
    }}
  }
}
await run({url:new URL(import.meta.url),main:import.meta.main,keys,stage:'relay',menu,drive,stop:true})
