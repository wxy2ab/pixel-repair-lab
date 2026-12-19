import test from 'node:test'
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {root,reserve,validateBatch} from '../scripts/mistvale-evolution-inlet-selfplay-bank.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

setPriority(0,constants.priority.PRIORITY_LOW)
test('the first sealed page is reproducible, balanced, and excludes high seed namespaces',async()=>{
  const {key,maps}=await reserve(0,true)
  const page=get(root,'page-0')
  assert.equal(key,digest(page.manifest))
  assert.deepEqual(maps,page.manifest.maps)
  assert.deepEqual([maps.length,maps.flatMap(t=>t.seats).length,maps[0].i,maps.at(-1).i],[36,108,468000,468035])
  for(const n of [2,3,4])assert.equal(maps.filter(t=>t.players===n).length,12)
  for(const t of maps)assert.ok(t.config.seed>0&&t.config.seed<0x80000000)
})
test('reject repeated layouts, duplicate or held-out seeds, bad seat rotations and malformed coverage',()=>{
  for(const mutate of [
    maps=>{maps[3].terrain=maps[0].terrain},
    maps=>{maps[1].config.seed=maps[0].config.seed},
    maps=>{maps[1].config.seed=0x80000000},
    maps=>{maps[0].seats.reverse()},
    maps=>{maps[0].config.mode='missing'}
  ]){
    const {maps}=get(root,'page-0').manifest
    mutate(maps)
    assert.throws(()=>validateBatch(0,maps))
  }
})
test('reject invalid indices before any lock, read, or generation',async()=>{
  for(const n of [-1,0.5,1000,NaN,'1'])await assert.rejects(reserve(n),/Outside/)
})
