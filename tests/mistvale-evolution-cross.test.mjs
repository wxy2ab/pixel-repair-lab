import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {timedOrders,scheduleEvents} from '../scripts/mistvale-evolution-residual-policy.mjs'
import {combinations,nextPair,check} from '../scripts/mistvale-evolution-cross-policy.mjs'

const frame=(round,events)=>({at:round-1,round,frame:{events}})
const frames=[frame(2,{advance:'rally'}),frame(3,{squad:'rally',stock:'rally',rush:'rush'}),
  frame(4,{squad:'rally'}),frame(8,{squad:'rally'}),frame(10,{squad:'rally'})]
const losing=(turns=12,attacks=5)=>({win:false,turns,attacks})
const draft=(name,round=1)=>({edit:{a:{name},round},outcome:losing()})
const drafts=[draft('speed'),draft('guard')]
const orders=scheduleEvents(frames,[]).map(t=>({t,outcome:losing()}))

test('History rules out only the same decision on the same original path',()=>{
  const prior=round=>({kind:'order',name:'rally',round})
  const plan=scheduleEvents(frames,[{parent:0,move:prior(2)},{parent:2,move:prior(3)}])
  assert.equal(plan.length,17)
  const keys=plan.map(t=>[t.round,t.mode,t.duration].join('/'))
  assert.equal(new Set(keys).size,keys.length)
  assert.ok(!keys.includes('2/rally/3'))
  assert.ok(keys.includes('2/rally/2')&&keys.includes('3/rally/3')&&keys.includes('3/rush/3'))
  assert.ok(keys.indexOf('10/rally/3')<keys.indexOf('4/rally/3'))
  assert.deepEqual(scheduleEvents([{frame:null}],[]),[])
})

test('A timed order never leaves a patched controller after an error',()=>{
  const original=M.v1313Turn
  for(const n of [0,4,1.5])assert.throws(()=>timedOrders(n,()=>{}))
  for(const n of [1,2,3]){
    assert.throws(()=>timedOrders(n,()=>{assert.notEqual(M.v1313Turn,original);throw Error('stop')}),/stop/)
    assert.equal(M.v1313Turn,original)
  }
})

test('Pair search requires both independent controls and the same first post-draft trigger',()=>{
  const pairs=combinations(drafts,orders,frames)
  assert.equal(pairs.length,18)
  assert.ok(pairs.every(p=>orders[p.o].t.round<=3))
  assert.equal(combinations([draft('x',3)],orders,frames).length,3)
  assert.equal(combinations([draft('x',12)],orders,frames).length,0)
  assert.throws(()=>combinations([{...draft('x'),outcome:{win:true}}],orders,frames))
})

test('Priority adapts to outcomes and skips repeated or impossible starts',()=>{
  const pairs=combinations(drafts,orders,frames)
  const pick=history=>nextPair(pairs,drafts,orders,history)
  const pair=pick([])
  const loss={pair,outcome:losing(1,0),edits:[{},{}]}
  const alternative=pick([loss])
  assert.notEqual(alternative.d,pair.d)
  assert.notEqual(alternative.o,pair.o)
  const repeat=pick([{...loss,outcome:losing(80,200)}])
  assert.notDeepEqual(repeat,pair)
  assert.equal(repeat.d,pair.d)
  const same=pairs.filter(p=>p.d===pair.d&&p.rule.event===pair.rule.event)
  assert.equal(nextPair(same,drafts,orders,[{...loss,edits:[{}]}]),undefined)
})

test('A changed all-seat prefix is rejected even after rehashing the continuation',()=>{
  const trace=[[0,1,{kind:'recruit',type:'miner'}],[1,1,{kind:'end'}],[0,2,{kind:'move'}]]
  const row={seat:0,trace:[]}
  const control={edit:{a:{name:'speed'},choice:1,round:1,offset:0},suffix:structuredClone(trace)}
  const trial={trace,cost:{actions:3},edits:[{kind:'draft',round:1,choice:1},{kind:'order',round:2}],
    outcome:{win:false,winner:1,hash:traceHash(trace)},pair:{rule:{name:'speed'}}}
  check(row,trial,control)
  trace[1][2].kind='move'
  trial.outcome.hash=traceHash(trace)
  assert.throws(()=>check(row,trial,control))
})
