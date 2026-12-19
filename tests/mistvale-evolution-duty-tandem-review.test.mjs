import test from 'node:test'
import assert from 'node:assert/strict'
import {inspect,describe,compare} from '../scripts/mistvale-evolution-duty-tandem-review.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

function line(gun,guard,x){
  const rear={x,y:2,z:0},front={x,y:3,z:0}
  return {gun,guard,rear,front,actions:[{kind:'move',id:gun,...rear},{kind:'move',id:guard,...front}]}
}
function fixture(stages=['tandemRear','tandemGuard','tandemFire','tandemCounter']){
  const p=line(11,12,4),q=line(13,14,5)
  const a={terrain:'t',combat:325,events:[],trace:[],result:{winner:0}}
  function emit(g,stage,action,extra={}){
    g.events.push({stage,action,round:3,offset:g.trace.length,...extra})
    g.trace.push([0,3,action])
  }
  emit(a,'rear',p.actions[0],{plan:p})
  emit(a,'guard',p.actions[1])
  const b=structuredClone(a)
  for(const stage of stages){
    if(stage==='tandemRear')emit(b,stage,q.actions[0],{plan:q})
    else if(stage==='tandemGuard')emit(b,stage,q.actions[1],{common:{x:4,y:4},estimate:{danger:2}})
    else{
      const action={kind:'attack',id:stage==='tandemFire'?13:14,target:30}
      emit(b,stage,action,{shot:{action}})
    }
  }
  for(const g of [a,b]){
    g.trace.push([0,3,{kind:'end'}])
    g.hash=traceHash(g.trace)
  }
  return [a,b]
}
const result=(win,hash)=>({win,hash,timeout:false,rounds:10,actions:50,losses:0})

test('no second order requires an exact archive match, including outcomes and first-line annotations',()=>{
  const [a,b]=fixture([])
  assert.deepEqual(inspect(a,b,0),{attempts:[],change:null})
  for(const alter of [x=>x.result.winner=1,x=>x.events[0].stage='other',x=>x.trace[2][2].kind='move',x=>x.combat++]){
    const changed=structuredClone(b)
    alter(changed)
    assert.throws(()=>inspect(a,changed,0))
  }
  assert.equal(describe([]).completion,null)
  assert.equal(describe([]).directed.rate,null)
})
test('same first command can be shared with fallback, but no earlier divergence is admissible',()=>{
  const [a,b]=fixture()
  const t=inspect(a,b,0)
  assert.equal(t.change.offset,2)
  assert.equal(t.attempts[0].offset,2)
  a.trace.splice(2,0,b.trace[2])
  a.hash=traceHash(a.trace)
  assert.equal(inspect(a,b,0).change.offset,3)
  a.trace[0][2].x=8
  assert.throws(()=>inspect(a,b,0),/Divergence/)
})
test('interruption, guard-only follow-up and conventional attacks have distinct counts',()=>{
  const [a,b]=fixture(['tandemRear','tandemGuard','tandemCounter'])
  b.trace.splice(-1,0,[0,3,{kind:'attack',id:13,target:20}])
  b.trace.push([0,4,{kind:'attack',id:13,target:40}])
  b.hash=traceHash(b.trace)
  const full=inspect(a,b,0),abort=inspect(...fixture(['tandemRear']),0)
  assert.equal(full.attempts[0].attacks.length,2)
  const xs=[full,abort,inspect(...fixture([]),0)].map(t=>({...t,results:{first:{win:true},tandem:{win:true}}}))
  const stats=describe(xs)
  assert.deepEqual([stats.seats,stats.active,stats.untouched,stats.changed],[3,2,1,2])
  assert.deepEqual([stats.attempts,stats.completed,stats.interrupted,stats.completion],[2,1,1,.5])
  assert.deepEqual(stats.directed,{rear:0,guard:1,both:0,either:1,rate:1})
  assert.deepEqual(stats.sameTurn,{either:1,both:1})
})
test('cannot fire before the second guard, duplicate a stage, or reuse a first-line unit',()=>{
  for(const stages of [['tandemRear','tandemFire'],['tandemRear','tandemGuard','tandemCounter','tandemFire'],
    ['tandemRear','tandemRear'],['tandemGuard']]){
    assert.throws(()=>inspect(...fixture(stages),0))
  }
  const [a,b]=fixture()
  b.events[2].plan.guard=11
  assert.throws(()=>inspect(a,b,0))
})
test('paired budget includes every physical seat, including original wins and untouched games',()=>{
  const rows=[0,1].map(seat=>({i:612,players:2,seat,id:'612/'+seat,
    ...inspect(...(seat?fixture([]):fixture()),0),results:{shared:result(!seat,'s'),
      first:result(false,'f'),tandem:result(!seat,seat?'f':'t')}}))
  const s=compare(rows)
  assert.deepEqual(s.execution.gained,['612/0'])
  assert.equal(s.execution.untouched,1)
  assert.equal(s.live.all.pairs.tandemVsFirst.gained,1)
  assert.equal(s.offline.stats.all.pairs.tandemVsFirst.gained,0)
  for(const k of ['first','tandem']){
    assert.equal(s.offline.costs[k].games,4)
    assert.equal(s.offline.costs[k].actions,200)
  }
  assert.throws(()=>compare(rows.slice(1)),/Incomplete seat/)
})
