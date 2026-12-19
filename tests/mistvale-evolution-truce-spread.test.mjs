import test from 'node:test'
import assert from 'node:assert/strict'
import {diversify} from '../scripts/mistvale-evolution-truce-spread.mjs'
test('batch diversity reduces repeated plans before any trial outcomes are available',()=>{
  const city={value:.12,s:{group:'city'}},supply={value:.1,s:{group:'supply'}}
  const menus=[{key:'a',menu:[city,supply]},{key:'b',menu:[city,supply]},{key:'c',menu:[city]}]
  const before=structuredClone(menus)
  const {counts,out}=diversify(menus)
  assert.deepEqual(counts,{city:2,supply:1})
  assert.deepEqual(out.map(t=>t.pick),[city,supply,city])
  assert.deepEqual(menus,before)
  assert.throws(()=>diversify([{key:'d',menu:[]}]))
})
