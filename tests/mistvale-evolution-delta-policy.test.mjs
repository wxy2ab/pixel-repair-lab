import assert from 'node:assert/strict'
import test from 'node:test'
import {price,departing,scripts} from '../scripts/mistvale-evolution-delta-policy.mjs'
import {makeSelect,basis} from '../scripts/mistvale-evolution-delta-select.mjs'
import {groups,gains,shared,fit} from '../scripts/mistvale-evolution-delta-fit.mjs'
import {hire} from '../scripts/mistvale-evolution-delta-cover.mjs'
import {wardItem} from '../scripts/mistvale-evolution-delta-equip.mjs'

test('funds charge the opportunity cost of own stock only once across purchases',()=>{
  const P={economy:{has:()=>true,prices:()=>({sell:2,buy:5}),courses:{},
    recipes:{a:{cost:{gold:3,wood:2}},b:{cost:{wood:3}}}},ecoStock:()=>({wood:4})}
  assert.equal(price(P,{bag:{a:1}},{a:2,b:1}),3+4*2+5)
  P.economy.has=()=>false
  assert.equal(price(P,{bag:{a:1}},{a:1}),0)
  assert.equal(price(P,{bag:{}},{a:1}),1e4)
})
test('time, contact and ability to fund a repeat are independent departure signals',()=>{
  const x={round:6,visible:0,ready:0,nearest:6,dew:1,double:-50,margin:35,group:1,danger:4}
  assert.equal(departing(x,scripts.funded),false)
  for(const f of [{double:5},{round:8},{nearest:0},{visible:1,ready:1}])
    assert.equal(departing({...x,...f},scripts.funded),true)
  assert.equal(departing({...x,round:5},scripts.spear),true)
  assert.equal(departing({...x,round:5},scripts.funded),false)
})
test('one decision per transition, never back to a cold controller',()=>{
  const first={round:4,players:4},second={round:5,players:4}
  const model={floor:0,threshold:.02,start:{bias:[.06,.01],arms:['spear','funded']},
    continue:[{arms:['spear','funded'],bias:[-.1,.03]}]}
  const a=makeSelect(model),b=makeSelect(model)
  assert.equal(a(first),'spear')
  assert.equal(a(second),'funded')
  assert.equal(a({...second,round:6}),'funded')
  assert.equal(b(first),'spear')
  const cold=makeSelect({...model,floor:.08})
  assert.equal(cold(first),'base')
  assert.equal(cold(second),'base')
  const late=makeSelect(model)
  assert.equal(late(second),'spear')
  assert.equal(late({...second,round:6}),'spear')
  const x=basis({nearest:3,doses:1,money:65},{nearest:9,doses:3,money:80})
  assert.deepEqual([x.closing,x.progress,x.gain],[6,2,-15])
})
test('continuations require identical histories and no future batch',()=>{
  const reports=Object.fromEntries(groups[0].map(k=>[k,{plans:[{prefix:'a',x:{round:4}},{prefix:'b',x:{round:5}}]}]))
  const row={reports,index:52}
  assert.equal(shared(row,groups[0]).round,5)
  reports.veil.plans[1].prefix='different'
  assert.throws(()=>shared(row,groups[0]),/Different history/)
  assert.throws(()=>fit([row],{},52))
})
test('duplicating a trajectory gives no extra weight to its group',()=>{
  const results={base:{win:true,timeout:false,hash:'X'}}
  for(const k of groups[0])results[k]={hash:k==='veil'?'A':'B',timeout:false,win:k==='veil'}
  assert.deepEqual(gains({results},groups[0],1,true),[-.5,-.5,-.5,-.5])
  results.spear.win=true
  assert.throws(()=>gains({results},groups[0],1,true))
})
test('no recruiting outside a castle and physical or magic threats favor different tonics',()=>{
  const P={recruitCells:()=>[],distance:()=>4}
  assert.equal(hire(P,{}, {s:{},lord:{},friends:[]},true),undefined)
  const threat=magic=>({foes:[{u:{},r:{mp:5,reach:3,attacks:[{damage:4,strikes:3,magic}]}}]})
  assert.equal(wardItem(P,threat(false)),'oakbalm')
  assert.equal(wardItem(P,threat(true)),'veilmist')
})
