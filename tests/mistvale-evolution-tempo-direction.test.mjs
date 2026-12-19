import assert from 'node:assert/strict'
import test from 'node:test'
import {within,measure,pair} from '../scripts/mistvale-evolution-tempo-direction.mjs'
import {report} from '../scripts/mistvale-evolution-tempo-direction-report.mjs'
const decision={round:5,offset:23}
function event(actor,id,defender=1,round=5,x=2){
  return {offset:24,actor,defender,round,from:{id,x,y:0,z:0},to:{id:17,x:3,y:1,z:0},
    action:{kind:'attack',id,target:17,attack:0}}
}
const label=events=>measure(events,1,2,decision).label
const row=(a,b)=>({players:3,terrain:'a',...pair([a,b],1,3,decision)})
test('tempo accounts for a prior physical seat and excludes the fifth reply',()=>{
  assert.equal(within(1,0,5,5),false)
  assert.equal(within(1,0,9,5),true)
  assert.equal(within(1,2,9,5),false)
  assert.equal(within(1,2,8,5),true)
  assert.equal(within(1,1,6,5),false)
  assert.equal(label([{...event(2,10),offset:22}]),'quiet')
})
test('distinct actors classify pressure before concentration elsewhere or a single probing attacker',()=>{
  const a=event(2,1),b=event(2,2),x=event(2,3,0),y=event(2,4,0)
  assert.equal(label([a,a]),'probe')
  assert.equal(label([x]),'quiet')
  assert.equal(label([a,x,y]),'elsewhere')
  assert.equal(label([a,b,x,y]),'press')
})
test('stability counts a coordinate change even with identical actor, target and activity',()=>{
  const a=event(2,1),b=event(2,1,1,5,3)
  const r=report([row([a],[b]),row([],[])])
  assert.equal(r.all.n,4)
  assert.equal(r.active.n,1)
  assert.equal(r.active.same,1)
  assert.equal(r.active.first,0)
  assert.equal(r.active.actions,0)
  assert.equal(r.incoming.exact,0)
  assert.equal(r.incoming.same,1)
})
test('absence and a changed first rival do not silently inflate exact command stability',()=>{
  const a=event(2,1),b=event(0,9,1,6)
  const r=report([row([a],[b]),row([a],[]),row([a],[a,event(2,2)])])
  assert.deepEqual(r.incoming,{n:3,any:3,both:2,same:1,exact:1})
  assert.equal(r.any.n,4)
  assert.equal(r.active.n,1)
  assert.equal(r.active.same,0)
  assert.equal(r.active.first,1)
  assert.equal(r.active.actions,0)
})
