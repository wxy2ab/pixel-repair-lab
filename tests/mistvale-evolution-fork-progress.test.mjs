import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {test} from 'node:test'
import {combine,current} from '../scripts/mistvale-evolution-fork-progress.mjs'

test('training coverage counts concurrent wins once and retains every attribution',()=>{
  const ids=['1-1','2-3','7-29']
  assert.deepEqual(combine(ids,['first',['1-1','7-29','7-29']],['pilot',['7-29','7-9']]),
    {solved:{'1-1':['first'],'7-29':['first','pilot']},remaining:['2-3']})
  assert.deepEqual(ids,['1-1','2-3','7-29'])
  assert.throws(()=>combine(['7-0','7-0']))
})
test('committed rounds reconstruct both pilot model digests and all new wins',t=>{
  if(!existsSync(new URL('../training/mistvale/evolution/fork/progress/latest.json',import.meta.url)))
    return t.skip('Local continuation search is unavailable')
  const result=current()
  const {pilot,summary,remaining,solved}=result
  assert.equal(summary.won+remaining.length,1024)
  assert.equal(Object.keys(solved).length+remaining.length,132)
  assert.ok(remaining.every(id=>!solved[id]))
  assert.equal(pilot.rounds.length,pilot.models.length)
  assert.equal(pilot.original,7)
  assert.equal(pilot.first,19)
  let victories=pilot.first
  for(const r of pilot.rounds){
    victories+=r.newWins.length
    assert.equal(victories,r.won)
    assert.equal(r.remaining.length+r.won,32)
    assert.equal(r.newWins.length+r.improved.length,pilot.changes.filter(c=>c.step===r.step).length)
  }
})
