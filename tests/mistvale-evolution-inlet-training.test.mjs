import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,indices,training,validate} from '../scripts/mistvale-evolution-inlet-training.mjs'
import {distribution,sealed} from '../scripts/mistvale-evolution-inlet-maps.mjs'

const read=name=>JSON.parse(readFileSync(join(home,name+'.json'),'utf8'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const range=(n,k=0)=>Array.from({length:n},(_,j)=>j+k)

test('search only, full 30 batches with 108 seat rotations and balanced factions per batch',()=>{
  const {maps,key}=training(),bank=read('manifest')
  assert.equal(digest(bank),key)
  assert.equal(bank.split,'search')
  assert.equal(bank.trainingThrough,210)
  assert.deepEqual(indices,range(30,181))
  assert.deepEqual(bank.inputs.map(([index])=>index),indices)
  assert.equal(new Set(bank.inputs.map(([,hash])=>hash)).size,30)
  assert.ok(bank.inputs.every(([,hash])=>/^[a-f0-9]{64}$/.test(hash)))
  for(const index of indices){
    const rows=maps.filter(t=>t.index===index)
    assert.deepEqual(rows.map(t=>t.i),range(36,index*36))
    assert.equal(rows.flatMap(t=>t.seats).length,108)
    for(const m of rows){
      assert.deepEqual(Object.keys(m),['index','i','config','terrain','players','seats'])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      assert.deepEqual(m.seats,range(m.players))
      assert.equal(m.players,m.config.races.length)
    }
    const open=rows.filter(t=>!t.config.townLimits?.actions&&t.config.victory==='leaders')
    assert.deepEqual(open.map(t=>t.players).sort(),[2,2,3,3,4,4])
    for(const n of [2,3,4]){
      const group=rows.filter(t=>t.players===n)
      for(const k of range(n))assert.deepEqual(group.map(t=>t.config.races[k]).sort(),range(6).flatMap(i=>[i,i]))
    }
  }
  validate(maps,read('excluded'))
})

test('all 29,376 previous terrain hashes and all 864 Inlet dev maps remain excluded',()=>{
  const {key,maps:dev}=sealed(),{maps}=training(),bank=read('manifest')
  const old=read('../inlet-maps/manifest'),history=read('../inlet-maps/excluded'),excluded=read('excluded')
  assert.equal(digest(old),key)
  assert.equal(digest(history),old.history)
  assert.deepEqual([bank.parent,old.trainingThrough,old.riverThrough,history.length,dev.length],[key,180,50,29376,864])
  assert.deepEqual(excluded,[...history,...dev.map(t=>t.terrain)].sort())
  assert.equal(digest(excluded),bank.history)
  assert.equal(excluded.length,30240)
  assert.equal(new Set([...excluded,...maps.map(t=>t.terrain)]).size,31320)
  assert.equal(new Set([...dev,...maps].map(t=>t.config.seed)).size,1944)
})

test('all rules have coverage and all seat denominators are preserved',()=>{
  const {maps}=training(),stats=read('distribution')
  assert.deepEqual(distribution(maps),stats)
  assert.equal(digest(stats),read('manifest').distribution)
  assert.deepEqual([stats.all.maps,stats.all.seats,stats.openLeaders.maps,stats.openLeaders.seats],[1080,3240,180,540])
  for(const g of Object.values(stats)){
    for(const dim of ['mode','limits','victory','players','fog','cells'])
      for(const f of ['maps','seats'])assert.equal(Object.values(g[dim]).reduce((s,m)=>s+m[f],0),g[f])
    for(const p of [2,3,4])assert.deepEqual(g.players[p],{maps:g.maps/3,seats:g.maps/3*p})
  }
  assert.equal(stats.all.capped.maps,720)
  assert.equal(stats.all.cells.length,108)
  assert.ok(stats.all.cells.every(t=>t.maps>0))
  assert.equal(stats.openLeaders.cells.filter(t=>t.maps>0).length,18)
})

test('reject duplicated, shifted or partially rotated training data',()=>{
  const {maps}=training()
  assert.throws(()=>validate(maps,[maps.at(-1).terrain]))
  assert.throws(()=>validate(maps,[],new Set([maps.at(-1).config.seed])))
  assert.throws(()=>validate(maps.slice(1),[]))
  for(const edit of [
    m=>{m[0].config.seed=0},
    m=>{m[0].config.seed=0x80000000},
    m=>{m[0].config.seed=m[2].config.seed},
    m=>{m[0].terrain=m[3].terrain},
    m=>{m[0].seats.reverse()},
    m=>{m[0].seats.pop()},
    m=>{m[0].config.races[1]=m[0].config.races[0]},
    m=>{m[0].config.fog='invalid'},
    m=>{m[0].config.victory='invalid'},
    m=>{m[0].index++}
  ]){
    const copy=maps.slice()
    copy[0]=structuredClone(maps[0])
    edit(copy)
    assert.throws(()=>validate(copy,[]),assert.AssertionError)
  }
})
