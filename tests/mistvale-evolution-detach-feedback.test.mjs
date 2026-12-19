import assert from 'node:assert/strict'
import test from 'node:test'
import {arms,decision,update,alternatives,select} from '../scripts/mistvale-evolution-detach-learning.mjs'
import {relief} from '../scripts/mistvale-evolution-detach-rotate.mjs'
const row=(seat,win='pressure',cap=0)=>({seat,players:3,cap,terrain:'map',
  results:Object.fromEntries(arms(3).map(k=>[k,{win:win===k,actions:300}]))})

test('hard training losses change retry preference without training a player on a selected subset',()=>{
  const old={},before=decision(old,3,0)
  const model=update(old,[row(0),row(1)],true)
  assert.deepEqual(old,{})
  const after=decision(model,3,0)
  assert.equal(after.primary,'staged')
  assert.deepEqual(before.play,after.play)
  assert.equal(before.retry.staged,'flank')
  assert.equal(after.retry.staged,'pressure')
  assert.deepEqual(decision(old,4,0),decision(model,4,0))
})
test('on normal games choose a primary using prior entire maps only',()=>{
  const model=update({},[row(0),row(1),row(2)])
  const pick=decision(model,3,0),future=row(0,'flank')
  assert.equal(pick.primary,'pressure')
  assert.equal(pick.play.pressure,(3+4/3)/7)
  const moves=alternatives(pick,future.results,3)
  assert.equal(moves.fixed.win,true)
  assert.deepEqual(moves.fixed.used,['staged','flank'])
  assert.equal(moves.learnedRetry.win,false)
  assert.throws(()=>update(model,[row(0),row(0)]),/Duplicate/)
  assert.throws(()=>update(model,[row(0),{...row(1),terrain:'other'}]),/whole map/)
  assert.equal(decision({},2,0).retry.staged,'pressure')
})
test('one successful attempt stops the counter and a second attempt pays both command costs',()=>{
  const results=row(0).results
  assert.deepEqual(select(['pressure','staged'],results),{used:['pressure'],win:true,actions:300})
  assert.equal(select(['staged','flank'],results).actions,600)
  assert.throws(()=>select(['staged','staged'],results))
})
test('a substitute must still reach the objective on time and have its movement available',()=>{
  const person=(id,x,role='striker')=>({u:{id,x,mp:4,hp:10},r:{mp:4,hp:10,reach:2},role})
  const party={roles:[person(1,7),person(2,8),person(3,5,'medic'),person(4,22)]}
  const pick=()=>relief(u=>u.x,party,[1],{},1,new Set())
  assert.deepEqual(pick(),{leave:1,join:2,delay:.25})
  party.roles[1].u.acted=true
  assert.equal(pick(),null)
})
