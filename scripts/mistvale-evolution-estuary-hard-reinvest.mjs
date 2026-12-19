// Reallocate one turn's defensive training allowance to the current
// assault team. Resume tracking an apparently vacant enemy fort afterward.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {keys as earlier,redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {driver} from './mistvale-evolution-cairn-deepen.mjs'
import {control} from './mistvale-evolution-toll-eval-control.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

export const keys=[...earlier,'8a0bff49cf3899da4185a1d32bac852042d28b96b2728636f5a4fff62e0a90ad']
export function menu(prior){
  const candidates=prior.filter(t=>t.proposal&&t.report.own.length)
  const timing=t=>Math.min(...t.report.own.filter(e=>e.left>0).map(e=>e.left+e.round))
  const t=candidates.sort((a,b)=>timing(a)-timing(b))[0],origin=t.proposal
  const start=t.report.own[0].round
  const plans=[]
  for(const spend of ['free','bow','mage','march']){
    for(const style of ['single','rider','bow','wings']){
      const q={origin,start,spend,style,at:start+1,kind:style,save:0,bias:0,delay:style==='bow'}
      plans.push(q)
    }
  }
  return plans
}
export function drive(M,ctx,spec,record,risk,q){
  const keep=driver(M,ctx,spec,record,risk,q.origin)
  const base=control(M,ctx,spec),P=masked(visible(M)),removed=new Set()
  const proxy=Object.create(P,{v7Context:{value:s=>redirect(P.v7Context(s),removed,q)}})
  const assault=policy(M,ctx,base,record,()=>q.origin.q.arm)
  const chase=q.style==='wings'?wings(proxy,ctx,base,{start:q.at,fire:q.at,axis:0,size:5,wind:true}):rush(proxy,ctx,base,q)
  let watch
  return live=>{
    const round=live.round
    if(round<q.start)return keep(live)
    let turn,n=0
    return {next(v=live){
      if(watch){
        if(!P.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0))removed.add(watch.side)
        watch=null
      }
      if(!turn&&round===q.start&&q.spend!=='free'&&n++<18){
        const {friends,s}=situation(P,v)
        const foe=P.v7Context(s).ranked.find(t=>t.goal)?.goal
        const mage=q.spend==='mage'
        const u=foe&&friends.filter(u=>!u.acted&&P.stats(u).reach>1).sort((a,b)=>{
          const rank=t=>P.distance(t,foe)+20*Number(!!P.stats(t).attacks[0].magic!==mage)
          return rank(a)-rank(b)
        })[0]
        const action=u&&P.v11Orders.lesson(s,u,q.spend==='march'?'temper':'flurry',60)
        if(action){
          ctx.notify({stage:'reinvest',round,action})
          return action
        }
      }
      turn??=(round===q.start?assault:chase)(v)
      const a=turn.next(v)
      if(a.kind==='attack')watch=P.v4Visible(v).units.find(u=>u.side&&u.id===a.target&&u.type==='leader')
      return a
    }}
  }
}
await search({url:new URL(import.meta.url),main:import.meta.main,round:'reinvest',keys,menu,drive,stop:3})
