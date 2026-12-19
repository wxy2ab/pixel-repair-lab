import assert from 'node:assert/strict'
import test from 'node:test'
import {propose,budget,reason} from '../scripts/mistvale-evolution-delta-mutate.mjs'
import {menu} from '../scripts/mistvale-evolution-delta-expand.mjs'
import {plans} from '../scripts/mistvale-evolution-delta-draft.mjs'
function sample(hash,status){
  const own=status==='reach'?[]:[{hp:52,left:13}]
  const won=status==='win',kills=+(status==='hold'||won)
  return {q:{arm:'spear'},report:{won,own,kills,hit:own.length?5:null,alive:7,timeout:false,rounds:7},
    result:{hash,win:won,losses:3}}
}
test('the next plan distinguishes contact, elimination and survival',()=>{
  for(const mode of ['reach','finish','hold','win']){
    const row=sample('prior',mode)
    assert.equal(reason(row.report),mode)
    assert.equal(propose([row],[]).mode,mode)
    assert.equal(propose([row],[row,{...row}]).collision,true)
  }
})
test('a long unsuccessful loop spends each proposal only once',()=>{
  const prior=[sample('prior','finish')],paid=[]
  for(let j=0;j<budget;j++){
    const a=propose(prior,paid)
    assert.ok(!paid.some(t=>JSON.stringify(t.q)===JSON.stringify(a.q)))
    paid.push({...sample(String(j),j%3===0?'hold':'finish'),...a})
  }
  assert.ok(paid.some(t=>t.explore)&&paid.some(t=>!t.explore))
})
test('skip previous resource assignments and avoid repeating role-free refills',()=>{
  const list=menu(),seen=new Set()
  assert.equal(new Set(list.slice(0,12).map(t=>t.arm)).size,12)
  for(const {arm,start,mode,role} of list){
    const original=plans[arm]
    assert.ok(!original||original.start!==start||mode!=='refill'&&role!==original.role)
    const key=[arm,start,mode,mode==='refill'?'':role].join('/')
    assert.ok(!seen.has(key))
    seen.add(key)
  }
})
