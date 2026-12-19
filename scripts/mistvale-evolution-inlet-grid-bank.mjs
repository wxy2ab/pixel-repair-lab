// The old development sets may already have been inspected. Freeze a new
// allocation before playing any seat. Do not read results to construct it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {home as previous,indices as earlier} from './mistvale-evolution-inlet-ray-bank.mjs'
import {sealed,distribution} from './mistvale-evolution-inlet-maps.mjs'

const parent='1f4469836bbe062853b664412d97337b7d26a2a1bb13c72deed203c968f1ec88'
const range=n=>Array.from({length:n},(_,j)=>j)
export const home=join(previous,'../inlet-grid-bank')
export const indices=Object.freeze(range(24).map(j=>earlier.at(-1)+1+j))
export async function reserve(verify){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const old=get(previous,'manifest'),excluded=get(previous,'excluded'),engine=environment()
  assert.deepEqual([digest(old),old.engine,old.history,old.indices,old.split],
    [parent,engine,digest(excluded),earlier,'dev'])
  excluded.push(...old.maps.map(m=>m.terrain))
  excluded.sort()
  const terrain=new Set(excluded)
  assert.equal(terrain.size,excluded.length)
  const seeds=new Set([...sealed().maps,...old.maps].map(m=>m.config.seed))
  const maps=[],inputs=[]
  for(const index of indices){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const b=boards(index),block=[]
    inputs.push([index,b.hash])
    for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(tasks[0])
      for(const t of tasks)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      const {config,terrain:hash}=row,players=config.sides,seats=tasks.map(t=>t.seat)
      assert.deepEqual([row.split,row.rival,i,players,seats],['dev','v1312',index*36+block.length,block.length%3+2,range(players)])
      assert.ok(Number.isInteger(config.seed)&&config.seed>=0x80000000&&config.seed<0xc0000000&&!seeds.has(config.seed))
      assert.match(hash,/^[a-f0-9]{64}$/)
      assert.ok(!terrain.has(hash))
      seeds.add(config.seed)
      terrain.add(hash)
      block.push({index,i,players,seats,config,terrain:hash})
    }
    assert.equal(block.length,36)
    const groups=Map.groupBy(block,m=>domain(m.config))
    assert.equal(groups.size,12)
    for(const [g,ms] of groups)assert.equal(ms.length,g.includes('/limited/')?4:2)
    for(const n of [2,3,4]){
      const subset=block.filter(m=>m.players===n)
      for(const seat of range(n))assert.deepEqual(subset.map(m=>m.config.races[seat]).sort(),range(6).flatMap(r=>[r,r]))
      for(const k of ['mode','size','victory','fog','richness']){
        const counts=Array.from(Map.groupBy(subset,m=>m.config[k]).values(),xs=>xs.length)
        assert.deepEqual(counts,['mode','size','victory'].includes(k)?[6,6]:[4,4,4])
      }
    }
    maps.push(...block)
  }
  const sampler=version(['mistvale-evolution-inlet-grid-bank.mjs','mistvale-evolution-rank-boards.mjs',
    'mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs','mistvale-v13-auto-search.mjs'])
  const counts=distribution(maps)
  const plan={parent,engine,sampler,indices,inputs,split:'dev',rival:'v1312',history:digest(excluded),
    trainingThrough:old.trainingThrough,riverThrough:old.riverThrough,count:excluded.length,distribution:digest(counts),maps}
  const proof={key:digest(plan),maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0)}
  for(const [name,value] of Object.entries({excluded,distribution:counts,manifest:plan,verified:proof}))
    write(home,name,value,verify)
  return proof
}
if(import.meta.main){
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(await reserve(process.argv[2]==='--verify'))
}
