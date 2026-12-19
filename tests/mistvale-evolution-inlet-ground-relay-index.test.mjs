import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {build,root} from '../scripts/mistvale-evolution-inlet-ground-relay-index.mjs'
const key='97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964',dir=join(root,key)
const records=get(dir,'records'),frames=new Map(get(dir,'signals').map(t=>[t.id,t]))
const eq=assert.deepEqual
test('recheck four archived seats, all 29 receipts, their historical parents and prefix observations',()=>{
  const s=build(key)
  eq(s.stats,{attempts:83,unique:42,wins:2,unresolved:3})
  eq(s.streams.relay,{attempts:16,added:5,wins:1})
  eq(s.streams.post,{attempts:3,added:3,wins:1})
  eq(records.map(r=>r.priorUnique),[7,7,5,5])
  for(const r of records){
    eq(r.attempts.filter(t=>t.weight).length,r.traces.length)
    eq(r.traces.slice(0,r.priorUnique).some(t=>t.win),false)
    for(const a of r.attempts.slice(r.prior)){
      eq(a.frames.opening,r.opening)
      assert.ok(r.attempts.some(t=>t.link===a.control))
      if(a.diff)eq(frames.get(a.frames.fork).offset,a.diff.offset)
      else eq(a.frames.fork,null)
    }
  }
})
test('two wins stay distinct but only the six-loss route is on the frontier',()=>{
  const r=records[0],of=arm=>r.attempts.find(t=>t.arm===arm)
  eq([r.i,r.seat,r.rescued],[432009,1,true])
  eq(r.traces.filter(t=>t.win).map(t=>[t.rounds,t.losses]),[[9,6],[9,7]])
  eq(r.frontier,[of('strict-1').hash])
  eq(of('charge-delegate').frames.fork,of('charge-omit').frames.fork)
  eq(of('supply-delegate').diff.offset,246)
  eq(of('charge-omit').diff.offset,249)
  eq(of('charge-delegate').control,of('strict-1').link)
})
