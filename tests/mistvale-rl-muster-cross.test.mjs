import assert from 'node:assert/strict'
import test from 'node:test'
import {compare} from '../scripts/mistvale-rl-muster-cross.mjs'

const trace=[[1,5,{kind:'end'}],[2,5,{kind:'end'}],[0,6,{kind:'end'}],[1,6,{kind:'attack',target:1}]]
const ref={trace,combat:25,result:{winner:0}}
test('only the suffix starting at the selected physical seat may diverge',()=>{
  const data=structuredClone(ref)
  data.trace[3][2].target=3
  data.result.winner=1
  assert.equal(compare(data,ref,1,[3]),3)
  assert.throws(()=>compare(data,ref,0,[3]))
  assert.throws(()=>compare(data,ref,1,[3,3]))
  assert.throws(()=>compare({...data,combat:32},ref,1,[3]))
  assert.throws(()=>compare(data,ref,1,[]))
  data.trace[2][2]={kind:'move'}
  assert.throws(()=>compare(data,ref,1,[3]))
})
test('unreached switch must leave both trace and result untouched',()=>{
  assert.equal(compare(structuredClone(ref),ref,1,[]),trace.length)
  assert.throws(()=>compare({...ref,result:{winner:2}},ref,1,[]))
})
