import test from 'node:test'
import assert from 'node:assert/strict'
import {factor,stable} from '../scripts/mistvale-evolution-bay-stability.mjs'
import {initial,update,keys} from '../scripts/mistvale-evolution-bay-feedback.mjs'
import {catalog} from '../scripts/mistvale-evolution-bay-policy.mjs'

test('sparse families are discounted to their effective sample count',()=>{
  assert.deepEqual(factor([]),{mass:0,effective:0,scale:1})
  assert.deepEqual(factor([{p:.125},{p:.125}]),{mass:16,effective:2,scale:.125})
  const {mass,effective,scale}=factor([{p:.125},{p:.625}])
  assert.ok(Math.abs(mass*scale-effective)<1e-9)
  assert.ok(effective>1&&effective<2)
})
test('recovery does not mutate logged propensities or discount exhaustive rows',()=>{
  const one=Object.fromEntries(keys.map(t=>[t,1]))
  const results=Object.fromEntries(['base',...catalog].map(a=>[a,{hash:a,win:a==='cross',timeout:false}]))
  const state=initial([{index:51,one,players:2,results}])
  assert.deepEqual(stable(state,52).policy,update(state,52).policy)
  const sparse=state.evidence.map(t=>({...t,index:52,p:.125}))
  state.evidence.push(...sparse)
  const prior=structuredClone(state)
  assert.equal(stable(state,53).coverage[0].weight,2)
  assert.equal(update(state,53).coverage[0].weight,9)
  assert.deepEqual(state,prior)
  assert.throws(()=>stable(state,52))
  assert.throws(()=>stable(state,53,'unknown'))
})
