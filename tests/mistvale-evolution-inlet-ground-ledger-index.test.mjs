import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {build,examples,parent,readSnapshot,replay} from '../scripts/mistvale-evolution-inlet-ground-ledger-index.mjs'

const key='f1a9d39f75690c43184ead33d0200b9aa6d73f237396f96a90d01e5c317be502'
const {records,signals,samples,summary}=readSnapshot(key)
const eq=assert.deepEqual
test('the pinned 24-seat cut stays reproducible when its producers advance',()=>{
  eq(build(key),summary)
  eq([summary.totals.attempts,summary.totals.unique,summary.totals.wins,summary.unresolved.length],[271,232,40,3])
  const prior=get(join(home,'../inlet-ground-recheck/index',parent),'records')
  for(const [n,r] of records.entries())eq(r.attempts.slice(0,prior[n].attempts.length),prior[n].attempts)
})
test('all receipt labels match, with one sample per terrain, designated seat and trajectory',()=>{
  const unique=new Map(samples.map(t=>[t.id,t]))
  eq(unique.size,232)
  for(const r of records){
    eq(examples(r).length,r.traces.length)
    for(const t of r.attempts){
      const id=digest([r.map.terrain,r.seat,t.hash]),sample=unique.get(id)
      const one=replay(r,t.link)
      eq(sample.label,terminal(one.data,r.seat))
      if(t.trigger)eq(one.data.trace[t.trigger.offset],[r.seat,t.trigger.round,t.trigger.action])
      if(t.weight)eq(t.link,sample.link)
    }
  }
})
test('distinguish a switch from a notified action, and check the second fork of chase-0',()=>{
  const patience=records.flatMap(r=>r.attempts.filter(t=>t.stream==='ground-patience'))
  eq([patience.length,patience.filter(t=>t.switched).length,patience.filter(t=>t.trigger).length],[6,6,2])
  const r=records.find(t=>t.i===432604)
  const chase=r.attempts.find(t=>t.arm==='chase-0'),other=r.attempts.find(t=>t.arm==='march-1')
  const {control,finish,branch,fork}=chase.continuation
  eq([control,finish.offset,branch.offset,finish.value.x.round],[other.link,1680,1680,17])
  const point=signals.find(t=>t.id===fork)
  for(const [t,action] of [[chase,branch.now],[other,branch.was]]){
    const {trace}=replay(r,t.link).data
    eq(digest(trace.slice(0,branch.offset)),point.prefix)
    eq(trace[branch.offset],action)
  }
  eq(r.frontier,[chase.hash])
})
