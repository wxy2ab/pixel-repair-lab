import test from 'node:test'
import assert from 'node:assert/strict'
import {priorities,schedule,replay} from '../scripts/mistvale-evolution-entry-queue.mjs'
import {missing,spend} from '../scripts/mistvale-evolution-entry-map-retry.mjs'
import {category} from '../scripts/mistvale-evolution-entry-ledger.mjs'

const offers=[[{arm:1,score:.8},{arm:2,score:.7,conditional:.1}],[],[{arm:2,score:.4},{arm:1,score:.3,conditional:.2}]]
test('A failed attempt changes the priority of the remaining sibling and success stops the seat',()=>{
  const log=replay(offers,8,(j,k)=>k===2)
  assert.deepEqual(log.map(t=>[t.j,t.arm,t.win]),[[0,1,false],[2,2,true],[0,2,true]])
  assert.deepEqual(replay(offers,2,(j,k)=>k===2),log.slice(0,2))
  assert.deepEqual(replay(offers,0,()=>assert.fail()),[])
  assert.throws(()=>replay(offers,1,()=>null))
  assert.throws(()=>schedule([[offers[0][0],offers[0][0]]],1).next())
})
test('No replay is charged for a solved seat or a missing offer',()=>{
  assert.deepEqual(priorities({outcome:{win:true},first:true}),[])
  assert.deepEqual(priorities({outcome:{win:false},first:null}),[])
  const only=priorities({outcome:{win:false},first:{input:[1]}},{single:{mean:[.33],trees:[[.33]]}})
  assert.deepEqual(only,[{arm:1,score:.33}])
})
const lost={win:false},won={win:true}
const board=(terrain,any)=>[0,1].map(seat=>({terrain,seat,players:2,
  results:{shared:lost,immediate:lost,later:any&&seat===0?won:lost}}))
test('Map recovery requires all seats to fail, even if a win comes only from delaying',()=>{
  const a=board('a',true),b=board('b',false)
  assert.deepEqual(missing([...a,...b]),[b])
  assert.throws(()=>missing([a[0]]))
  assert.throws(()=>missing([a[0],a[0]]))
  assert.equal(category(a[0]),'仅延后翻胜')
  assert.equal(category(b[0]),'三局都未胜')
})
test('A map retry stops once any seat has won and enforces the global limit',()=>{
  const jobs=['a','b','a','a','b','b'].map((terrain,j)=>({j,terrain,i:terrain==='a'?1:2,seat:j%2,mode:'wall',result:j%2?lost:won}))
  assert.deepEqual(spend(jobs,2),{attempts:[0,1],won:[[1,0,'wall',0]]})
  assert.deepEqual(spend(jobs,6),{attempts:[0,1,4],won:[[1,0,'wall',0],[2,0,'wall',4]]})
})
