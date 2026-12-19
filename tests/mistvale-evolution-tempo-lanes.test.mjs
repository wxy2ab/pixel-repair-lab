import test from 'node:test'
import assert from 'node:assert/strict'
import {focus} from '../scripts/mistvale-evolution-tempo-reserve.mjs'
import {stats} from '../scripts/mistvale-evolution-tempo-lanes.mjs'

test('Two fronts and a feint lead to different deployments at the same primary pressure',()=>{
  const main={side:1,press:.45,probe:.12,elsewhere:.1}
  const second={side:2,press:.01,probe:.4,elsewhere:.42}
  assert.equal(focus([]),null)
  assert.equal(focus([main,second]).mode,'intercept')
  const split=focus([{...second,press:.28},main])
  assert.equal(split.mode,'reserve')
  assert.equal(split.other.side,2)
  assert.equal(focus([{...main,elsewhere:.51}]).mode,'reserve')
  assert.equal(focus([{...main,press:.2}]).mode,'reserve')
})
test('Preserve the matched denominator even when the original landing already covers an approach',()=>{
  const base={win:false,hash:'prior'},other={win:true,hash:'other'}
  const rows=[{base,reserve:base,intercept:other,intent:base,offer:{proposal:{mode:'reserve',split:true}}},
    {base:other,reserve:other,intercept:other,intent:other}]
  const s=stats(rows)
  assert.equal(s.n,2);assert.equal(s.offered,1);assert.equal(s.split,1)
  assert.equal(s.intercept.gained,1);assert.equal(s.reserve.changed,0)
  assert.equal(s.union,2);assert.equal(s.intent.wins,1)
})
