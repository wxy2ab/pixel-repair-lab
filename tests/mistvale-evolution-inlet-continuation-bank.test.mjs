import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {distribution} from '../scripts/mistvale-evolution-inlet-maps.mjs'
import {home,indices,training,history,validate} from '../scripts/mistvale-evolution-inlet-continuation-bank.mjs'

const read=k=>JSON.parse(readFileSync(join(home,k+'.json'),'utf8'))
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
test('the regular bank pins 30 new training batches, every seat and scenario cell',()=>{
  const {key,maps}=training(),p=read('manifest'),proof=read('verified')
  assert.equal(key,digest(p))
  assert.deepEqual([indices.length,indices[0],indices.at(-1),maps[0].i,maps.at(-1).i],[30,211,240,7596,8675])
  assert.deepEqual([proof.maps,proof.seats,proof.openMaps,proof.openSeats],[1080,3240,180,540])
  assert.deepEqual(p.inputs.map(t=>t[0]),indices)
  assert.equal(new Set(p.inputs.map(t=>t[1])).size,30)
  const counts=distribution(maps)
  assert.deepEqual(read('distribution'),counts)
  assert.equal(digest(counts),p.distribution)
  assert.equal(counts.all.cells.filter(c=>c.maps>0).length,108)
  for(const n of [2,3,4]){
    const rows=maps.filter(t=>t.players===n)
    assert.deepEqual([rows.length,rows.flatMap(t=>t.seats).length],[360,n*360])
  }
})
test('future allocations exclude every reserved terrain and enumerated seed',()=>{
  const {key,maps}=training(),h=history(),p=read('manifest')
  assert.equal(key,h.key)
  assert.equal(p.count,34968)
  assert.equal(p.seedCount,211*36+60*192+204*36)
  assert.equal(p.chain[0].key,p.parent)
  assert.equal(p.chain.at(-1).first,14801)
  const terrain=new Set(h.excluded),used=new Set(h.seeds)
  assert.deepEqual([terrain.size,used.size],[p.count+1080,p.seedCount+1080])
  assert.equal(h.excluded.length,terrain.size)
  assert.equal(h.seeds.length,used.size)
  assert.ok(maps.every(m=>terrain.has(m.terrain)&&used.has(m.config.seed)))
  assert.ok(read('excluded').every(k=>terrain.has(k)))
  assert.ok(read('seeds').every(k=>used.has(k)))
})
test('reject seed substitution, old terrain, partial seats and imbalance',()=>{
  const {maps}=training()
  assert.throws(()=>validate(maps,[maps[0].terrain]),/Repeated terrain/)
  assert.throws(()=>validate(maps,[],new Set([maps[0].config.seed])),/Repeated seed/)
  assert.throws(()=>validate(maps.slice(1)))
  for(const change of [
    m=>m.config.seed++,m=>m.config.seed=0x80000000,m=>m.terrain=maps[4].terrain,
    m=>m.seats.reverse(),m=>m.seats.pop(),m=>m.i++,m=>m.index++,m=>m.config.races.reverse(),
    m=>m.config.fog=m.config.fog==='all'?'off':'all',m=>m.config.victory='invalid',
    m=>m.config.richness=0,m=>m.config.townLimits={actions:1,trade:1,build:2,unknown:1}
  ]){
    const altered=maps.slice()
    altered[0]=structuredClone(maps[0])
    change(altered[0])
    assert.throws(()=>validate(altered),assert.AssertionError)
  }
})
