import test from 'node:test'
import assert from 'node:assert/strict'
import {boundary} from '../scripts/mistvale-rl-handoff.mjs'
test('handoff excludes the first teacher command even with skipped seats or missing rounds',()=>{
  const trace=[[0,1],[1,4],[1,4],[2,6],[0,7]]
  assert.equal(boundary(trace,4),3)
  assert.equal(boundary(trace,5),3)
  assert.equal(boundary(trace,7),5)
  assert.throws(()=>boundary([...trace,[2,4]],5))
})
