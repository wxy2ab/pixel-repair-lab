import assert from 'node:assert/strict'
import test from 'node:test'
import {combine,weights,rolling} from '../scripts/mistvale-evolution-truce-calibrate.mjs'
const t={n:34,town:0,attack:false,win:true,schedule:.05,danger:.95,victory:.95,outlook:.05}
test('a block cannot change its own forecast or another economy rule',()=>{
  const rows=[t,{...t,n:35},{...t,n:35,town:1}]
  const a=rolling(rows),b=rolling(rows.map(r=>r.n===35?{...r,attack:true,win:false}:r))
  assert.deepEqual(a.out.map(t=>[t.outcome,t.risk]),b.out.map(t=>[t.outcome,t.risk]))
  assert.ok(Math.abs(a.out[0].risk-.5)<1e-12)
  assert.ok(Math.abs(a.out[2].risk-.5)<1e-12)
  assert.ok(a.out[1].risk<.5&&a.out[1].outcome>.5)
})
test('bad or sparse histories cannot produce invalid mixtures',()=>{
  assert.deepEqual(weights([]),{risk:.5,outcome:.5})
  const w=weights(Array(100).fill(t))
  assert.deepEqual(w,{risk:0,outcome:1})
  assert.equal(combine(t,w).risk,t.schedule)
  assert.throws(()=>weights([{...t,win:NaN}]))
})
