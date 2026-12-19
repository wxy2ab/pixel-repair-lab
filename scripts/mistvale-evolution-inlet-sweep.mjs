import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {comparison,training,blocks} from './mistvale-evolution-tideline-bench.mjs'
import {sweep,options} from './mistvale-evolution-inlet-sweep-policy.mjs'

const run=comparison(new URL(import.meta.url),sweep)
export function boards(){
  const maps=blocks(training,['eliminate-open'],0,2)
  assert.equal(maps.length,18)
  assert.ok(maps.every(m=>m.index>=136&&m.index<=138&&m.config.seed>0&&m.config.seed<0x80000000))
  for(const index of [136,137,138])for(const n of [2,3,4])
    assert.equal(maps.filter(m=>m.index===index&&m.players===n).length,2)
  return maps
}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify'),again=process.argv.includes('--rerun')
  await run({ref:training,maps:boards(),options,threads:3,verify,again})
}
