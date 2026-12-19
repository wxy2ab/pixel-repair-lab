import test from 'node:test'
import assert from 'node:assert/strict'
import {receipt,lesson,train} from '../scripts/mistvale-evolution-inlet-lookout-feedback.mjs'
import {check} from '../scripts/mistvale-evolution-inlet-lookout-veto.mjs'
const pred={p:{lookout:.08,core:.72},arms:[{k:'focus',save:.36,drop:.58,late:0,timeout:0}]}
const t={pred,players:2,round:10,observed:10,offset:3,routes:{lookout:'focus'},
  results:{base:{win:true,actions:9},get focus(){throw Error('unpaid terminal')}},
  call:{log:[{a:'focus',status:'cap',prefix:3,paid:15}],spent:18}}
test('an unfinished application only teaches continuation risk, never supplies a win or loss label',()=>{
  const row=lesson(t,.1,receipt(t))
  assert.equal(row.err,null)
  assert.equal(row.base,.92)
  assert.equal(train([row],.1).complete,0)
  assert.throws(()=>receipt({...t,call:{...t.call,spent:19}}))
})
test('completed interventions recalibrate a trigger without creating new proposals',()=>{
  const real={...t,call:{spent:10,log:[{a:'focus',status:'miss',prefix:3,paid:7}]},
    results:{base:t.results.base,focus:{win:false,actions:10}}}
  const row=lesson(real,.1,receipt(real))
  assert.ok(Math.abs(row.err-.42)<1e-6)
  const before=train([],.1),after=train(Array(8).fill(row),.1)
  assert.equal(check(before.model,pred,2,0).k,'focus')
  assert.equal(check(after.model,pred,2,0).k,'base')
  assert.equal(check(after.model,null,2,0).k,'base')
  assert.equal(check(after.model,{...pred,p:{core:.1,lookout:.98}},2,0).k,'base')
})
