import test from 'node:test'
import assert from 'node:assert/strict'
import {firstChange} from '../scripts/mistvale-evolution-adaptive-ablation.mjs'

test('Differences describe the earliest changed command across all seats, including truncated games',()=>{
  const old=[[2,3,{kind:'end'}],[0,4,{kind:'recruit',type:'a'}]]
  const alternate=structuredClone(old)
  assert.equal(firstChange(old,alternate),null)
  alternate[1][2].type='b'
  assert.deepEqual(firstChange(old,alternate),{offset:1,old:old[1],next:alternate[1]})
  assert.deepEqual(firstChange(old,old.slice(0,1)),{offset:1,old:old[1],next:undefined})
  alternate[0][0]=1
  assert.equal(firstChange(old,alternate).offset,0)
})
