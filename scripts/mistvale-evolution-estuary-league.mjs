// Preregistered single-attempt comparison. No result from the development
// panel or from training blocks after 105 participates in arm selection.
import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {series,home} from './mistvale-evolution-estuary-series.mjs'
import {field} from './mistvale-evolution-estuary-force.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {sealed} from './mistvale-evolution-estuary-maps.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {environment} from './mistvale-evolution-jobs.mjs'

export const frozen='2ccec6c7e3bc94485a953bb39a239e3ec556f82560caef5983284dc998c44ce3'
export function deploy(M,ctx,base,record,player){
  let start
  return v=>{
    if(!start){
      const arm=lookup(v.config,player.policy)
      assert.ok(arm==='base'||player.options[arm])
      record({stage:'select',arm})
      start=field(M,ctx,base,record,player.risk,player.options[arm])
    }
    return start(v)
  }
}
const run=series(new URL(import.meta.url),deploy)
export function setup(){
  const dir=join(home,'fit',frozen)
  const plan=get(dir,'plan'),player=get(dir,'model'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),summary.key,digest(player),plan.last,plan.split,plan.engine],
    [frozen,frozen,summary.player,105,'search',environment()])
  const bank=sealed(),old=new Set(plan.maps.map(t=>t[2]))
  const maps=bank.maps.filter(t=>t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  assert.equal(maps.length,288)
  assert.equal(maps.reduce((n,t)=>n+t.players,0),864)
  for(const t of maps){
    assert.ok(!old.has(t.terrain))
    assert.equal(lookup(t.config,player.policy),{all:'flank',partial:'bank',off:'anchor'}[t.config.fog])
  }
  return {maps,model:player,split:'dev',source:{bank:bank.key,frozen,primary:'policyVsBase'},options:{policy:{}}}
}
if(isMainThread&&import.meta.main)
  await run({...setup(),verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
