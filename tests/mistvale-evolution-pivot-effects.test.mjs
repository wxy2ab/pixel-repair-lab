import test from 'node:test'
import assert from 'node:assert/strict'
import {effect,issued} from '../scripts/mistvale-evolution-pivot-effects.mjs'
const sample=(cut,muster)=>effect({cut,issued:{muster}})
test('no recruitment credit for returning to normal orders, even if they recruit',()=>{
  const order={kind:'recruit',type:'bow'}
  const t={seat:0}
  const data={events:[{offset:0,round:5,stage:'fallback',action:order}],trace:[[0,5,order]]}
  const a=issued(t,data,'muster')
  assert.equal(sample(5,a),'handoff')
  assert.equal(sample(null,a),'unchanged')
  data.events[0].stage='pivot-reinforce'
  assert.equal(sample(5,issued(t,data,'muster')),'recruit')
  assert.throws(()=>issued({seat:1},data,'muster'))
})
test('distinguish priorities, including buying but failing to recruit',()=>{
  assert.equal(sample(4,{orders:1,recruits:0,heals:0}),'economy')
  assert.equal(sample(4,{orders:3,recruits:2,heals:1}),'both')
  assert.equal(sample(4,{orders:1,recruits:0,heals:1}),'heal')
})
