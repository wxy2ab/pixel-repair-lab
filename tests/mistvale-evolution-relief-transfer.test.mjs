import test from 'node:test'
import assert from 'node:assert/strict'
import {warm,update} from '../scripts/mistvale-evolution-relief-next.mjs'
import {rank} from '../scripts/mistvale-evolution-relief-compare.mjs'

const snapshot={4:{pressure:{rescues:0,actions:2000},flank:{rescues:2,actions:3000,wins:5}}}
const play=(k,win,actions)=>({k,score:{win,actions}})
test('charge the observed action cost and do not invent labels after first win',()=>{
  const inherited=warm(snapshot)
  assert.equal(Object.hasOwn(inherited[4].flank,'wins'),false)
  assert.equal(rank(inherited,4,true),'flank')
  const block=[{terrain:'X',players:4,attempts:[play('flank',true,80)]},
    {terrain:'X',players:4,attempts:[play('flank',false,60),play('pressure',true,45)]}]
  const after=update(inherited,block)
  assert.deepEqual(after[4].flank,{rescues:3,actions:3140})
  assert.deepEqual(after[4].pressure,{rescues:1,actions:2045})
  assert.equal(inherited[4].flank.rescues,2)
})
test('reject repeated or unnecessary trials and partially updated rotation ordering',()=>{
  const state=warm(snapshot)
  const submit=attempts=>update(state,[{terrain:'Y',players:4,attempts}])
  assert.throws(()=>submit([play('flank',true,1),play('pressure',true,1)]))
  assert.throws(()=>submit([play('flank',false,1),play('flank',true,1)]))
  assert.throws(()=>submit([play('pressure',false,1)]))
})
