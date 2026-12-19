import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {disjoint,forkSeal,groups,ledger} from '../scripts/mistvale-evolution-inlet-ferry-audit.mjs'

test('An extension cannot overwrite a primary arm or omit a required arm',()=>{
  const main=[{name:'a'}],more=[{name:'b'}]
  assert.deepEqual(disjoint({a:1},{b:2},main,more),{a:1,b:2})
  assert.throws(()=>disjoint({a:1},{a:3,b:2},main,more))
  assert.throws(()=>disjoint({a:1},{},main,more))
  assert.throws(()=>disjoint({a:1},{a:2},main,main))
})

test('Fork identity binds the request as well as every trace and replay receipt',()=>{
  const request=digest(['source',1,'arm',4]),one={data:{trace:[[1,4,{kind:'end'}]]}},receipt={n:1}
  const seal=digest([request,one,receipt]),p={request,one,receipt,seal}
  assert.equal(forkSeal(p,request),seal)
  assert.throws(()=>forkSeal(p,digest(['source',0,'arm',4])))
  assert.throws(()=>forkSeal({...p,receipt:{n:2}},request))
  one.data.trace[0][1]++
  assert.throws(()=>forkSeal(p,request))
})

test('Repeated outcomes are grouped by trajectory only within each seat',()=>{
  const b={hash:'base',win:false,rounds:10,losses:3}
  const y={...b,win:true,hash:'new'}
  const t=groups(b,{a:{y:b},b:{y},c:{y},d:{y:{...y,hash:'other'}}})
  assert.deepEqual([t.trials,t.distinct,t.noChange,t.wins,t.rescued,t.polished],[4,2,1,2,true,false])
  assert.deepEqual(t.duplicates.map(q=>q.names),[['base','a'],['b','c']])
  assert.throws(()=>groups(b,{a:{y:b},c:{y:{...b,win:true}}}))
  assert.equal(groups(y,{a:{y:{...y,hash:'best',losses:2}}}).polished,true)
  assert.equal(groups(y,{a:{y:{...y,hash:'trade',losses:2,rounds:11}}}).polished,false)
})

test('Search pays all repeated suffixes, only the longest requested prefix, and no outcome at partial cutoff',()=>{
  const b={actions:50,win:false},y={actions:45,win:true,rounds:8,losses:1}
  const row={b,offset:{1:4,4:15,6:20},trials:{a:{y},b:{y},c:{y}}}
  const order=['a','b','c']
  assert.deepEqual(ledger(row,order,{a:6,b:4,c:1}),{spent:100,best:['a'],log:[
    {name:'a',prefix:20,paid:25,status:'hit'},{name:'b',prefix:0,paid:30,status:'miss'},
    {name:'c',prefix:0,paid:25,status:'cap'}]})
  const x=ledger(row,order,{a:1,b:1,c:4})
  assert.deepEqual(x.log.at(-1),{name:'c',prefix:10,paid:0,status:'cap'})
  assert.throws(()=>ledger(row,['a','a','c'],{a:1,b:1,c:4}))
  assert.deepEqual(ledger({...row,trials:{a:{y:{...y,actions:100}}}},['a'],{a:1}).best,['a'])
})
