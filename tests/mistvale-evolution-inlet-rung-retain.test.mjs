import test from 'node:test'
import assert from 'node:assert/strict'
import {adjust,labels} from '../scripts/mistvale-evolution-inlet-rung-retain.mjs'
import {size,accept} from '../scripts/mistvale-evolution-inlet-rung-stop-policy.mjs'
import {fit} from '../scripts/mistvale-evolution-inlet-rung-stop-learn.mjs'
import {publicModel} from '../scripts/mistvale-evolution-inlet-rung-web.mjs'
const v=i=>Array.from({length:size},(_,k)=>Number(k===0||i===k))
test('stop at the first action excluded from the verified prefix, leave later actions unconstrained',()=>{
  const rows=[v(1),v(2),v(3),v(4)]
  const examples=labels(rows,2)
  assert.deepEqual(examples.map(t=>t.allow),[true,true,false])
  const initial=fit([]),copy=structuredClone(initial)
  const revised=adjust(initial,examples)
  assert.deepEqual(examples.map(t=>accept(revised,t.v)),[true,true,false])
  assert.deepEqual(initial,copy)
  assert.deepEqual(labels(rows,0).map(t=>t.allow),[false])
  assert.throws(()=>labels(rows,5))
})
test('incompatible constraints fail closed, identical repeated labels have no effect',()=>{
  const stop=fit([]),one=labels([v(1)],1)
  assert.deepEqual(adjust(stop,[]),stop)
  assert.equal(adjust(stop,[...one,...labels([v(1)],0)]),null)
  assert.deepEqual(adjust(stop,one),adjust(stop,one.concat(one)))
  assert.throws(()=>adjust(stop,[{v:[NaN],allow:true}]))
})
test('the exported scorer cannot receive the search labels or the body of a trajectory',()=>{
  const m={margin:.04,margin2:.02,penalty:1.25,mix:0,maxLoss:.22,live:null,heads:Array(4).fill(null)}
  assert.deepEqual(publicModel({...m,rescue:[1],seed:123,labels:[],trace:[],score:5}),m)
  assert.throws(()=>publicModel({...m,heads:[[1],[1],null,null]}))
  assert.throws(()=>publicModel({...m,penalty:NaN}))
})
