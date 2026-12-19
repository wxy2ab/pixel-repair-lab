// Outcome-free allocation. Keep both the 210-batch search schedule and
// prospective River work out of this single-use, frozen development panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {training,home as parent} from './mistvale-evolution-inlet-training.mjs'
import {sealed,distribution,indices as previous} from './mistvale-evolution-inlet-maps.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'

const range=(n,start=0)=>Array.from({length:n},(_,j)=>j+start)
export const home=join(parent,'../inlet-ray-bank')
export const indices=Object.freeze(range(24,previous.at(-1)+1))
export function validate(maps,excluded,seeds){
  const terrain=new Set(excluded),used=new Set(seeds)
  assert.equal(terrain.size,excluded.length)
  assert.equal(maps.length,36*indices.length)
  for(const [j,m] of maps.entries()){
    const {index,i,config:c,players,seats}=m
    assert.deepEqual([index,i,players,c.sides,seats],[indices[Math.floor(j/36)],index*36+j%36,j%3+2,players,range(players)])
    assert.ok(Number.isInteger(c.seed)&&c.seed>=0x80000000&&c.seed<0xc0000000&&!used.has(c.seed),'Reused seed')
    assert.match(m.terrain,/^[a-f0-9]{64}$/)
    assert.ok(!terrain.has(m.terrain),'Reused terrain')
    terrain.add(m.terrain)
    used.add(c.seed)
  }
  for(const index of indices){
    const subset=maps.filter(m=>m.index===index)
    const groups=Map.groupBy(subset,m=>domain(m.config))
    assert.equal(groups.size,12)
    for(const [g,rows] of groups)assert.equal(rows.length,g.includes('/limited/')?4:2)
    for(const n of [2,3,4]){
      const rows=subset.filter(m=>m.players===n)
      for(const seat of range(n))assert.deepEqual(rows.map(m=>m.config.races[seat]).sort(),range(6).flatMap(r=>[r,r]))
      for(const k of ['mode','size','victory','fog','richness']){
        const counts=Array.from(Map.groupBy(rows,m=>m.config[k]).values(),xs=>xs.length)
        assert.deepEqual(counts,['mode','size','victory'].includes(k)?[6,6]:[4,4,4])
      }
    }
  }
}
export async function reserve(verify){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {schedule,M}=await import('./mistvale-v13-auto-search.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const bank=training(),old=get(parent,'manifest'),excluded=get(parent,'excluded'),engine=environment()
  assert.deepEqual([digest(old),digest(excluded),old.trainingThrough,old.riverThrough,old.engine],
    [bank.key,old.history,210,50,engine])
  const config=get(join(parent,'../river'),'config'),river=[]
  assert.equal(digest(config),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  excluded.push(...bank.maps.map(m=>m.terrain))
  for(const stage of range(10,51))for(const split of ['search','arena']){
    const jobs=schedule(config,8192+stage,split)
    assert.equal(jobs.length,split==='search'?128:64)
    const hashes=jobs.map(({config:c})=>{
      assert.ok(c.seed>0&&c.seed<0x80000000)
      const g=open(c)
      try{return digest(M.mapOf(g.view()).tiles)}finally{g.dispose()}
    })
    river.push({stage,split,hashes})
    excluded.push(...hashes)
  }
  excluded.sort()
  assert.equal(excluded.length,33240)
  const maps=[],inputs=[]
  for(const index of indices){
    assert.ok(!existsSync(join(parent,'../routing/dev/batch-'+index)))
    const b=boards(index)
    inputs.push([index,b.hash])
    for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(tasks[0])
      for(const t of tasks)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      const {config,terrain}=row
      assert.deepEqual([row.split,row.rival],['dev','v1312'])
      maps.push({index,i,config,terrain,players:config.sides,seats:tasks.map(t=>t.seat)})
    }
  }
  validate(maps,excluded,sealed().maps.map(m=>m.config.seed))
  const counts=distribution(maps)
  const sampler=version(['mistvale-evolution-inlet-ray-bank.mjs','mistvale-evolution-rank-boards.mjs',
    'mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs','mistvale-v13-auto-search.mjs'])
  const plan={schema:1,parent:bank.key,split:'dev',rival:'v1312',indices,inputs,engine,sampler,
    history:digest(excluded),trainingThrough:210,riverThrough:60,river:digest(river),count:excluded.length,
    distribution:digest(counts),maps}
  const proof={key:digest(plan),maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0)}
  for(const [name,value] of Object.entries({excluded,river,distribution:counts,manifest:plan,verified:proof}))
    write(home,name,value,verify)
  return proof
}
if(import.meta.main){
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(await reserve(process.argv[2]==='--verify'))
}
