import test from 'node:test'
import assert from 'node:assert/strict'
import {commands,split,paired,trajectory} from '../scripts/mistvale-evolution-inlet-lance-sortie-audit.mjs'

function fake(){
  const trace=[[0,1,{kind:'recruit',type:'falcon'}],[0,1,{kind:'move',id:2}],
    [0,4,{kind:'move',id:4}],[0,5,{kind:'attack',target:7,id:2}],
    [0,5,{kind:'attack',target:7,id:4}],[0,6,{kind:'attack',target:7,id:5}]]
  const orders=[0,2,3,4,5].map(offset=>({stage:'command/procure',offset,round:trace[offset][1],action:trace[offset][2]}))
  const observations=orders.map(({offset,round})=>({offset,value:{round,stage:'procure',seen:round>=5}}))
  return {data:{trace},orders:[orders,[]],observations}
}
test('separates ordinary movement from controlled departure and the first volley',()=>{
  const a=commands(fake(),0)
  assert.deepEqual([a.depart,a.first,a.attackers,a.strikes,a.flying],[4,5,2,3,1])
  assert.deepEqual([a.initial,a.atLaunch,a.everSeen],[false,false,true])
})
test('rejects a different target, invisible target or unlinked intervention',()=>{
  for(const mutate of [o=>o.orders[0][2].action.target=8,o=>o.observations[2].value.seen=false,
    o=>o.observations[3].offset++,o=>o.data.trace[2][0]=1]){
    const q=fake()
    mutate(q)
    assert.throws(()=>commands(q,0))
  }
})
test('a departure on another seat cannot explain a same-seat result',()=>{
  const a=fake().data.trace,b=structuredClone(a)
  b[2][2].id++
  assert.equal(split(a,b,0).round,4)
  assert.throws(()=>split(a,b,1))
  assert.throws(()=>split(a,a,0))
})
test('a city timeout after eliminating the enemy is not counted as a victory',()=>{
  const one=fake()
  Object.assign(one.data,{hash:'trace',result:{winner:null,reason:'timeout',losses:[0,1],rounds:41,
    outAt:[null,6],lordHP:[48,0],city:[{complete:false,project:1},{}]}})
  const a=trajectory(one,0,{hash:'trace',win:false,winner:null,timeout:true,losses:0,rounds:41,actions:6})
  assert.deepEqual([a.firstMove,a.firstAttack,a.targetOut,a.win,a.timeout],[1,5,6,false,true])
})
test('counts both gains and losses even when marginal wins cancel',()=>{
  const win={win:true},loss={win:false}
  const r=paired([{base:win,arrow:loss,column:win},{base:loss,arrow:win,column:loss}])
  assert.deepEqual(r.arrow,{wins:1,gain:1,loss:1,timeout:0})
  assert.deepEqual([r.arrowOnly,r.columnOnly],[1,1])
})
