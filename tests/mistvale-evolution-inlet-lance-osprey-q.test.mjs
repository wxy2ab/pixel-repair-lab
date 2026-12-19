import test from 'node:test'
import assert from 'node:assert/strict'
import {stream,summarize} from '../scripts/mistvale-evolution-inlet-lance-osprey-q.mjs'
import {collect} from '../scripts/mistvale-evolution-inlet-lance-osprey-vault.mjs'
const eq=assert.deepEqual
test('Paired estimates count both directions and timeouts in the denominator',()=>{
  const r=(a,b,t=false)=>({base:{win:a},branch:{win:b,timeout:t}})
  const rows=[r(true,true),r(true,false),r(false,true),r(false,true),r(false,false,true)]
  eq(summarize(rows),{n:5,base:2,branch:3,gain:2,lost:1,both:1,neither:1,q0:.4,q1:.6,delta:.2,timeouts:1})
  assert.throws(()=>summarize([]))
})
test('Future streams are reproducible and independent of which action is chosen',()=>{
  const seeds=[94,102].flatMap(j=>Array.from({length:8},(_,i)=>stream(j,j===94?2:1,i+1)))
  eq(new Set(seeds).size,16)
  eq(seeds[0],stream(94,2,1))
  assert.ok(seeds.every(x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff))
})
test('Save multiple successive bests, retain losses and omit cut samples',()=>{
  const y=(hash,rounds,losses,win=true)=>({hash,rounds,losses,actions:4,win,timeout:false})
  const b=y('a',17,15),ys={x:y('b',15,14),z:y('c',14,9),w:y('d',16,14,false)}
  const offers=Object.keys(ys).map(k=>({k,f:{}}))
  const receipt=(k,good)=>({seat:0,k,good,better:good,complete:true,cost:4})
  const log={best:[ys.z],receipts:[receipt('x',true),receipt('w',false),receipt('z',true),{seat:0,k:'missing',complete:false}]}
  const t=collect([{b,offers,ys}],log)
  eq(t.examples.length,3);eq(t.examples[1].label.flip,-1)
  eq(t.links[0],[{parent:'a',k:'x',hash:'b'},{parent:'b',k:'z',hash:'c'}])
  log.receipts[0].good=false
  assert.throws(()=>collect([{b,offers,ys}],log))
})
