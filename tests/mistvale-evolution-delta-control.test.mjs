import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home as bayHome,setup as bay} from '../scripts/mistvale-evolution-bay-control.mjs'
import {home,indices,validate,setup,sealed,load,run} from '../scripts/mistvale-evolution-delta-control.mjs'

const manifest=join(home,'manifest.json'),proof=join(home,'open','verified.json')
function fixture(){
  return indices.flatMap(index=>Array.from({length:36},(_,j)=>{
    const i=index*36+j,players=2+j%3,r=Math.floor(j/3)
    const seats=Array.from({length:players},(_,k)=>k)
    const config={seed:0x80000000+i,sides:players,races:seats.map(k=>'race-'+k),
      fog:['off','partial','all'][r%3],victory:r<6?'leaders':'eliminate',
      townLimits:r<2?undefined:{actions:1}}
    return {i,index,players,config,seats,terrain:digest(i),
      get result(){throw Error('Outcome used for selection')}}
  }))
}
test('fixed complete batches, including every unused map, reject historical repeats',()=>{
  assert.deepEqual(indices,Array.from({length:12},(_,k)=>14643+k))
  const maps=fixture()
  validate(maps,[])
  assert.throws(()=>validate(maps.slice(1),[]))
  assert.throws(()=>validate(maps,[maps.at(-1).terrain]))
  assert.throws(()=>validate(maps,[],new Set([maps[20].config.seed])))
})
test('validate seed namespace, terrain, seats, factions, victory and rules',()=>{
  for(const edit of [
    m=>{m[0].config.seed=0x7fffffff},
    m=>{m[0].config.seed=0xc0000000},
    m=>{m[0].config.seed=m[1].config.seed},
    m=>{m[0].terrain=m[1].terrain},
    m=>{m[0].seats.reverse()},
    m=>{m[0].config.races[0]=m[0].config.races[1]},
    m=>{m[0].config.fog='partial'},
    m=>{m[0].config.townLimits={actions:2}},
    m=>{m[0].config.victory='eliminate'}
  ]){
    const maps=fixture()
    edit(maps)
    assert.throws(()=>validate(maps,[]),assert.AssertionError)
  }
})
test('decline other groups and excess threads',async()=>{
  for(const group of ['limited','both','any'])assert.throws(()=>setup(group))
  for(const threads of [0,3,1.5])await assert.rejects(run({threads}))
})
test('exclude all allocated Bay maps and future training through 132',{skip:!existsSync(manifest)},()=>{
  const data=read(manifest),prior=read(join(bayHome,'manifest.json')),old=read(join(bayHome,'excluded.json'))
  assert.equal(data.source,digest(prior))
  assert.equal(digest(old),prior.history)
  assert.deepEqual(data.training.map(t=>t.index),Array.from({length:32},(_,k)=>101+k))
  const excluded=new Set([...old,...prior.maps.map(m=>m.terrain),...data.training.flatMap(t=>t.terrain)])
  assert.deepEqual([...excluded].sort(),read(join(home,'excluded.json')))
  assert.ok(data.maps.every(t=>!excluded.has(t.terrain)))
})
test('all and only open leader seats, with the same native control as Bay',{skip:!existsSync(manifest)},()=>{
  const db=setup(),ref=bay('open'),data=read(manifest)
  assert.equal(db.plan.bank,digest(data))
  assert.equal(db.plan.prior,ref.key)
  assert.equal(db.plan.weights,ref.plan.weights)
  assert.deepEqual(db.weights,ref.weights)
  assert.deepEqual([db.maps.length,db.tasks.length],[72,216])
  const eligible=data.maps.filter(t=>t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  assert.deepEqual(db.maps,eligible)
  assert.deepEqual(db.tasks,eligible.flatMap(({index,i,players,seats})=>seats.map(seat=>({index,i,players,seat}))))
})
test('receipts are bound to the whole panel, assignment and trajectory',{skip:!existsSync(proof)},()=>{
  const db=setup(),{records,seal}=sealed(db)
  assert.deepEqual(seal,{key:db.key,maps:72,seats:216,records:digest(records)})
  const map=db.maps[0]
  assert.throws(()=>load({...db,key:'wrong'},map))
  assert.throws(()=>load(db,{...map,terrain:digest('wrong')}))
  for(const board of db.maps){
    const {game,receipt}=load(db,board)
    assert.equal(game.data.trace.length,receipt.n)
    assert.equal(game.data.repairs.length,receipt.repairs)
    assert.equal(game.data.hash,receipt.hash)
  }
})
