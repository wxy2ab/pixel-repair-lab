import assert from 'node:assert/strict'
import test from 'node:test'
import {exchange,order} from '../scripts/mistvale-evolution-inlet-return-order-policy.mjs'

const citadel={kind:'economy',op:'capital',type:'citadel'}
const hall={kind:'economy',op:'upgrade',type:'hall',index:18,branch:1}
const bond={kind:'bond',id:4,type:'archer',branch:0}
function fixture(){
  const view={round:6,open:true}
  const M={v4Visible:v=>v,townLimits:()=>({actions:1}),
    economy:{plotIndex:()=>18,quote:(s,a)=>s.open||a.type==='hall'?{cost:{gold:7}}:null}}
  return {M,view}
}
test('exchange requires two live quotes and never substitutes a bond or a different round',()=>{
  const {M,view}=fixture()
  assert.deepEqual(exchange(M,view,citadel,'caravan').action,hall)
  assert.deepEqual(exchange(M,view,hall,'early').action,citadel)
  assert.equal(exchange(M,view,bond,'early'),undefined)
  assert.equal(exchange(M,{...view,round:5},hall,'early'),undefined)
  const skipped=exchange(M,{...view,open:false},hall,'early')
  assert.equal(skipped.changed,false)
  assert.deepEqual(skipped.action,hall)
  assert.equal(skipped.alternative,null)
})
test('the active turn keeps its original state and only one proposed order is changed',()=>{
  const {M,view}=fixture()
  const queue=[bond,hall,hall],orders=[],events=[]
  let calls=0
  const base=()=>{
    calls++
    return {next:()=>queue.shift()}
  }
  const start=order(M,{notify:e=>orders.push(e)},base,e=>events.push(e),'early')
  const turn=start(view)
  assert.deepEqual([turn.next(),turn.next(),turn.next()],[bond,citadel,hall])
  assert.deepEqual([events.length,orders.length,calls],[1,1,1])
  assert.deepEqual(orders[0].action,citadel)
})
