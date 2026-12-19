import {test} from 'node:test'
import assert from 'node:assert/strict'
import {disjoint,setup,pair} from '../scripts/mistvale-evolution-inlet-sweep-blind.mjs'
import {report} from '../scripts/mistvale-evolution-campaign-stats.mjs'
import {raid} from '../scripts/mistvale-evolution-inlet-sweep-raid.mjs'

test('a duplicate ID, seed, or terrain is enough to reject a holdout map',()=>{
  const maps=[{i:1,config:{seed:7},terrain:'a'}]
  disjoint(maps,[{i:2,config:{seed:8},terrain:'b'}])
  for(const collision of [{i:1},{config:{seed:7}},{terrain:'a'}])
    assert.throws(()=>disjoint(maps,[collision]),/already referenced/)
})
test('the single frozen option covers the complete 48-map preallocation',()=>{
  const {plan}=setup()
  assert.deepEqual(plan.options,{raid})
  assert.equal(plan.maps.length,48)
  assert.equal(new Set(plan.maps.map(m=>m.index)).size,24)
  assert.ok(plan.maps.every(m=>m.config.victory==='eliminate'&&!m.config.townLimits?.actions&&m.players===4))
  assert.equal(plan.maps.flatMap(m=>m.seats).length,192)
})
function fixture(){
  const maps=[1,2].map(i=>({i,players:4,index:1,seats:[0,1,2,3],config:{fog:'all',richness:2}}))
  const result=(hash,win)=>({hash,win,timeout:false})
  const games=maps.flatMap(({i,seats})=>[
    {i,seat:null,arm:'base',combat:i,changes:0,results:seats.map(k=>result('a',k===1))},
    ...seats.map(seat=>({i,seat,arm:'raid',combat:i,changes:1,results:[result('b',i===1)]}))
  ])
  return {maps,games}
}
test('the comparison retains all seats, measures reversals, and resamples whole maps',()=>{
  const {maps,games}=fixture()
  const rows=pair({maps},games)
  const contrast=report(rows,['base','raid']).all.pairs.raidVsBase
  assert.deepEqual([contrast.gained,contrast.lost,contrast.net],[3,1,2])
  assert.deepEqual(contrast.ci95PP,[-25,75])
})
test('changed combat starts, mislabeled seats and an unannounced divergence are invalid',()=>{
  for(const delta of [{combat:7},{seat:2},{changes:0}]){
    const {maps,games}=fixture()
    Object.assign(games[1],delta)
    assert.throws(()=>pair({maps},games))
  }
})
