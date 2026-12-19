import test from 'node:test'
import assert from 'node:assert/strict'
import {posture} from '../scripts/mistvale-evolution-ledger-watch.mjs'
import {allow} from '../scripts/mistvale-evolution-ledger-ablate.mjs'
const p={direct:0,urgent:false,fronts:2,pressure:.42,players:4,round:6,hp:1,army:8,
  firing:false,eta:3,gold:18}
const state={strong:true,deployment:{before:{screens:0,risk:22,evasion:22},after:{screens:1,risk:18,evasion:30}}}
const attack={targets:2,visible:2,canWind:true,army:8,funds:115,eta:2.5,far:3}
test('a new direct threat preempts an expedition, except for a local finishing line',()=>{
  const danger={p:{...p,direct:1},state}
  assert.equal(posture({p,state},null,attack,{}),'focus')
  assert.equal(posture(danger,null,attack,{}),'guard')
  assert.equal(posture(danger,{target:3},attack,{}),'finish')
  assert.equal(posture({...danger,state:{strong:false}},null,attack,{}),'base')
})
test('the response is recomputed from the new objective, reach and available force',()=>{
  const now={p,state}
  assert.equal(posture(now,null,{...attack,army:10},{}),'split')
  assert.equal(posture(now,null,{...attack,army:10,visible:1},{}),'focus')
  assert.equal(posture(now,null,{...attack,army:10,far:6},{}),'focus')
  assert.equal(posture(now,null,{...attack,canWind:false},{}),'bank')
  assert.equal(posture(now,null,attack,{attack:5,bank:4}),'base')
})
test('a quiet turn may save in a free-for-all, without freezing the next turn',()=>{
  const under=changes=>posture({p:{...p,...changes},state},null,null,{})
  assert.equal(under({}),'bank')
  assert.equal(under({players:2}),'base')
  assert.equal(under({army:3}),'base')
  assert.equal(under({gold:40}),'base')
  assert.equal(under({firing:true}),'base')
  assert.equal(posture({p,state},null,null,{bank:5}),'base')
  assert.equal(posture({p:{...p,round:9},state},null,null,{bank:5}),'bank')
})
test('ablation separates new screens from personal defense and from resource holds',()=>{
  const d=state.deployment
  assert.equal(allow('guard','screen',d),true)
  assert.equal(allow('guard','screen',{...d,before:{screens:1}}),false)
  assert.equal(allow('bank','screen',null),false)
  assert.equal(allow('bank','guard',null),false)
  assert.equal(allow('guard','bank',d),false)
  assert.equal(allow('guard','control',d),false)
  assert.equal(allow('bank','both',d),true)
})
