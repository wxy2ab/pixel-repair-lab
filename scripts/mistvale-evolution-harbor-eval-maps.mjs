// A distinct range below all Truce, Ledger and Toll batches. Reserve
// entire groups now. Only leader maps in block zero run initially.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'

const evo=join(root,'training/mistvale/evolution')
export const home=join(evo,'harbor-eval')
export const get=(d,k)=>read(join(d,k+'.json'))
const parent='39c40a26206e41fbb261e880337e08021dba3a3d11e903cd9ea73d90718bee10'
const revision=version([import.meta.url,'mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs'])
export function indices(block=0){
  assert.ok(Number.isSafeInteger(block)&&block>=0&&block<3)
  return Array.from({length:4},(_,j)=>14601+4*block+j)
}
function excluded(){
  const previous=join(evo,'toll-eval/panel-1')
  const bank=get(previous,'panel'),old=get(previous,'excluded')
  assert.equal(digest(bank),parent)
  assert.equal(digest(old),bank.excluded)
  const keys=[...old,...bank.reserved.map(m=>m.terrain)].sort()
  assert.equal(new Set(keys).size,13980)
  return keys
}
export function validate(maps,old){
  const tiles=new Set(old),seeds=new Set()
  assert.equal(tiles.size,old.length)
  assert.equal(maps.length,432)
  for(const block of [0,1,2])for(const k of indices(block)){
    const group=maps.filter(t=>t.index===k)
    assert.deepEqual(group.map(t=>t.i),Array.from({length:36},(_,j)=>36*k+j))
    for(const p of [2,3,4]){
      const subset=group.filter(t=>t.players===p)
      assert.equal(subset.length,12)
      const selected=subset.filter(t=>t.config.victory==='leaders')
      assert.equal(selected.length,6)
      for(const fog of ['off','partial','all'])assert.equal(selected.filter(m=>m.config.fog===fog).length,2)
      assert.equal(selected.filter(m=>!m.config.townLimits?.actions).length,2)
      for(const m of subset){
        const {config,terrain,seats}=m
        assert.equal(config.sides,p)
        assert.equal(new Set(config.races).size,p)
        assert.deepEqual(seats,Array.from({length:p},(_,j)=>j))
        assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000&&!seeds.has(config.seed))
        assert.ok(!tiles.has(terrain),'Terrain already allocated')
        seeds.add(config.seed)
        tiles.add(terrain)
      }
    }
  }
}
export function reserve({verify=false}={}){
  const old=excluded(),maps=[],batches=[]
  for(const block of [0,1,2])for(const index of indices(block)){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)))
    const b=boards(index)
    batches.push({block,index,key:b.hash})
    for(const [i,slots] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(slots[0])
      assert.equal(row.split,'dev')
      for(const t of slots)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      maps.push({index,i,players:row.config.sides,seats:slots.map(t=>t.seat),terrain:row.terrain,config:row.config})
    }
  }
  validate(maps,old)
  const manifest={revision,engine:fingerprint(),parent,history:digest(old),count:old.length,batches,maps}
  write(home,'excluded',old,verify)
  write(home,'manifest',manifest,verify)
  return {key:digest(manifest),manifest}
}
export function panel(block=0){
  const bank=get(home,'manifest'),old=excluded(),batches=indices(block)
  assert.equal(bank.parent,parent)
  assert.equal(bank.revision,revision)
  assert.equal(bank.engine,fingerprint())
  assert.equal(bank.history,digest(old))
  assert.equal(bank.history,digest(get(home,'excluded')))
  validate(bank.maps,old)
  const maps=bank.maps.filter(t=>batches.includes(t.index)&&t.config.victory==='leaders')
  const tasks=maps.flatMap(({i,index,players,seats})=>seats.map(seat=>({i,index,players,seat})))
  assert.equal(maps.length,72)
  assert.equal(tasks.length,216)
  return {key:digest(bank),maps,tasks,batches,dir:join(home,'panel-'+block)}
}
if(import.meta.main){
  const {key,manifest}=reserve({verify:process.argv.includes('--verify')})
  console.log(JSON.stringify({key,excluded:manifest.count,reserved:manifest.maps.length}))
}
