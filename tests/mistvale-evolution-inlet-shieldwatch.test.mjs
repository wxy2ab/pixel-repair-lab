import test from 'node:test'
import assert from 'node:assert/strict'
import {alarm,bolster,enabled,reserve} from '../scripts/mistvale-evolution-inlet-shieldwatch-policy.mjs'
import {picks} from '../scripts/mistvale-evolution-inlet-shieldwatch-run.mjs'

test('Select only the first unserved seat without a prior handoff in each batch',()=>{
  const rows=[
    {index:184,i:10,seat:2,uncovered:true},{index:184,i:10,seat:0,uncovered:true,decision:{round:9}},
    {index:184,i:8,seat:1,uncovered:false},{index:185,i:17,seat:0,uncovered:true},
    {index:184,i:10,seat:1,uncovered:true}]
  assert.deepEqual(picks(rows).map(t=>[t.index,t.i,t.seat]),[[184,10,1],[185,17,0]])
})
test('Preparation only for open three- and four-way leader games in range',()=>{
  const P={townLimits:v=>({actions:v.limit})}
  const go=(sides,round=5,limit=0,victory='leaders')=>enabled(P,{config:{sides,victory},round,limit})
  assert.equal(go(2),false)
  assert.equal(go(3),true)
  assert.equal(go(4,13),true)
  assert.equal(go(4,14),false)
  assert.equal(go(4,6,2),false)
  assert.equal(go(4,6,0,'eliminate'),false)
})
test('The public alarm can rise and clear as guards and visible threats change',()=>{
  const x={direct:0,wind:0,third:0,fog:1,round:7,move:4,adj:2,guard:0}
  const risk={x,hit:.04,dead:.03,risk:.06}
  assert.equal(alarm(risk),'exposed')
  x.guard=1
  assert.equal(alarm(risk),null)
  x.wind=1
  assert.equal(alarm(risk),'approach')
  x.direct=1
  assert.equal(alarm(risk),'alert')
  x.direct=x.wind=0
  assert.equal(alarm({...risk,dead:.11}),'alert')
})
test('Reserve protects 70 when available, caps preparation at 30, never increases funds',()=>{
  assert.deepEqual([0,40,70,81,117].map(reserve),[0,40,70,70,87])
})
test('Use paid supplies even when the spending budget is exhausted',()=>{
  const b={s:{bag:{potion:1}},lord:{hp:28}}
  const P={stats:()=>({hp:42}),usable:()=>true,v11Orders:{
    item:(_,item)=>({kind:'use',item}),funds:()=>51,craft:()=>assert.fail('unexpected purchase')}}
  assert.deepEqual(bolster(P,b,51),{kind:'use',item:'potion'})
  b.s.bag.potion=0
  assert.equal(bolster(P,b,51),undefined)
})
