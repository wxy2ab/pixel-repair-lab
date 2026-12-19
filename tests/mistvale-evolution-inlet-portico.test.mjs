import test from 'node:test'
import assert from 'node:assert/strict'
import {roster,summary,train} from '../scripts/mistvale-evolution-inlet-portico.mjs'
import {decision} from '../scripts/mistvale-evolution-inlet-portico-policy.mjs'

const g='eliminate/limited/4'
const game=(i,n)=>({i,players:n,seats:Array.from({length:n},(_,j)=>j),terrain:'terrain'+i,
  config:{seed:i,victory:n===4?'eliminate':'leaders',townLimits:{actions:1},sides:n,races:Array(n).fill('x')}})
test('pre-scheduled maps use no win labels and include every seat',()=>{
  const jobs=roster([game(9,4),game(3,4),game(7,3),game(8,3)])
  assert.deepEqual(jobs.map(t=>t.i),[3,3,3,3,7,7,7])
  assert.deepEqual(jobs.map(t=>t.seat),[0,1,2,3,0,1,2])
})
const result=win=>({hash:win?'a':'b',win,timeout:false})
const rows=[192,193,194].map(index=>({index,group:g,i:index*36,window:{x:{}},chosen:'caravan',
  results:{caravan:result(false),normal:result(false),line:result(false),guild:result(true)}}))
test('score against continued investment and require at least three completed batches',()=>{
  const m=train(rows,195).model
  assert.equal(decision(m,g,{}),'guild')
  assert.equal(decision(m,g,null),'caravan')
  assert.equal(decision(train(rows.slice(0,2),194).model,g,{}),'caravan')
  assert.throws(()=>train(rows,194))
})
test('one actual preselected route per seat, never the best of four as an online result',()=>{
  const s=summary(rows)
  assert.equal(s.covered,3)
  assert.equal(s.metrics.chosen.wins,0)
  assert.equal(s.metrics.guild.more,3)
})
