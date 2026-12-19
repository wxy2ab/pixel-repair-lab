import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {home,validate,indices} from '../scripts/mistvale-evolution-inlet-ray-bank.mjs'
import {setup,compare,assignment} from '../scripts/mistvale-evolution-inlet-ray-match.mjs'
import {domain} from '../scripts/mistvale-evolution-inlet-flow.mjs'

const bank=get(home,'manifest'),excluded=get(home,'excluded')
test('Fresh paired panel excludes all old terrain and freezes 24 complete, balanced batches',()=>{
  assert.equal(digest(excluded),bank.history)
  assert.equal(excluded.length,33240)
  assert.equal(indices.length,24)
  validate(bank.maps,excluded,[])
  const maps=structuredClone(bank.maps)
  maps[0].terrain=excluded[0]
  assert.throws(()=>validate(maps,excluded,[]),/terrain/)
  assert.throws(()=>validate(bank.maps,excluded,[bank.maps[0].config.seed]),/seed/)
})
test('Each scheduled execution runs on the same full seat rotation, without any trial outcomes',()=>{
  const {config}=setup()
  assert.equal(config.panel,digest(bank))
  assert.equal(config.maps.length,864)
  let paid=0
  for(const m of config.maps){
    const {arms,players}=m
    assert.deepEqual(arms,assignment(domain(m.config)))
    paid+=1+players*(new Set(Object.values(arms)).size-1)
    if(arms.expanded!==arms.ray){
      assert.equal(arms.ray,'base')
      assert.equal(m.group,'eliminate/limited/'+players)
      assert.deepEqual([arms.expanded,arms.alternate],players===2?['caravan','foundry']:['foundry','caravan'])
    }
    if(arms.ray==='raid')assert.equal(arms.alternate,'needle')
    if(arms.ray==='selector')assert.equal(arms.alternate,players===2?'selector':'prior')
  }
  assert.equal(paid,3168)
})
test('A shared result costs one game, a win by another execution never counts for the deployed one',()=>{
  const group='eliminate/limited/2',arms=assignment(group)
  const maps=[{i:1,index:1,players:2,seats:[0,1],group}]
  const rows=maps[0].seats.map(seat=>{
    const row={i:1,index:1,players:2,combat:1,seat,group,arms,results:{},orders:{},links:{}}
    for(const a of new Set(Object.values(arms))){
      const hash=a==='base'?'b':a+seat
      row.links[a]=hash
      row.orders[a]=0
      row.results[a]={hash,timeout:false,win:a==='foundry'||seat===0}
    }
    return row
  })
  const s=compare(rows,maps)
  assert.equal(s.physicalGames,5)
  assert.equal(s.all.arms.ray.wins,1)
  assert.equal(s.all.arms.expanded.wins,1)
  assert.equal(s.all.arms.alternate.wins,2)
  assert.throws(()=>compare(rows.slice(1),maps))
  rows[1].links.caravan=rows[0].links.caravan
  assert.throws(()=>compare(rows,maps))
})
