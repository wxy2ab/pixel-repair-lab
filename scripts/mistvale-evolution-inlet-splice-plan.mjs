// Work on the strongest known winning suffix, or a previously untried
// correction to a loss. If the initial menu is exhausted, a *failed*
// intervention can be the starting point of another search.
import assert from 'node:assert/strict'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {rank,label} from './mistvale-evolution-inlet-splice-rank.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
const eq=assert.deepEqual
export const id=edit=>edit.offset+'/'+edit.k
export function choose(s,climb){
  const {seat}=climb,r=s.rows[seat]
  eq([r.seat,climb.b],[seat,r.b])
  const tried=r.trials.map(t=>id({offset:t.offset,k:t.k}))
  const raw=r.events.reduce((n,e)=>n+alternatives(e).length,0)
  assert.ok(new Set(tried).size===tried.length&&raw>=tried.length)
  if(climb.start){
    const last=climb.steps.at(-1)
    const skip=last.accepted?[]:last.trials.map(t=>id(t.edit))
    if(last.accepted||last.choices>skip.length){
      return {mode:'extend',seat,plan:climb.end.plan,b:climb.end.y,link:climb.end.link,skip}
    }
    if(!r.b.win||raw===tried.length)return null
  }
  if(raw>tried.length){
    return {mode:r.b.win?'refine':'rescue',seat,plan:[],b:r.b,link:r.baseline,skip:tried}
  }
  if(r.b.win||!r.trials.length)return null
  // A losing probe is not accepted as a solution. It only opens a new
  // decision point. No new outcomes are used here.
  const first=r.trials.slice().sort((a,b)=>a.offset-b.offset)[0]
  assert.ok(!first.y.win)
  const shot=s.ref.one.data.trace.slice(0,first.offset).filter(([k,,a])=>k===seat&&a.kind==='attack').length
  const e=r.events[first.ordinal]
  const edit={shot,offset:first.offset,round:e.round,prior:e.prior,k:first.k,action:first.a}
  return {mode:'second',seat,plan:[edit],b:first.y,link:first.link,skip:[]}
}
export function schedule(model,job,options){
  const {plan,b,skip}=job,seen=new Set(skip),fresh=options.filter(t=>!seen.has(id(t.edit)))
  eq(options.length-fresh.length,seen.size)
  const best=rank(model.weights,b,fresh,plan.at(-1),b.win?'full':'fork')
  const byTime=best.slice().sort((a,z)=>a.offset-z.offset)
  // On a flat run widen across phases instead of only trying neighbors.
  const lead=b.win&&!model.learnedFirst?byTime[0]:best[0]
  const order=new Set()
  if(lead){
    order.add(lead)
    if(model.dry>=2){
      const far=best.find(t=>Math.abs(fresh[t.index].edit.round-fresh[lead.index].edit.round)>=3)
      if(far)order.add(far)
    }
    order.add(byTime[0]);order.add(best[0])
    if(best.length>1)order.add(byTime.at(-1))
    for(const t of best)order.add(t)
  }
  return [...order].map(t=>({edit:fresh[t.index].edit,v:t.v,prediction:t.prediction}))
}
export function cap(model,b){
  // Include one traversal of the parent in the budget.
  return b.actions*(b.win?2:model.dry>=2?4:3)
}
export function training(job,attempts,players){
  // A proof of non-improvement is valid only for this parent. It says
  // nothing about the winner or remaining work. No incomplete outcome
  // is used to fit cost or quality.
  const complete=attempts.filter(t=>t.y)
  return complete.map(t=>label(job.b,t.y,t.pick.v,3/players/complete.length))
}
export function result(job,attempts){
  const final=attempts.at(-1)
  const improved=!!final?.y&&improves(job.b,final.y)
  return {changed:improved,link:improved?final.link:job.link,y:improved?final.y:job.b,
    plan:improved?[...job.plan,final.pick.edit]:job.plan}
}
