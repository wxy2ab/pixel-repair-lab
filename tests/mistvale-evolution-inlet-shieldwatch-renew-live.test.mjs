import test from 'node:test'
import assert from 'node:assert/strict'
import {renew} from '../scripts/mistvale-evolution-inlet-shieldwatch-renew-live-policy.mjs'
test('Only a fresh matching physical approach can extend a stale projection',()=>{
  const P={distance:(a,b)=>Math.abs(a.x-b.x),canScreen:(a,b,g)=>Math.abs(a.x-g.x)+1===Math.abs(a.x-b.x),explored:()=>true}
  const post={round:5,id:8,action:{x:1},protected:[{x:2}]}
  const b={s:{round:8,fog:true},lord:{x:0},friends:[{id:8,x:1,hp:12,mp:5}]}
  assert.equal(renew(P,b,post,[{x:-3}]),undefined)
  assert.deepEqual(renew(P,b,post,[{x:3}]),{id:8,current:1,retained:1})
  b.s.round=14
  assert.equal(renew(P,b,post,[{x:3}]),undefined)
})
