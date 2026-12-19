import assert from 'node:assert/strict'
import test from 'node:test'
import {policy,schedule,stats,aggregate,arms,defaults} from '../scripts/mistvale-evolution-inlet-rival-arms.mjs'
import {options} from '../scripts/mistvale-evolution-inlet-scout-hunt.mjs'
import {variants} from '../scripts/mistvale-evolution-inlet-scout-flank.mjs'
const game=(win,actions=500,timeout=false)=>({win,actions,timeout})
const row=(better,slow=false)=>Object.fromEntries(['base',...arms].map(k=>[k,game(k===better,500,k===better&&slow)]))
const job=schedule([],3)
test('The four-way intervention compares the same R5 opening before reassigning units at R6',()=>{
  assert.deepEqual(variants[options[0].lead],{name:'wing3',rank:1,arm:'v5',guard:null})
  assert.equal(options[0].start,6)
  assert.deepEqual([defaults(3),defaults(4)],['marksman','pair'])
  for(const k of arms)assert.equal(typeof policy(k,3),'function')
  assert.throws(()=>policy('typo',4))
})
test('Search learns a cheap rescue even when the candidate loses previously won seats',()=>{
  const rows=[row('column'),row('column'),row('focus')],t=stats(3,rows,job)
  assert.equal(t.solved,3)
  const next=schedule([t,t,t,t,t],3)
  assert.equal(next.live,'column')
  assert.deepEqual(next.queue[0],'focus')
  assert.deepEqual([...next.queue].sort(),['focus','hunt0','rally','wait','wing3'])
  const v=stats(3,rows,next)
  assert.equal(v.tries,1);assert.equal(v.fixed,5)
  const s=aggregate([v])
  assert.equal(s.saved.focus,1);assert.equal(s.lost.focus,2)
})
test('Live promotion needs distinct improving rotations in the same group without excess timeouts',()=>{
  const t=stats(3,[row('rally'),row('rally'),row('column')],job)
  assert.equal(schedule([t,t,t],3).live,'column')
  assert.equal(schedule([t,t,t,t],3).live,'rally')
  assert.equal(schedule([t,t,t,t],4).live,'column')
  const failed=row('base')
  failed.rally=game(false,500,true)
  const v=stats(3,[failed,failed,failed],job)
  assert.equal(schedule([t,t,t,t,v],3).live,'column')
})
test('A failed first attempt consumes its trial even when no candidate wins',()=>{
  const t=stats(3,[row('base'),row('column'),row('v5')],job)
  assert.equal(t.tries,10)
  assert.equal(t.solved,2)
  assert.equal(t.live,1)
})
