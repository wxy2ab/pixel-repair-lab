import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as original} from '../scripts/mistvale-evolution-inlet-outlook-bank.mjs'
import {root as confirm} from '../scripts/mistvale-evolution-inlet-outlook-confirm-bank.mjs'
import {root as played} from '../scripts/mistvale-evolution-inlet-outlook-confirm.mjs'
import {root as index} from '../scripts/mistvale-evolution-inlet-outlook-confirm-index.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-outlook-complement.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-ground-patience-raid.mjs'
import {readSnapshot} from '../scripts/mistvale-evolution-inlet-ground-ledger-index.mjs'
const eq=assert.deepEqual
test('second panel pairs all strata, with fresh terrain and seed',()=>{
  const a=get(original,'manifest'),b=get(confirm,'manifest')
  eq([digest(b),b.split,b.maps.length],[get(confirm,'verified').key,'search',48])
  for(const [j,t] of b.maps.entries())eq(t.config,{...a.maps[j].config,seed:t.config.seed})
  const both=a.maps.concat(b.maps)
  for(const key of [m=>m.config.seed,m=>m.terrain,m=>m.i])eq(new Set(both.map(key)).size,96)
})
test('every recorded training step reproduces the next player, retry policy, and choice',()=>{
  for(const b of [1,2]){
    const s=get(index,'block-'+b),page=get(played,'closed-'+b)
    eq([s.chain,s.records.length,s.totals],[digest(page),16,page.totals])
    const next=join(played,'block-'+(b+1))
    eq(get(next,'plan').heads,digest(s.heads))
    eq(get(next,'heads'),s.heads)
    for(const t of s.records){
      eq(t.traces.length,t.attempts.filter(a=>a.weight).length)
      eq(new Set(t.attempts.map(a=>a.hash)).size,t.traces.length)
      const actual=get(join(played,'block-'+b,String(t.i)),'rows').examples[t.seat]
      const heads=get(join(played,'block-'+b),'heads')
      eq(select(heads,actual.trip,actual.base),t.decision)
    }
  }
})
test('a scout action and an economic change each provide a new verified four-player win',()=>{
  const {summary,records}=readSnapshot('df6564b1010e0059361ad4fb6ef3028b254b578ced3588977b3b27a5210bb876')
  eq(summary.unresolved,[[432575,2]])
  for(const [i,rounds,losses] of [[432557,23,32],[432581,34,44]]){
    const t=records.find(r=>r.i===i)
    eq(t.traces.filter(y=>y.win).map(y=>[y.rounds,y.losses]),[[rounds,losses]])
    const a=t.attempts.find(q=>q.weight&&q.recomputed)
    assert.ok(a.proof&&a.diff&&a.diff.now[0]===2)
    assert.notEqual(a.proof.was,a.proof.now)
  }
})
test('raid window and group size have independently recorded physical orders',()=>{
  const plans=menu()
  eq(new Set(plans.map(t=>t.go)).size,4)
  for(const go of [6,7,8,9])eq(plans.filter(q=>q.go===go).map(t=>t.team),[5,2])
  const d=join(home,'../inlet-ground-patience/677ed57f712914e65c8e2f22b42c9a8dea9eca1cba0d13aed1a1d0ddaab271b3')
  const {key,rows}=get(d,'sealed-6')
  eq(key,digest(get(d,'plan')))
  eq(new Set(rows.map(r=>r.y.hash)).size,6)
  assert.ok(rows.every(t=>t.orders&&t.aim&&t.diff.now[0]===2))
})
