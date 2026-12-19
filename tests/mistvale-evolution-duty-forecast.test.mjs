import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate} from '../scripts/mistvale-evolution-duty-forecast.mjs'

const strike=(offset,id,round=7)=>({offset,round,actor:2,defender:0,kind:'attack',
  from:{x:5,y:5,id},to:{x:6,y:5,id:id+100}})
const e={offset:10,round:4,x:{step:4},forecast:{zones:[
  {own:{x:5,y:5},foe:{x:6,y:5},side:2},
  {own:{x:5,y:5},foe:{x:6,y:5},side:1}]}}
test('the same locations facing the wrong army do not count as a top prediction',()=>{
  const t=evaluate([strike(12,1),strike(14,2)],2,3,e)
  assert.equal(t.rank,2)
  assert.equal(t.near,true)
  assert.equal(t.enemy,false)
  assert.equal(t.actual.step,4)
})
test('late contact or a lone exchange does not count as a main clash in horizon',()=>{
  assert.equal(evaluate([strike(12,1)],2,3,e).rank,0)
  assert.equal(evaluate([strike(12,1,10),strike(14,2,10)],2,3,e).actual,null)
})
