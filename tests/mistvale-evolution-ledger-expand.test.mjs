import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,features} from '../scripts/mistvale-evolution-ledger-expand.mjs'
import {observe} from '../scripts/mistvale-evolution-pivot-learn.mjs'

const item=(type,role)=>({action:{kind:'recruit',type},role,score:14,cost:{gold:16},
  unit:{hp:35,reach:role==='armor'?1:3,heal:0,fly:false,damage:26,mp:6}})
const options=[item('a','armor'),item('b','armor'),item('c','ranged')]
const t={point:{action:{kind:'hireHero'},round:6},players:4,
  trials:{gap:{menu:{own:{count:9,ranged:5,healers:1,guards:2},options}}}}
test('the next untried order can use a different role even for a tied quote',()=>{
  const tried=new Set([0]),q=choose(t,tried,{})
  assert.equal(q.j,2)
  assert.deepEqual([...tried],[0])
  tried.add(q.j)
  assert.equal(choose(t,tried,{}).j,1)
  tried.add(1)
  assert.equal(choose(t,tried,{}),null)
})
test('features impose no map identity, result or slot prior',()=>{
  const altered={...t,i:99,seat:3,seed:123456,terrain:'hidden',results:{base:{win:true}}}
  assert.deepEqual(choose(t,new Set([0]),{}),choose(altered,new Set([0]),{}))
  assert.throws(()=>features(t,{...options[0],cost:{}}))
})
test('past successes change order without touching existing trial receipts',()=>{
  const net={},old=structuredClone(t)
  for(let i=0;i<15;i++)for(const j of [1,2]){
    const x=features(t,options[j])
    observe(net,'success',x,j===1?.9:-.1)
    observe(net,'cost',x,0)
  }
  assert.equal(choose(t,new Set([0]),net).j,1)
  assert.deepEqual(t,old)
})
