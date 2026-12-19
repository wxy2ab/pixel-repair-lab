import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root} from '../scripts/mistvale-evolution-inlet-lance-defer-study.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-panel.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {report} from '../scripts/mistvale-evolution-inlet-lance-report.mjs'

test('Keeping the entire planner turn restores the design case with the same town actions',()=>{
  const src=source(26),ref=control(src),dir=join(root,'map-26')
  const ticket=get(dir,'ticket'),{one,receipt}=verified(dir,digest(ticket),src.m,0,'defer')
  assert.equal(receipt.repairs,0)
  assert.deepEqual(one.data,ref.data)
  assert.equal(one.data.trace[1807][2].kind,'bond')
  const s=get(root,'closed-0')
  assert.equal(s.rows[0].issued,true)
  assert.equal(s.rows[0].volley.win,false)
  assert.equal(s.rows[0].y.win,true)
})
test('Only one trial was eligible for the first-pincer refinement on the historical boards',()=>{
  const {historical:h}=report()
  assert.deepEqual([h.volley.seats,h.volley.base,h.volley.gained,h.volley.lost],[36,11,3,1])
  assert.deepEqual([h.pincer.rerun,h.pincer.wins,h.defer.rerun,h.defer.wins],[1,13,1,14])
  assert.equal(h.groups.reduce((s,g)=>s+g.wins,0),h.volley.wins)
})
