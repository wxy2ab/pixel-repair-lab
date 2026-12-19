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

const revision=version([...sources('mistvale-evolution-inlet-outlook-bank.mjs')])
export const root=join(home,'..','inlet-outlook-bank',revision)
export function design(j,seed){
  const block=Math.floor(j/8),k=j%8,r=k<6?k:(block+k)%6
  const a=(block+r)%6,b=(a+1+(k+2*block)%5)%6
  const townLimits=k===7?{actions:2,trade:1,build:1,craft:2}:
    {actions:1,trade:1,build:1,train:1,craft:1,project:1}
  return {seed,sides:2,races:[a,b],race:a,mode:k===6?'city':'war',size:r%2+3,
    victory:'leaders',fog:['off','partial','all'][Math.floor(r/2)],richness:1+(2*r+block)%3,townLimits}
}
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
  const old=[...a.maps,...b.maps,...p.maps,...g.maps]
  return {inputs:[prior.key,a.key,b.key,digest(p),g.key],
    seen:new Set([...prior.excluded,...old.map(t=>t.terrain)]),
    seeds:new Set([...prior.seeds,...old.map(t=>t.config.seed)])}
}
export function queue(){
  const {maps,split,batches,inputs}=get(root,'manifest'),s=state(),key=digest({revision,split,inputs,batches,maps})
  assert.deepEqual([get(root,'verified'),inputs,maps.length,split],[{key,count:48,seats:96},s.inputs,48,'search'])
  validate(maps,'search')
  for(const [j,m] of maps.entries()){
    assert.deepEqual([m.config,m.seats,m.index,m.terrain],
      [design(j,m.config.seed),[0,1],Math.floor(m.i/36),terrain(m.config)])
    assert.ok(!s.seen.has(m.terrain)&&!s.seeds.has(m.config.seed))
  }
  return {maps,key}
}
export function reserve(verify){
  const {inputs,seen,seeds}=state(),batches=[],maps=[]
  for(let index=12017;maps.length<48;index++){
    assert.ok(index<12072&&!existsSync(join(home,'..','routing','search','batch-'+index)))
    const b=trainingBoards(index,{worker:true})
    batches.push([index,b.hash])
    for(const t of b.tasks){
      if(t.seat||t.players!==2||maps.length>=48)continue
      const {row}=b.load(t),seed=row.config.seed
      assert.equal(row.split,'search')
      if(seeds.has(seed))continue
      const config=design(maps.length,seed),hash=terrain(config)
      if(seen.has(hash))continue
      seen.add(hash);seeds.add(seed)
      maps.push({index,i:t.i,config,players:2,seats:[0,1],terrain:hash})
    }
  }
  const plan={revision,split:'search',inputs,batches,maps}
  validate(maps,'search')
  save(root,'manifest',plan,verify)
  save(root,'verified',{key:digest(plan),count:48,seats:96},verify)
  console.log(root,queue().key,batches.map(([n])=>n))
}
if(import.meta.main)reserve(process.argv.includes('--verify'))
