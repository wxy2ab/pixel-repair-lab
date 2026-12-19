import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {home,indices,sealed,validate} from '../scripts/mistvale-evolution-cairn-maps.mjs'

const read=f=>JSON.parse(readFileSync(join(home,f+'.json'),'utf8'))
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')

test('the sealed development bank contains every map and physical seat',()=>{
  const {key,maps}=sealed(),manifest=read('manifest')
  assert.equal(digest(manifest),key)
  assert.deepEqual(indices,Array.from({length:24},(_,j)=>14801+j))
  assert.deepEqual(manifest.inputs.map(([index])=>index),indices)
  validate(maps,read('excluded'))
  for(const m of maps)assert.deepEqual(Object.keys(m),['index','i','config','terrain','players','seats'])
  for(const index of indices){
    const block=maps.filter(m=>m.index===index)
    assert.equal(block.length,36)
    assert.equal(block.flatMap(m=>m.seats).length,108)
    assert.equal(block.filter(m=>m.config.victory==='leaders'&&!m.config.townLimits?.actions).length,6)
  }
  maps[0].config.seed=0
  assert.notEqual(sealed().maps[0].config.seed,0)
})

test('history is the union of prior reservations and every newly excluded terrain',()=>{
  const data=read('manifest'),delta=read('../delta-control/manifest'),prev=read('../delta-control/excluded')
  const sequence=read('../sequence-river/'+data.sequence+'/plan'),history=read('history')
  const duels=read('../delta/duels/'+data.duels+'/plan')
  assert.equal(digest(delta),data.parent)
  assert.equal(digest(prev),delta.history)
  assert.equal(digest(sequence),data.sequence)
  assert.equal(digest(duels),data.duels)
  assert.equal(digest(history),data.supplement)
  assert.deepEqual(history.batches.map(q=>[q.index,q.key]),duels.inputs)
  const previous=new Set([...prev,...delta.maps.map(t=>t.terrain),...sequence.maps.map(t=>t.terrain),
    ...history.batches.flatMap(t=>t.maps.map(([_,h])=>h)),...history.stages.flatMap(t=>t.tiles)])
  assert.equal(previous.size,21744)
  assert.ok(duels.maps.every(m=>previous.has(m.terrain)))
  assert.deepEqual([...previous].sort(),read('excluded'))
  assert.equal(digest(read('excluded')),data.history)
  assert.ok(sealed().maps.every(t=>!previous.has(t.terrain)))
})

test('do not refill collisions or change seats, seeds or rule balance',()=>{
  const {maps}=sealed()
  assert.throws(()=>validate(maps.slice(1),[]))
  assert.throws(()=>validate(maps,[maps.at(-1).terrain]))
  assert.throws(()=>validate(maps,[],new Set([maps[82].config.seed])))
  for(const edit of [
    m=>{m[0].config.seed=0x7fffffff},
    m=>{m[0].config.seed=0xc0000000},
    m=>{m[0].config.seed=m[2].config.seed},
    m=>{m[0].terrain=m[2].terrain},
    m=>{m[0].seats.reverse()},
    m=>{m[0].config.races[1]=m[0].config.races[0]},
    m=>{m[0].config.fog='invalid'},
    m=>{m[0].config.victory='invalid'},
    m=>{m[0].i++}
  ]){
    const copy=structuredClone(maps)
    edit(copy)
    assert.throws(()=>validate(copy,[]),assert.AssertionError)
  }
})
