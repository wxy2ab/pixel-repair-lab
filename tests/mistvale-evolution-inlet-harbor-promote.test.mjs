import test from 'node:test'
import assert from 'node:assert/strict'
import {firstPromotion} from '../scripts/mistvale-evolution-inlet-harbor-promote-policy.mjs'
test('The handoff promotes only a ready friendly nonleader unit',()=>{
  const P={promotable:t=>t.xp>=12}
  const units=[{id:1,side:1,xp:12,hp:20},{id:2,side:0,type:'leader',hp:30,xp:15},
    {id:3,side:0,hp:0,xp:13},{id:4,side:0,hp:14,xp:10}]
  assert.equal(firstPromotion(P,{units}),undefined)
  units[3].xp=12
  assert.deepEqual(firstPromotion(P,{units}),{kind:'promote',id:4,branch:1})
})
