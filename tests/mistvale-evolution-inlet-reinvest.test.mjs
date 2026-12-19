import test from 'node:test'
import assert from 'node:assert/strict'
import {allocate} from '../scripts/mistvale-evolution-inlet-reinvest.mjs'
import {reserve,cost} from '../scripts/mistvale-evolution-inlet-retain.mjs'

const result=(win,rounds=15,losses=4)=>({win,rounds,losses,actions:30})
function fixture(){
  const calls=[]
  const scores=[
    {base:result(false),a:result(true),b:result(true,13),c:result(false)},
    {base:result(false),a:result(false),b:result(false),c:result(true)},
    {base:result(true),a:result(true,14),b:result(true,12),c:result(false)}
  ]
  const read=(q,k)=>{
    const name=q.seat+k
    assert.ok(!calls.includes(name))
    calls.push(name)
    return scores[q.seat][k]
  }
  const tasks=scores.map(({base},seat)=>({seat,i:1,group:'engine',paid:{base},active:'base',
    menu:['a','b','c'],first:'a',next:()=>{
      assert.ok(calls.includes(seat+'a'),'Second plan requested before first trial')
      return 'b'
    }}))
  return {read,tasks,calls}
}
test('a duplicate outcome still costs one request; released trials can rescue another seat',()=>{
  const {tasks,read,calls}=fixture()
  const s=allocate(tasks,{},read)
  assert.equal(calls.length,6)
  assert.equal(s.moved,1)
  assert.ok(s.rows.every(t=>t.solved))
  assert.deepEqual(s.rows[1].tries,['a','b','c'])
})
test('preserve every paid winner and retain its second opportunity',()=>{
  const {tasks,read,calls}=fixture()
  const s=reserve(tasks,{},read,true)
  assert.equal(calls.length,6)
  assert.deepEqual(s,[['a'],['a','b','c'],['a','b']])
})
test('a lower casualty count and a faster win can be incomparable',()=>{
  const paid={base:result(true,20,10)}
  const fast=result(true,12,8),safe=result(true,17,1)
  const r=cost(paid,[fast,safe],[safe])
  assert.ok(r.quality&&r.missing&&r.trade)
  assert.equal(cost(paid,[fast,safe],[result(true,11,1)]).trade,false)
})
test('one isolated win can still use both attempts',()=>{
  const {tasks,read,calls}=fixture()
  const s=allocate([tasks[0]],{},read)
  assert.equal(s.moved,0)
  assert.deepEqual(calls,['0a','0b'])
})
