import test from 'node:test'
import assert from 'node:assert/strict'
import {renew} from '../scripts/mistvale-evolution-inlet-shieldwatch-renew-policy.mjs'
test('An occupied lane can be retained briefly, with immediate release when the pair separates',()=>{
  const P={distance:(a,b)=>Math.abs(a.x-b.x),canScreen:(a,b,g)=>Math.abs(a.x-g.x)+1===Math.abs(a.x-b.x),explored:()=>true}
  const post={round:5,id:8,action:{x:1},protected:[{x:2}]}
  const b={s:{round:6,fog:true},lord:{x:0},friends:[{id:8,x:1,hp:12,mp:5}]}
  assert.deepEqual(renew(P,b,post,[]),{id:8,current:0,retained:1})
  assert.equal(renew({...P,explored:()=>false},b,post,[]),undefined)
  b.lord.x=3
  assert.equal(renew(P,b,post,[]),undefined)
  b.lord.x=0
  b.s.round=8
  assert.equal(renew(P,b,post,[]),undefined)
})
