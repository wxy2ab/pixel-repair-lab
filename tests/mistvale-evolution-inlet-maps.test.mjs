import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,indices,sealed,validate,distribution,economy} from '../scripts/mistvale-evolution-inlet-maps.mjs'

const read=name=>JSON.parse(readFileSync(join(home,name+'.json'),'utf8'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const range=(n,k=0)=>Array.from({length:n},(_,j)=>j+k)

test('all 24 complete development batches, each nominal seat and all six races',()=>{
  const {maps,key}=sealed(),manifest=read('manifest')
  assert.equal(digest(manifest),key)
  assert.deepEqual(indices,range(24,14933))
  assert.deepEqual(manifest.inputs.map(([id])=>id),indices)
  for(const id of indices){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+id)))
    const rows=maps.filter(t=>t.index===id)
    assert.equal(rows.length,36)
    assert.equal(rows.flatMap(t=>t.seats).length,108)
    assert.deepEqual(rows.map(t=>t.i),range(36,id*36))
    const eligible=rows.filter(t=>!t.config.townLimits?.actions&&t.config.victory==='leaders')
    assert.deepEqual(eligible.map(t=>t.players).sort(),[2,2,3,3,4,4])
    for(const n of [2,3,4]){
      const group=rows.filter(t=>t.players===n)
      for(const k of range(n))assert.deepEqual(group.map(t=>t.config.races[k]).sort(),range(6).flatMap(i=>[i,i]))
    }
  }
  validate(maps,read('excluded'))
})

test('previous reservations through Tideline, training to 180, and River 47–50 are disjoint',()=>{
  const m=read('manifest'),old=read('../tideline-maps/manifest'),river=read('river-47-50')
  const prev=read('../tideline-maps/excluded'),excluded=read('excluded')
  assert.equal(m.parent,digest(old))
  assert.equal(digest(prev),old.history)
  assert.equal(digest(river),m.river)
  assert.equal(m.riverThrough,50)
  assert.deepEqual(river.map(t=>t.stage),range(4,47))
  const last=read('../tideline-maps/river-46')
  assert.equal(digest(last),old.river)
  for(const stage of river)assert.deepEqual([stage.search.length,stage.arena.length,stage.digestConfig],
    [128,64,last.digestConfig])
  const training=read('../tideline-maps/routing-133-180')
  assert.equal(digest(training),m.training)
  assert.deepEqual(training.map(t=>t.index),range(48,133))
  assert.ok(training.every(t=>t.terrain.length===36&&/^[0-9a-f]{64}$/.test(t.key)))
  assert.deepEqual([prev.length,old.maps.length],[27744,864])
  assert.equal(digest(excluded),m.history)
  assert.deepEqual(excluded,[...prev,...old.maps.map(t=>t.terrain),...river.flatMap(t=>[...t.search,...t.arena])].sort())
  assert.equal(new Set(excluded).size,29376)
  assert.ok(Math.max(...old.indices)<Math.min(...m.indices))
  assert.equal(m.trainingThrough,180)
  const keys=new Set(excluded)
  assert.ok(read('../delta-control/excluded').every(t=>keys.has(t)))
  assert.ok(read('../delta-control/manifest').training.every(b=>b.terrain.every(t=>keys.has(t))))
  assert.ok(training.every(t=>t.terrain.every(h=>keys.has(h))))
  assert.ok([...last.search,...last.arena].every(h=>keys.has(h)))
  assert.ok(m.maps.every(t=>!keys.has(t.terrain)))
  assert.equal(new Set([...old.maps,...m.maps].map(t=>t.config.seed)).size,1728)
})

test('all-rule counts and unrestricted leader counts preserve full subgroup denominators',()=>{
  const {maps}=sealed(),stats=read('distribution')
  assert.deepEqual(distribution(maps),stats)
  assert.equal(digest(stats),read('manifest').distribution)
  assert.deepEqual([stats.all.maps,stats.all.seats,stats.openLeaders.maps,stats.openLeaders.seats],[864,2592,144,432])
  for(const [k,g] of Object.entries(stats)){
    for(const dim of ['mode','limits','victory','players','fog','cells']){
      for(const field of ['maps','seats'])assert.equal(Object.values(g[dim]).reduce((v,t)=>v+t[field],0),g[field])
    }
    assert.equal(g.cells.length,108)
    for(const p of [2,3,4]){
      assert.deepEqual(g.players[p],{maps:g.maps/3,seats:g.maps/3*p})
      for(const f of ['off','partial','all']){
        const expected=maps.filter(t=>t.players===p&&t.config.fog===f&&
          (k==='all'||!t.config.townLimits&&t.config.victory==='leaders'))
        assert.deepEqual(g.byPlayers[p][f],{maps:expected.length,seats:p*expected.length})
      }
    }
  }
  for(const k of ['open','mixed','strict'])assert.equal(stats.all.limits[k].maps,288)
  assert.equal(stats.all.capped.maps,576)
  assert.equal(stats.openLeaders.capped.maps,0)
  assert.ok(stats.all.cells.every(t=>t.maps>0))
  assert.equal(stats.openLeaders.cells.filter(t=>t.maps>0).length,18)
  assert.deepEqual(stats.openLeaders.byPlayers[2].all,{maps:21,seats:42})
  assert.deepEqual(stats.openLeaders.byPlayers[3].all,{maps:19,seats:57})
  assert.deepEqual(stats.openLeaders.byPlayers[4].all,{maps:21,seats:84})
  assert.ok(maps.some(m=>m.config.townLimits?.actions===1&&economy(m.config)==='mixed'))
})

test('fail closed on reused seeds, terrain, partial rotations and damaged rule strata',()=>{
  const {maps}=sealed()
  assert.throws(()=>validate(maps,[maps.at(-1).terrain]))
  assert.throws(()=>validate(maps,[],new Set([maps.at(-1).config.seed])))
  assert.throws(()=>validate(maps.slice(1),[]))
  for(const edit of [
    m=>{m[0].config.seed=0x7fffffff},
    m=>{m[0].config.seed=0xc0000000},
    m=>{m[0].config.seed=m[2].config.seed},
    m=>{m[0].terrain=m[3].terrain},
    m=>{m[0].seats.reverse()},
    m=>{m[0].config.races[1]=m[0].config.races[0]},
    m=>{m[0].config.fog='invalid'},
    m=>{m[0].config.victory='invalid'},
    m=>{m[0].config.townLimits={actions:1}},
    m=>{m[0].index++}
  ]){
    const testMaps=maps.slice()
    testMaps[0]=structuredClone(maps[0])
    edit(testMaps)
    assert.throws(()=>validate(testMaps,[]),assert.AssertionError)
  }
})
