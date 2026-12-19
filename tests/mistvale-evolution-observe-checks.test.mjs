import assert from 'node:assert/strict'
import test from 'node:test'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {contrast} from '../scripts/mistvale-evolution-observe-sensitivity.mjs'
import {position} from '../scripts/mistvale-evolution-observe-streams.mjs'
import {distribution,compare} from '../scripts/mistvale-evolution-observe-random.mjs'

test('Uniform trial count distribution matches enumeration and includes unsolvable seats',()=>{
  assert.deepEqual(distribution([0,1,.5,.25]),[0,.375,.5,.125,0])
  assert.throws(()=>distribution([1.1]))
  const rows=[0,1,.5,.25].map((uniform,i)=>({trial:{first:i===1||i===2?1:null},
    reference:{tries:[{uniform,old:{win:false},observed:{win:false}}]}}))
  const a=compare(rows,1)
  assert.equal(a.feedback,2)
  assert.equal(a.expected,1.75)
  assert.deepEqual(a.interval,[1,3])
  assert.equal(a.probabilityOfMatchingOrBetter,.625)
})

test('Paired combat comparison omits the process-local FFA handle and keeps all board fields',()=>{
  const config={seed:30,races:[1,3]}
  const a=open(config),b=open(config)
  try{
    const x=a.view(),y=b.view()
    assert.notEqual(x.ffaId,y.ffaId)
    assert.equal(position(x),position(y))
    assert.notEqual(position(x),position({...y,gold:y.gold.map(v=>v+1)}))
    assert.notEqual(position(x),position({...y,units:y.units.slice(1)}))
    assert.notEqual(position(x),position({...y,round:y.round+1}))
  }finally{a.dispose();b.dispose()}
})

test('Distinguish a change in input from a change in the fitted contribution and respect clipping',()=>{
  const terms={'space/a':[2,1,.1],'space/b':[2,1,.4]}
  const low={'space/a':5,'space/b':3,'unused':0}
  const high={'space/a':6,'space/b':3,'unused':1}
  assert.deepEqual(contrast({terms},low,high),{changed:['space/a','unused'],used:['space/a'],delta:0})
  assert.equal(contrast({terms},low,{...high,'space/b':2}).delta,-.4)
  assert.throws(()=>contrast({terms},low,{}))
})
