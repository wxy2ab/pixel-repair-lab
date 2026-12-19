import test from 'node:test'
import assert from 'node:assert/strict'
import {assess} from '../scripts/mistvale-evolution-pivot-forecast.mjs'
const t={i:4,seat:2,players:4,cut:7,results:Object.fromEntries(['stay','weak','counter','muster'].map(k=>[k,{win:false}]))}
const aims=[{side:3},{side:1},{side:2}]
const hit=(actor,id,round=8,defender=2)=>({actor,from:{id},offset:1,round,defender})
test('score only the first four enemy turns across the physical seat wrap',()=>{
  const a=assess(t,aims,[hit(3,7,7),hit(1,4),hit(1,5,11),hit(3,8,11)])
  assert.equal(a.first,1)
  assert.equal(a.press,1)
  assert.equal(a.hit,true)
  assert.equal(a.aims[1].label,'probe')
  assert.equal(a.group,'hit')
})
test('two attacks by a single unit are not a concentrated attack',()=>{
  const a=assess(t,aims,[hit(1,4),hit(1,4,9),hit(0,2,9,1),hit(0,3,9,1)])
  assert.equal(a.press,0)
  assert.equal(a.group,'absent')
  assert.deepEqual(a.aims.map(t=>t.label),['probe','quiet','elsewhere'])
})
test('multiple simultaneous assaults are counted once in the denominator',()=>{
  const a=assess(t,aims,[hit(0,3),hit(0,4),hit(3,1),hit(3,2)])
  assert.equal(a.press,2)
  assert.equal(a.group,'miss')
  assert.ok(a.opposite)
})
