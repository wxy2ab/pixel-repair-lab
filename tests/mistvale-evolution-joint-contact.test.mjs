import {test} from 'node:test'
import assert from 'node:assert/strict'
import {locate} from '../scripts/mistvale-evolution-joint-contact.mjs'
import {common} from '../scripts/mistvale-evolution-joint-stop-check.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const zone={own:{id:1,x:7,y:2},foe:{id:3,x:7,y:4},side:1}
const other={...zone,side:2},miss={...zone,own:{x:0,y:0}}
const events=[0,1].map(i=>({actor:1,defender:2,kind:'attack',round:7,offset:13+i,
  from:{...zone.own,id:1+i},to:{...zone.foe,id:3+i}}))

test('a public prediction is tested against the next encounter with two units each',()=>{
  const audit=(zones,r=3,i=13)=>locate(events,1,3,i,r,zones)
  assert.equal(audit([zone]).status,'first')
  assert.equal(audit([other,zone]).status,'alternate')
  assert.equal(audit([other]).status,'opponent')
  assert.equal(audit([miss]).status,'far')
  assert.equal(audit([zone],2).status,'late')
  assert.equal(audit([zone],3,14).status,'none')
})
test('the one-turn control preserves orders and all opposing replies until the next change',()=>{
  const move=[0,4,{kind:'move'}],end=[0,4,{kind:'end'}],reply=[1,4,{kind:'end'}]
  const first={round:4,offset:0},second={round:5,offset:3}
  const make=(events,trace)=>({events,trace,hash:traceHash(trace)})
  const full=make([first,second],[move,end,reply,[0,5,{kind:'attack'}]])
  const one=make([first],[move,end,reply,[0,5,{kind:'end'}]])
  assert.deepEqual(common(full,one,0),{start:4,next:5})
  assert.throws(()=>common(full,full,0))
  assert.throws(()=>common(full,make([first],[move,end,move]),0))
  assert.deepEqual(common(one,one,0),{start:4,next:null})
})
