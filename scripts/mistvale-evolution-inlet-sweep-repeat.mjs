// Out-of-batch repeat on training-only elimination maps. No parameter fit.
import {isMainThread} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {baseline,sample,mode} from './mistvale-evolution-tideline-base.mjs'
import {comparison} from './mistvale-evolution-tideline-bench.mjs'
import {sweep} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {raid} from './mistvale-evolution-inlet-sweep-raid.mjs'
import {boards} from './mistvale-evolution-inlet-sweep.mjs'

const run=comparison(new URL(import.meta.url),sweep)
export async function panel(){
  const maps=(await sample(139,144)).filter(m=>mode(m)==='eliminate-open')
  assert.equal(maps.length,36)
  assert.equal(maps.flatMap(m=>m.seats).length,108)
  for(let index=139;index<=144;index++)for(const players of [2,3,4])
    assert.equal(maps.filter(m=>m.index===index&&m.players===players).length,2)
  const all=[...maps,...boards()]
  for(const f of [m=>m.i,m=>m.config.seed,m=>m.terrain])assert.equal(new Set(all.map(f)).size,all.length)
  assert.ok(maps.every(m=>m.config.seed>0&&m.config.seed<0x80000000))
  return maps
}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify'),again=process.argv.includes('--rerun')
  const maps=await panel()
  process.env.TIDELINE_THREADS='8'
  const {key:ref}=await baseline(maps,'search',verify,again)
  await run({ref,maps,options:{raid},verify,again,threads:8})
}
