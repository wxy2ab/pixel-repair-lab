import test from 'node:test'
import assert from 'node:assert/strict'
import {forecast,replay,update} from '../scripts/mistvale-evolution-relief-reaction.mjs'
import {policy} from '../scripts/mistvale-evolution-relief-trial.mjs'

const bids=[{press:.42},{press:.09}]
const sample={terrain:'a',id:'a/1',bids,budget:{win:true},pressure:{win:true},flank:{win:false},
  observed:{budget:{pressure:'press',flank:'quiet'},pressure:{pressure:'press',flank:'quiet'},
    flank:{pressure:'quiet',flank:'press'}}}
test('the same opponent can retaliate differently when targeted',()=>{
  const m=update({},[{m:'flank',side:'flank',hit:true},{m:'pressure',side:'flank',hit:false}])
  const a=forecast(m,bids)
  assert.equal(a.table.pressure.flank.pooled,a.table.flank.flank.pooled)
  assert.ok(a.table.pressure.flank.conditional<a.table.flank.flank.conditional)
  assert.equal(forecast(m,null),null)
})
test('observe outcomes only after the same map finishes all rotations',()=>{
  const {log,summary}=replay([sample,{...sample,id:'a/2'},{...sample,id:'b/1',terrain:'b'}])
  assert.deepEqual(log[0].prediction,log[1].prediction)
  assert.notDeepEqual(log[1].prediction,log[2].prediction)
  assert.equal(summary.n,12)
  assert.equal(summary.quietToPress,3)
  assert.equal(log[0].action,'budget')
  assert.throws(()=>forecast({},[{press:2},{press:.1}]))
})
test('the development rule leaves elimination unchanged and has no per-seat exception',()=>{
  for(const n of [2,3,4]){
    assert.equal(policy(n,'eliminate'),'staged')
    assert.equal(policy(n,'leaders'),n===2?'muster':'flank')
  }
  assert.throws(()=>policy(5,'leaders'))
  assert.throws(()=>policy(2,'other'))
})
