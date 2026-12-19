import assert from 'node:assert/strict'
import test from 'node:test'
import {balanced,indices,root} from '../scripts/mistvale-evolution-inlet-supply-panel.mjs'
import {setup,statistics} from '../scripts/mistvale-evolution-inlet-supply-match.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

// Only frozen input metadata is used. Deliberately make outcomes up to
// exercise the scoring logic without reading any actual development game.
test('Disjoint frozen panel, complete seats and no model promotion',()=>{
  const {plan,maps,models}=setup()
  assert.equal(plan.split,'dev')
  assert.equal(models.quote.mode,'quote')
  assert.ok(!Object.hasOwn(models,'search'))
  assert.equal(maps.length,432)
  assert.equal(maps.flatMap(t=>t.seats).length,1296)
  assert.equal(maps.filter(t=>t.config.townLimits?.actions).length,288)
  assert.deepEqual(indices,[15005,15006,15007,15008,15009,15010,15011,15012,15013,15014,15015,15016])
  for(const change of [t=>{t.terrain=maps[1].terrain},t=>{t.config.seed=100},t=>{t.seats.reverse()},
    t=>{t.config.races[0]=(t.config.races[0]+1)%6},t=>{t.i++}]){
    const altered=structuredClone(maps)
    change(altered[0])
    assert.throws(()=>balanced(altered))
  }
})
test('Seat scoring fails on missing seats and charges timeouts as non-wins',()=>{
  const {maps}=get(root,'plan')
  const rows=maps.flatMap(m=>m.seats.map(seat=>({i:m.i,seat,players:m.players,results:{
    base:{hash:'baseline',win:seat===0,timeout:false},
    supply:{hash:'synthetic',win:false,timeout:seat===0}
  }})))
  assert.throws(()=>statistics(rows.slice(1),maps))
  const s=statistics(rows,maps)
  assert.deepEqual([s.all.all.games,s.all.all.arms.base.wins,s.all.all.arms.supply.wins,s.all.all.arms.supply.timeouts],
    [1296,432,0,432])
  for(const n of [2,3,4]){
    const p=s.all.byPlayers[n]
    assert.equal(p.games,144*n)
    assert.equal(p.arms.base.winRate,1/n)
    assert.equal(p.pairs.supplyVsBase.lost,144)
  }
  assert.equal(s.subsets.limited.all.games,864)
  assert.equal(s.subsets.open.all.games,432)
})
