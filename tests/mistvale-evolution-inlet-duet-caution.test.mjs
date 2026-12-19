import test from 'node:test'
import assert from 'node:assert/strict'
import {pair} from '../scripts/mistvale-evolution-inlet-duet-guard.mjs'
import {evidence,active} from '../scripts/mistvale-evolution-inlet-duet-survival.mjs'
import {proposal,label,late,fit} from '../scripts/mistvale-evolution-inlet-duet-caution.mjs'
import {width} from '../scripts/mistvale-evolution-inlet-rung-policy.mjs'
import {size,accept,vector} from '../scripts/mistvale-evolution-inlet-rung-stop-policy.mjs'

const v=level=>vector(Array(width).fill(-2),level)
test('a slower win is never a veto label and an unproven veto stays in shadow',()=>{
  const prior={y:{win:true,losses:10,rounds:10}}
  const last={result:{y:{win:true,losses:11,rounds:11}},v:v(2)}
  assert.equal(evidence({prior,last}).allow,true)
  last.result.y.win=false
  assert.equal(evidence({prior,last}).allow,false)
  prior.y.win=false
  assert.equal(evidence({prior,last}),null)
  assert.equal(active([]),false)
  assert.equal(active([.25,-.25]),false)
  assert.equal(active([.25,-.5]),false)
  assert.equal(active([.25,-.5,.333]),true)
})
test('early attacks cannot be censored even by a strongly negative score',()=>{
  const original={weights:Array(size).fill(4),threshold:1}
  const model=late(original)
  for(const level of [0,1])assert.equal(accept(model,v(level)),true)
  assert.equal(accept(model,v(2)),false)
  assert.equal(original.weights[width],4)
  assert.deepEqual(pair({duet:1},model),{duet:1,stop:model})
  assert.throws(()=>pair({},{...model,seat:1}))
  assert.throws(()=>pair({}, {...model,weights:[NaN,...model.weights.slice(1)]}))
})
test('a movement route cannot borrow the outcome of an attack-only continuation',()=>{
  const b={win:false},y={win:true},row={seat:1,b,link:'movement',y}
  const changes=[{level:1,offset:5,result:{link:'short',y:b}},
    {level:2,offset:8,result:{link:'long',y},v:v(2)}]
  const history={seat:1,start:{y:b},changes}
  assert.equal(proposal(row,history),null)
  const q=proposal({...row,link:'long'},history)
  assert.equal(q.prior.link,'short')
  assert.equal(label(q.last,q.prior).allow,true)
  assert.equal(label({...q.last,result:{y:b}},q.prior),null)
  assert.equal(label({...q.last,result:{y:b}},{y}).allow,false)
  assert.throws(()=>proposal({...row,link:'long',y:b},history))
})
test('incompatible stopping examples leave the attack path intact',()=>{
  const row={v:v(2),allow:false}
  assert.equal(accept(fit([row]).stop,row.v),false)
  const conflict=fit([row,{...row,allow:true}])
  assert.equal(conflict.feasible,false)
  assert.equal(accept(conflict.stop,row.v),true)
  assert.throws(()=>fit([{v:v(1),allow:true}]))
})
