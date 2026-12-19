// Independent second sample. Select from rules only. No game is opened
// except for generating and comparing the initial terrain.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {home,get} from './mistvale-evolution-harbor-eval-maps.mjs'
import {enabled,plan} from './mistvale-evolution-harbor-driver.mjs'

const revision=version([import.meta.url,'mistvale-evolution-harbor-eval-maps.mjs',
  'mistvale-evolution-rank-boards.mjs','mistvale-evolution-harbor-driver.mjs',
  'mistvale-evolution-harbor-front.mjs','mistvale-evolution-outrider-wing.mjs'])
const bank='7547c39ca82db36950702d66514cf581cbec0fe5f10dd84613301eddbb3e2298'
export const dir=join(home,'duel')
export const batches=Array.from({length:26},(_,j)=>14613+j)
export function route(config){
  const {sides,townLimits,victory}=config
  const active=victory==='leaders'&&sides===2&&!townLimits?.actions
  assert.equal(enabled({sides,townLimits,victory}),active)
  assert.equal(enabled(config),active)
  return active
}
export function inspect(group,prior){
  const keys=new Set(prior),seeds=new Set()
  assert.equal(keys.size,prior.length)
  assert.equal(group.length,batches.length*36)
  for(const index of batches){
    const all=group.filter(m=>m.index===index)
    assert.deepEqual(all.map(t=>t.i),Array.from({length:36},(_,j)=>36*index+j))
    const duels=all.filter(m=>route(m.config))
    assert.equal(duels.length,2)
    for(const t of all){
      assert.equal(t.config.sides,t.players)
      assert.deepEqual(t.seats,Array.from({length:t.players},(_,k)=>k))
      assert.ok(!keys.has(t.terrain))
      const {seed}=t.config
      assert.ok(seed>=0x80000000&&seed<0xc0000000&&!seeds.has(seed))
      keys.add(t.terrain)
      seeds.add(seed)
    }
  }
}
function old(){
  const base=get(home,'manifest'),history=get(home,'excluded')
  assert.equal(digest(base),bank)
  assert.equal(digest(history),base.history)
  return history.concat(base.maps.map(t=>t.terrain))
}
export function reserve(verify=false){
  const prior=old(),groups=[],maps=[]
  for(const index of batches){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const b=boards(index)
    groups.push({index,key:b.hash})
    for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(tasks[0])
      assert.equal(row.split,'dev')
      for(const t of tasks)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      maps.push({index,i,players:row.config.sides,seats:tasks.map(t=>t.seat),terrain:row.terrain,config:row.config})
    }
  }
  inspect(maps,prior)
  const manifest={bank,revision,plan,groups,excluded:digest(prior),count:prior.length,maps}
  write(dir,'manifest',manifest,verify)
  return digest(manifest)
}
export function duel(){
  const manifest=get(dir,'manifest'),prior=old()
  assert.deepEqual([manifest.bank,manifest.revision,manifest.plan,manifest.excluded],[bank,revision,plan,digest(prior)])
  inspect(manifest.maps,prior)
  const maps=manifest.maps.filter(m=>route(m.config))
  const tasks=maps.flatMap(({index,i,players,seats})=>seats.map(seat=>({i,index,players,seat})))
  assert.equal(maps.length,52)
  assert.equal(tasks.length,104)
  return {maps,tasks,dir,key:digest(manifest)}
}
if(import.meta.main){
  const key=reserve(process.argv.includes('--verify'))
  const {maps,tasks}=duel()
  console.log(JSON.stringify({key,maps:maps.length,seats:tasks.length}))
}
