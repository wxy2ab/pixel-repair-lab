import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,proposals} from '../scripts/mistvale-evolution-truce-reserve.mjs'
const s={group:'city',players:3,free:true,age:'deploy',near:false,cash:false,pressure:false,stock:false,risk:'unknown'}
const row={frames:[{offset:1,p:{round:5,town:0,players:3,stock:0,cover:0,gold:0}}]}
const data={trace:[[1,5,{kind:'end'}],[0,5,{kind:'economy',op:'build'}],[0,5,{kind:'recruit'}],
  [0,5,{kind:'economy',op:'upgrade'}],[0,5,{kind:'end'}],[1,5,{kind:'recruit'}]]}
const seen=new Set([1])
test('new probes skip paid actions, preserve active seat and use turn-relative offsets',()=>{
  const x=proposals({seat:0},data,row,null,seen,[{s,success:true}])
  assert.deepEqual(x.map(t=>[t.cut.offset,t.cut.step]),[[3,2],[2,1]])
  assert.deepEqual(x[0].s,s)
  assert.deepEqual(Array.from(seen),[1])
})
test('following a loss an untested alternative can outrank the failed category',()=>{
  const m=[{s,success:false}]
  const a=proposals({seat:0},data,row,null,seen,m)
  assert.equal(a[0].s.group,'troops')
  assert.equal(m.length,1)
  assert.ok(estimate(s,m)<estimate(s,[]))
  const next=[...m,{s,success:true}]
  assert.equal(proposals({seat:0},data,row,null,seen,next)[0].s.group,'city')
})
