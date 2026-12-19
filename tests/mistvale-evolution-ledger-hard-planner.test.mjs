import test from 'node:test'
import assert from 'node:assert/strict'
import {reserve} from '../scripts/mistvale-evolution-ledger-hard-wave.mjs'
import {track} from '../scripts/mistvale-evolution-ledger-hard-break.mjs'
import {make} from '../scripts/mistvale-evolution-ledger-hard-duo.mjs'
import {releases} from '../scripts/mistvale-evolution-ledger-hard-review.mjs'
import {groups,proposals} from '../scripts/mistvale-evolution-ledger-hard-transfer.mjs'
test('reserve does not mutate the live inventory or command charges',()=>{
  const v={bag:{tailwind:3,potion:1},commands:[{used:false,points:4},{used:false,points:3}]}
  const c=reserve(v)
  assert.equal(c.bag.tailwind,undefined)
  assert.equal(c.bag.potion,1)
  assert.equal(c.commands[0].used,true)
  assert.equal(v.commands[0].used,false)
  assert.equal(v.bag.tailwind,3)
  assert.deepEqual(c.commands[1],v.commands[1])
})
test('a volley requires a real leader attack before the refill',()=>{
  const s={units:[{side:1,id:31,type:'leader',hp:24},{side:1,id:43,type:'archer',hp:30}]}
  const state={},next=a=>track(s,state,a)
  next({kind:'attack',target:43});next({kind:'use',item:'tailwind'})
  assert.ok(!state.active)
  next({kind:'attack',target:31});next({kind:'use',item:'elixir'})
  assert.ok(!state.active)
  next({kind:'use',item:'tailwind'})
  assert.equal(state.goal,31);assert.ok(state.active)
})
test('movement batches reset at each refill and each new round',()=>{
  const q=(round,id,reason)=>({round,reason,action:{id}})
  assert.deepEqual(releases([q(1,1,'ride'),q(1,2,'wing'),q(1,3,'wind'),q(1,2,'wing'),
    q(1,3,'wind'),q(1,2,'wing'),q(2,3,'wind')]),[
    {r:1,front:[1],wing:[2]},{r:1,front:[],wing:[2]},{r:2,front:[],wing:[]}])
})
test('paired directions vary separately from the first group capacity',()=>{
  const a=make([1,-1,9],0,'v'),b=make([-1,-1,9],1,'v')
  assert.deepEqual({...a.spec,axis:-1},b.spec)
  const q=proposals(groups.stone,'stone')
  assert.equal(q.length,8)
  assert.ok(q.every(t=>t.spec.main===9&&t.start===10))
  assert.equal(new Set(q.map(t=>[t.spec.hold,t.spec.flank,t.spec.axis].join('/'))).size,8)
})
