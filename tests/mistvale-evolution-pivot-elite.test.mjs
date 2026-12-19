import test from 'node:test'
import assert from 'node:assert/strict'
import {dominates,elite,totals} from '../scripts/mistvale-evolution-pivot-elite.mjs'
const sample=(arm,rounds,losses,win=true,hash=arm)=>({arm,score:{rounds,losses,win,hash,timeout:false}})
test('do not throw away slower victories which save more troops',()=>{
  const quick=sample('fast',10,12),safe=sample('safe',14,6),slow=sample('slow',15,11)
  const r=elite([quick,safe,slow,sample('lost',7,2,false),sample('copy',10,12,true,'fast')])
  assert.equal(r.fastest,'fast')
  assert.equal(r.safest,'safe')
  assert.deepEqual(r.front,['fast','safe'])
  assert.equal(r.wins.length,3)
  assert.ok(dominates(safe.score,slow.score))
  assert.equal(dominates(safe.score,quick.score),false)
})
test('an existing win can improve without changing the seat count',()=>{
  const a=sample('cycle-staged',12,20),b=sample('pivot-staged-drive',10,19)
  const t=totals([{terrain:'board',baseline:a.score,attempts:2,...elite([a,b])}])
  assert.equal(t.reworked,1)
  assert.equal(t.overAllEarlier,1)
  assert.equal(t.first,t.won)
  assert.equal(t.witnesses,2)
  assert.equal(t.postOnly,0)
})
test('an unsolved seat keeps a map incomplete and an earlier loss cannot dominate a win',()=>{
  const a=sample('cycle-staged',10,1,false),b=sample('pivot-staged-drive',24,21)
  const t=totals([[a],[a,b]].map(xs=>({terrain:'same',baseline:a.score,attempts:xs.length,...elite(xs)})))
  assert.equal(t.allSeats,0)
  assert.equal(t.won,1)
  assert.equal(t.noSeat,0)
  assert.equal(t.postOnly,1)
  assert.equal(t.maps,1)
})
