import test from 'node:test'
import assert from 'node:assert/strict'
import {supported,history,prefix,turnCache} from '../scripts/mistvale-evolution-inlet-polish-cache.mjs'
import {totals,compare} from '../scripts/mistvale-evolution-inlet-polish-cache-bench.mjs'

test('only known limited controllers can be recreated at a turn boundary',()=>{
  for(const arm of ['base','guild','line','caravan','foundry'])
    assert.equal(supported('leaders/limited/3',arm),true)
  assert.equal(supported('eliminate/limited/2','base'),true)
  for(const group of ['eliminate/open/4','leaders/open/2','other/limited/3'])
    assert.equal(supported(group,'base'),false)
  assert.equal(supported('eliminate/limited/4','prior'),false)
  assert.throws(()=>turnCache(null,null,null,0,'leaders/open/3','base'),/Unsupported/)
  assert.throws(()=>turnCache(null,null,{config:{townLimits:{actions:1},seed:0x80000000}},
    0,'leaders/limited/2','guild'))
})

test('preserve the chronological prefix and reject duplicate, invalid or pre-contact edits',()=>{
  const a={round:7,method:'advance'},b={round:9,method:'cover'},c={round:13,method:'finish'}
  const edits=[a,b,c],past=history(edits,9)
  assert.deepEqual(past,[a])
  past[0].round=5
  assert.equal(edits[0].round,7)
  assert.throws(()=>history([a,a]))
  assert.throws(()=>history([b,a]))
  assert.throws(()=>history([{round:4,method:'rotate'}]))
  assert.throws(()=>history([{round:8,method:'unknown'}]))
  assert.throws(()=>history([{round:9.5,method:'finish'}]))
})

test('discard orders and observations on the resumed command, isolating all replay buffers',()=>{
  const action={kind:'economy',op:'buy',type:'gem',amount:1}
  const one={data:{trace:[[0,6,action],[1,6,{kind:'end'}],[0,7,{kind:'end'}]]},
    orders:[[{offset:0,action},{offset:2}],[]],observations:[{offset:1,value:{cash:20}},{offset:2,value:{cash:12}}]}
  const copy=prefix(one,2)
  assert.deepEqual(copy.trace,one.data.trace.slice(0,2))
  assert.deepEqual(copy.orders,[[{offset:0,action}],[]])
  assert.deepEqual(copy.observations,[one.observations[0]])
  copy.orders[0][0].action.amount=7
  copy.observations[0].value.cash=0
  assert.equal(one.data.trace[0][2].amount,1)
  assert.equal(one.observations[0].value.cash,20)
  assert.throws(()=>prefix(one,-1))
  assert.throws(()=>prefix(one,3))
})

test('full replay and winner confirmation remain payable even with a warm cache',()=>{
  const attempts=[true,false].map(accepted=>({accepted,receipt:{repairs:0},
    outcome:{actions:100},decisions:25,offset:75}))
  const rows=[{initial:90,attempts}]
  const timing=[{initial:{ms:90},attempts:attempts.map(()=>({full:{ms:100},cached:{ms:25},replay:{ms:10}}))}]
  assert.deepEqual(totals(rows),{trials:2,accepted:1,full:200,suffix:50,initial:90,saved:150,
    netSaved:60,redecideAccepted:100,replayed:200,repairs:0})
  assert.deepEqual(compare(rows,timing,'ms'),{baseline:200,suffix:50,initial:90,nativeCheck:20,
    additionalAccepted:110,warm:4,includingInitial:1.429,withChecks:1.222})
  assert.ok(totals([{initial:200,attempts}]).netSaved<0)
})
