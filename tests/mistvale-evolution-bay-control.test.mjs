import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,indices,validate,setup,sealed,load,run} from '../scripts/mistvale-evolution-bay-control.mjs'

const bank=join(home,'manifest.json')
function fixture(){
  return indices.flatMap(index=>Array.from({length:36},(_,j)=>{
    const i=index*36+j,players=2+j%3,r=Math.floor(j/3)
    const seats=Array.from({length:players},(_,k)=>k)
    const config={seed:0x80000000+i,sides:players,races:seats.map(k=>'race-'+k),
      fog:['off','partial','all'][r%3],victory:r<6?'leaders':'eliminate',
      townLimits:r<2?undefined:{actions:1}}
    return {i,index,players,config,seats,terrain:digest(i),
      get result(){throw Error('Reading an outcome while choosing maps')}}
  }))
}
test('reserve complete batches from 14593, skipping both earlier Harbor allocations',()=>{
  assert.deepEqual(indices,[14593,14594,14595,14596,14597,14598,14599,14600,14639,14640,14641,14642])
  const maps=fixture()
  validate(maps,[])
  assert.throws(()=>validate(maps.slice(1),[]))
  assert.throws(()=>validate(maps,[maps[12].terrain]))
  assert.throws(()=>validate(maps,[],new Set([maps[12].config.seed])))
})
test('enforce development prefix, assigned seats, distinct terrain and balanced rules',()=>{
  for(const edit of [
    m=>{m[0].config.seed=0x7fffffff},
    m=>{m[0].config.seed=0xc0000000},
    m=>{m[0].config.seed=m[1].config.seed},
    m=>{m[0].terrain=m[1].terrain},
    m=>{m[0].seats.reverse()},
    m=>{m[0].config.races[0]=m[0].config.races[1]},
    m=>{m[0].config.fog='all'},
    m=>{m[0].config.townLimits={actions:1}},
    m=>{m[0].config.victory='eliminate'}
  ]){
    const maps=fixture()
    edit(maps)
    assert.throws(()=>validate(maps,[]),assert.AssertionError)
  }
})
test('unknown group or worker budget is rejected before starting a game',async()=>{
  assert.throws(()=>setup('any'))
  for(const threads of [0,3,1.5])await assert.rejects(run({threads}))
})
test('frozen partitions cover every physical leader seat exactly once',{skip:!existsSync(bank)},()=>{
  const manifest=read(bank)
  const open=setup(),limited=setup('limited')
  assert.equal(open.plan.bank,digest(manifest))
  assert.equal(open.plan.bank,limited.plan.bank)
  assert.equal(open.plan.weights,limited.plan.weights)
  assert.notEqual(open.key,limited.key)
  assert.deepEqual([open.maps.length,open.tasks.length,limited.maps.length,limited.tasks.length],[72,216,144,432])
  const select=m=>m.config.victory==='leaders'
  const all=manifest.maps.filter(select).flatMap(m=>m.seats.map(seat=>[m.i,seat]))
  assert.deepEqual([...open.tasks,...limited.tasks].map(t=>[t.i,t.seat]).sort(),all.sort())
  assert.ok(open.maps.every(m=>!m.config.townLimits?.actions))
  assert.ok(limited.maps.every(m=>m.config.townLimits?.actions>0))
})
for(const group of ['open','limited']){
  const file=join(home,group,'verified.json')
  test(group+' receipts match the complete seal and reject a different map or key',{skip:!existsSync(file)},()=>{
    const db=setup(group),{seal}=sealed(db)
    assert.equal(seal.key,db.key)
    const map=db.maps[0]
    assert.throws(()=>load({...db,key:'different'},map))
    assert.throws(()=>load(db,{...map,terrain:digest('different')}))
  })
}
