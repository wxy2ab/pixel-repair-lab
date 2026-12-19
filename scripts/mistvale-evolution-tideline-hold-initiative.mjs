// Repeated one-round collapses after successful strikes call for a
// different rendezvous before contact. Compare screening a single runner
// with moving a second group while the first approaches its firing lane.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {originalTurn,order} from './mistvale-evolution-tideline-hold-screen.mjs'
import {keys as done} from './mistvale-evolution-tideline-hold-timed.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'

export const keys=[...done,'ba92250e25bca390e7f379a0f47b3e3d8ab34eb46982b735fc850d06e54f1af4']
export function menu(history,paid){
  const group=order(history),top=group[0],second=group.at(-1)
  const make=(t,mode,extra)=>{
    const earliest=Math.min(t.report.hit,t.report.early??20)
    const fire=Math.max(4,Math.min(7,earliest-1))
    const start=Math.max(2,Math.min(fire-1,earliest-2))
    return {n:t.n,q:{mode,fire,start,after:false,axis:0,size:4,wind:true,guard:false,bias:0,delay:true,...extra}}
  }
  const attack=paid.some(t=>t.report.kills>1)?'wings':'counter'
  return [
    make(top,'squad',{delay:false,attack}),make(second,'flank',{far:true,axis:-1,attack}),
    make(top,'charge',{kind:'rider',delay:false,attack:'wings'}),
    make(top,'screen',{guard:true,axis:1,attack:'counter'}),
    make(second,'decoy',{size:5,delay:false,attack:'counter'}),
    make(top,'stall',{kind:'far',far:true,attack:'wings'}),
    make(top,'column',{size:2,axis:1,attack:'wings'}),
    make(second,'rapid',{fire:4,start:2,kind:'bow',attack:'counter'})
  ]
}
export function drive(M,ctx,base,record,risk,p,q){
  const initial=originalTurn(M,ctx,base,record,risk,p)
  const proxy=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),new Set(),q)}})
  const fallback=monitor(M,ctx,base,record,styles.contact.strike)
  const chase=q.kind?rush(proxy,ctx,fallback,{...q,at:q.fire,save:q.fire-q.start}):wings(proxy,ctx,fallback,q)
  const advance=q.mode==='decoy'||q.mode==='column'?budget(M,ctx,chase,{start:q.fire-1,span:4,mode:'cover',
    lane:q.mode==='decoy'?'lateral':'column',role:'left'}):chase
  const shield=shelter(M,ctx,advance,risk,responses.brace,record)
  const opening=v=>v.round<q.start?initial(v):shield(v)
  const plan=afterKill(M,ctx,base,record,risk,opening,q.attack)
  return rebuild(M,ctx,plan,record,{...repairs.split,start:12})
}
await run({url:new URL(import.meta.url),main:import.meta.main,keys,stage:'initiative',menu,drive,stop:true})
