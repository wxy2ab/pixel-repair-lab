// Lock the interventions and their primary contrasts BEFORE playing.
// All unlimited leaders maps in the 24 development batches, all seats.
import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {join} from 'node:path'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sealed} from './mistvale-evolution-tideline-maps.mjs'
import {home,mode,baseline} from './mistvale-evolution-tideline-base.mjs'
import {comparison} from './mistvale-evolution-tideline-bench.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'

const run=comparison(new URL(import.meta.url),prepare)
export function register(verify=false){
  const {maps:all,key:bank}=sealed()
  const maps=all.filter(m=>mode(m)==='leaders-open')
  assert.deepEqual([maps.length,maps.flatMap(m=>m.seats).length],[144,432])
  const parameters=incumbent(),options={prior:openings.prior,wheel:openings.wheel}
  const plan={bank,maps,options,parameters:digest(parameters),split:'dev',
    revision:version([...sources('mistvale-evolution-tideline-verify.mjs')]),
    primary:'wheelVsPrior',secondary:'wheelVsBase',method:'all 24 blocks, full rotation; draw = non-win; report by players; paired whole-map bootstrap'}
  const id=digest(plan),dir=join(home,'confirmation',id)
  write(dir,'plan',plan,verify)
  return {dir,id,maps,parameters,options}
}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify'),again=process.argv.includes('--rerun')
  const {dir,id,maps,parameters,options}=register(verify||again)
  console.log(JSON.stringify({id}))
  const ref=await baseline(maps,'dev',verify,again)
  const result=await run({ref:ref.key,maps,parameters,options,verify,again})
  for(const t of result.rows)if(t.players===2)assert.deepEqual(t.results.prior,t.results.wheel)
  const summary={id,base:ref.key,compare:result.key,results:result.summary}
  write(dir,'summary',summary,verify||again)
  console.log(JSON.stringify(summary.results.all.pairs.wheelVsPrior))
}
