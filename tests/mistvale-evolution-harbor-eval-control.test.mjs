import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {get,home,indices,panel,validate} from '../scripts/mistvale-evolution-harbor-eval-maps.mjs'
import {game} from '../scripts/mistvale-evolution-harbor-eval-control.mjs'

const bank=get(home,'manifest'),old=get(home,'excluded')
test('All three reserved development blocks exclude training and historical terrain',()=>{
  assert.equal(digest(bank),'7547c39ca82db36950702d66514cf581cbec0fe5f10dd84613301eddbb3e2298')
  assert.equal(digest(old),bank.history)
  assert.equal(old.length,13980)
  validate(bank.maps,old)
  assert.equal(new Set(old.concat(bank.maps.map(t=>t.terrain))).size,13980+432)
  for(const n of [-1,.5,3])assert.throws(()=>indices(n))
  for(let block=0;block<3;block++){
    const {tasks,maps,batches}=panel(block)
    assert.deepEqual(batches,[14601,14602,14603,14604].map(k=>k+4*block))
    assert.equal(new Set(tasks.map(t=>t.i+'/'+t.seat)).size,216)
    assert.equal(maps.length,72)
    for(const p of [2,3,4]){
      assert.equal(tasks.filter(t=>t.players===p).length,p*24)
      const selected=maps.filter(m=>m.players===p)
      assert.ok(selected.every(m=>m.config.victory==='leaders'))
      for(const fog of ['off','partial','all'])assert.equal(selected.filter(m=>m.config.fog===fog).length,8)
      assert.equal(selected.filter(m=>!m.config.townLimits?.actions).length,8)
    }
  }
})

test('Duplicate, swapped, omitted, imbalanced or cross-partition tasks are rejected',()=>{
  for(const mutate of [
    x=>x.pop(),x=>x.reverse(),x=>x[0].seats.reverse(),x=>x[2].seats.pop(),
    x=>x.at(-1).terrain=x[0].terrain,x=>x[0].terrain=old.at(-1),
    x=>x[0].config.seed=x[1].config.seed,x=>x[1].config.seed=0xc0000000,x=>x[1].config.seed=0x7fffffff,
    x=>x.find(m=>m.config.victory==='leaders').config.fog='unknown',
    x=>x.find(m=>m.config.victory==='leaders').config.victory='eliminate',
    x=>x[0].config.races[1]=x[0].config.races[0]
  ]){
    const copy=structuredClone(bank.maps)
    mutate(copy)
    assert.throws(()=>validate(copy,old),assert.AssertionError)
  }
})
test('Control plan pins the weights and every physical seat without inspecting any games',()=>{
  const {dir,maps,tasks}=panel(0),path=join(dir,'control'),plan=get(path,'plan')
  assert.equal(digest(plan),'8ef3314db51c78993d8dba996ffc790e758c0d7b8cb87348b465f5ba4e015c71')
  assert.deepEqual(plan.maps,maps.map(m=>m.i))
  assert.deepEqual(plan.tasks,tasks)
  assert.equal(plan.weights,digest(get(path,'weights')))
  assert.equal(plan.bank,digest(bank))
  assert.equal(plan.split,'dev')
  assert.equal(plan.stream,0)
  const map=maps[0]
  for(const [k,f] of [[null,()=>{}],[0,null],[map.players,()=>{}],[-1,()=>{}],[.5,()=>{}]])
    assert.throws(()=>game(null,{},map,k,f),assert.AssertionError)
})
