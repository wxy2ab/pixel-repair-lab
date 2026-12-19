// Supplemental terrain-only check. River advanced to stage 38 after the
// panel had been sealed. Never open holdout maps or outcomes of any kind.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

export function overlap(stage=38,verify=false){
  assert.ok(Number.isSafeInteger(stage)&&stage>=38)
  const evo=join(root,'training/mistvale/evolution'),dir=join(evo,'ledger-eval')
  const plan=read(join(dir,'control','plan.json')),control=digest(plan)
  assert.equal(control,'fb99ebefc81c972fa28a67040e3c21b5a2a38fa7824e11b470b2695093f7a325')
  const tiles=new Set(plan.maps.map(m=>m.terrain))
  assert.equal(tiles.size,72)
  const river=read(join(evo,'river','config.json')),groups={}
  for(const split of ['search','arena']){
    const terrain=schedule(river,8192+stage,split).map(({config})=>{
      assert.ok(config.seed>0&&config.seed<0x80000000)
      const g=open(config)
      try{return digest(M.mapOf(g.view()).tiles)}finally{g.dispose()}
    })
    const overlap=terrain.filter(key=>tiles.has(key)).length
    assert.equal(overlap,0)
    groups[split]={n:terrain.length,hash:digest(terrain),overlap}
  }
  const source=version([import.meta.url,'mistvale-v13-auto-search.mjs','mistvale-v138-ffa.mjs'])
  const proof={control,source,river:digest(river),stage,groups}
  write(join(dir,'overlap'),'stage-'+stage,proof,verify)
  return proof
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},stage:{type:'string'}}})
  console.log(JSON.stringify(overlap(Number(values.stage??38),values.verify)))
}
