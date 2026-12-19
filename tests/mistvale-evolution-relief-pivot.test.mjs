import test from 'node:test'
import assert from 'node:assert/strict'
import {switchPlan,premature} from '../scripts/mistvale-evolution-relief-pivot.mjs'
import {counts} from '../scripts/mistvale-evolution-relief-launch.mjs'

test('change controller before issuing a command, once, using only current planning events',()=>{
  const early={contact:true,order:{launch:true,ready:false}}
  const log=[early],used=[]
  const start=v=>{
    if(v.round===2)log.push({round:2,...early})
    used.push(v.round)
    return {next:()=>v.round}
  }
  const drive=switchPlan(start,v=>({next:()=>-v.round}),log)
  assert.deepEqual([1,2,3].map(round=>drive({round}).next()),[1,-2,-3])
  assert.deepEqual(used,[1,2])
  assert.deepEqual(log.filter(t=>t.pivot),[{round:2,pivot:true}])
  assert.equal(premature({contact:true,order:{launch:true,ready:true}}),false)
  assert.equal(premature({contact:false,order:{launch:true,ready:false}}),false)
  assert.equal(premature({contact:true}),false)
})

test('a shot at departure need not be the reason for departure',()=>{
  const shot={side:1}
  const s=counts([{shot,focus:2,otherwise:false,base:true,candidate:false},
    {shot,focus:2,otherwise:true,ready:true,candidate:true},{shot:null,candidate:true}])
  assert.equal(s.contact.all.n,2)
  assert.deepEqual(s.onlyTrigger.different,{n:1,base:1,candidate:0})
  assert.equal(s.remaining.candidate,2)
})
