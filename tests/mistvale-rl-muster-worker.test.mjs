import test from 'node:test'
import assert from 'node:assert/strict'
import {seats} from '../scripts/mistvale-rl-muster-worker.mjs'
const board=(j,victory='leaders')=>({i:468000+j,config:{victory},seats:Array.from({length:2+j%3},(_,k)=>k)})
test('a frozen league rival never contributes an action or critic target',()=>{
  assert.deepEqual(seats(board(109),'ppo',null),[0,1,2])
  assert.deepEqual(seats(board(109),'ppo',1),[0,2])
  assert.deepEqual(seats(board(87,'eliminate'),'probe',1),[1])
})
test('worker rejects remnant exposure and overlap between league and probes',()=>{
  for(const j of [84,87,89,107,216])assert.throws(()=>seats(board(j),'ppo',null))
  for(const j of [83,90,108])assert.throws(()=>seats(board(j),'probe',0))
  assert.throws(()=>seats(board(109,'eliminate'),'ppo',0))
  assert.throws(()=>seats(board(109),'ppo',3))
})
