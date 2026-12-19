// The candidate menu is from the archived parent only. Keep the observed
// child labels outside the ranking API. Identical paid prefixes and tied
// hits are checked against the old budget implementation by the bench.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {vector,label} from './mistvale-evolution-inlet-splice-rank.mjs'
const eq=assert.deepEqual
export function pool(input){
  const {s,dir,rows,seal}=input,{m}=s
  const labels=get(dir,'labels')
  eq(digest(labels),seal.labels)
  const training=[],roots=[],parents=[]
  let index=0
  for(const r of s.rows){
    const {seat,b}=r
    for(const t of r.trials){
      const e=r.events[t.ordinal]
      const x=features(m.config,e,t.k),edit={round:e.round,offset:e.offset,prior:e.prior,action:t.a}
      training.push(label(b,t.y,vector(b,{edit,x}),3/m.players/r.trials.length))
    }
    const climb=rows[seat]
    eq([climb.seat,climb.b],[seat,b])
    if(!climb.start)continue
    const start=s.traces[seat].find(t=>t.q.link===climb.start.link).q
    let parent=start,last=climb.start.edit
    eq([terminal(start.one.data,seat),start.receipt.repairs],[climb.start.y,0])
    for(const [j,step] of climb.steps.entries()){
      const base=terminal(parent.one.data,seat)
      eq([parent.link,base],[step.link,step.y])
      const menu=[],results=[]
      let next
      for(const t of step.trials){
        const row=labels[index++]
        eq([row.i,row.seat,row.level,row.arm],[m.i,seat,j+1,t.arm])
        const edit=t.edit,x=row.v.slice(0,33)
        const q=verified(dir,seal.ticket,m,seat,t.arm)
        eq([q.link,q.receipt.repairs,terminal(q.one.data,seat),improves(base,t.y)],[t.link,0,t.y,t.better])
        const log=q.one.orders[seat].at(-1)
        verifyPrefix(parent.one.data,q.one.data,seat,edit,edit.action)
        eq([log.offset,log.why,features(m.config,log.event,log.why)],[edit.offset,edit.k,x])
        const entry={edit,x}
        menu.push(entry)
        results.push(t)
        training.push(label(base,t.y,vector(base,entry,last),3/m.players/step.trials.length))
        if(step.accepted===t.arm)next={q,edit}
      }
      if(j===0&&menu.length)roots.push({seat,b:base,previous:last,menu,results})
      eq(!!next,!!step.accepted)
      if(next){parent=next.q;last=next.edit}
    }
    eq([parent.link,terminal(parent.one.data,seat)],[climb.end.link,climb.end.y])
    parents.push({seat,one:parent.one,link:parent.link,b:climb.end.y,plan:climb.end.plan})
  }
  eq(index,labels.length)
  return {training,roots,parents}
}

export function charge(b,results,order,cap,cached){
  assert.ok(Number.isSafeInteger(cap)&&cap>=b.actions)
  eq([...order].sort((a,b)=>a-b),results.map((_,i)=>i))
  // Include one full parent traversal when rebuilding all checkpoints.
  const t={hit:0,first:0,rounds:0,losses:0,orders:cached?b.actions:0,partial:0,tried:0}
  for(const i of order){
    if(cap===t.orders)break
    const {edit,y}=results[i],cost=y.actions-(cached?edit.offset:0)
    assert.ok(Number.isSafeInteger(cost)&&cost>0)
    const remaining=cap-t.orders
    t.tried++
    t.orders+=Math.min(cost,remaining)
    if(remaining<cost){t.partial++;break}
    if(!improves(b,y))continue
    t.hit=1;t.first=+(t.tried===1)
    t.rounds=b.rounds-y.rounds;t.losses=b.losses-y.losses
    break
  }
  return t
}
