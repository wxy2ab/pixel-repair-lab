// A targeted SEARCH bank, never a generalization or deployment panel.
// Keep all scheduled seats, even if their controller never intervenes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {queue as gap} from './mistvale-evolution-inlet-gap-bank.mjs'
import {queue as replica} from './mistvale-evolution-inlet-prospect-bank.mjs'
import {root as previous} from './mistvale-evolution-inlet-pivot-bank.mjs'
import {root as ground,queue as paired} from './mistvale-evolution-inlet-ground-bank.mjs'

import {design,root as original} from './mistvale-evolution-inlet-outlook-bank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-confirm-bank.mjs')])
export const root=join(home,'..','inlet-outlook-confirm-bank',revision)
const parent='1bb7f6a76a89996c9775e61edbb1d0a48d9ccc3facc01ad5f4624214862f34d9'
function terrain(c){
  const g=open(c)
  try{
    assert.equal(g.s.units.filter(t=>t.type==='leader'&&t.hp>0).length,2)
    return digest(M.mapOf(g.view()).tiles)
  }finally{g.dispose()}
}
function state(){
  const prior=history(),a=gap(),b=replica(),p=get(previous,'manifest'),g=paired()
  const proof=get(ground,'verified')
  assert.deepEqual([g.key,proof.last,digest(p)],[proof.key,12016,get(previous,'verified').key])
  const inputs=[prior.key,a.key,b.key,digest(p),g.key],first=get(original,'manifest')
  assert.deepEqual([digest(first),get(original,'verified'),first.inputs,first.split,first.batches.map(t=>t[0])],
    [parent,{key:parent,count:48,seats:96},inputs,'search',[12017,12018,12019,12020]])
  validate(first.maps,'search')
  const old=[...a.maps,...b.maps,...p.maps,...g.maps,...first.maps]
  return {inputs:[...inputs,parent],first:first.maps,seen:new Set([...prior.excluded,...old.map(t=>t.terrain)]),
    seeds:new Set([...prior.seeds,...old.map(t=>t.config.seed)])}
}
function generate(){
  const {inputs,first,seen,seeds}=state(),batches=[],maps=[]
  for(let index=12021;maps.length<48;index++){
    assert.ok(index<12072&&!existsSync(join(home,'..','routing','search','batch-'+index)))
    const b=trainingBoards(index,{worker:true})
    batches.push([index,b.hash])
    for(const t of b.tasks){
      if(t.seat||t.players!==2||maps.length>=48)continue
      const {row}=b.load(t),seed=row.config.seed
      assert.deepEqual([row.split,Math.floor(t.i/36)],['search',index])
      if(seeds.has(seed))continue
      const config=design(maps.length,seed),hash=terrain(config)
      if(seen.has(hash))continue
      // Only the random seed is allowed to differ from the paired stratum.
      assert.deepEqual(config,{...first[maps.length].config,seed})
      seen.add(hash);seeds.add(seed)
      maps.push({index,i:t.i,config,players:2,seats:[0,1],terrain:hash})
    }
  }
  const plan={revision,split:'search',inputs,batches,maps}
  validate(maps,'search')
  return plan
}
function check(plan){
  const key=digest(plan)
  assert.deepEqual(get(root,'manifest'),plan)
  assert.deepEqual(get(root,'verified'),{key,count:48,seats:96})
  return {maps:plan.maps,key}
}
export function queue(){return check(generate())}
export function reserve(verify=false){
  const plan=generate()
  save(root,'manifest',plan,verify)
  save(root,'verified',{key:digest(plan),count:48,seats:96},verify)
  return check(plan)
}
if(import.meta.main){
  const {maps,key}=reserve(process.argv.includes('--verify'))
  console.log(root,key,maps.length,[...new Set(maps.map(t=>t.index))])
}
