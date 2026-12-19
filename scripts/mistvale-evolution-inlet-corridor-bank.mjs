// SEARCH only. Set every seat and stratum before inspecting the board.
// No game policy or outcome is used to select either panel.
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

import {root as confirmation} from './mistvale-evolution-inlet-outlook-confirm-bank.mjs'

import {root as parentDir,city} from './mistvale-evolution-inlet-advance-bank.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-bank.mjs'),
  'mistvale-evolution-inlet-outlook-bank.mjs'])
export const root=join(home,'..','inlet-corridor-bank',revision)
const parent='1bb7f6a76a89996c9775e61edbb1d0a48d9ccc3facc01ad5f4624214862f34d9'
const second='6ad1cee69784974635e0474c6d5f7d018011474236849ddff3b65b8386b8b2eb'
function terrain(c){
  const g=open(c)
  try{
    const leaders=g.s.units.filter(t=>t.type==='leader'&&t.hp>0)
    assert.deepEqual(leaders.map(t=>t.side).sort(),c.races.map((_,j)=>j))
    assert.equal(new Set(leaders.map(t=>t.x+'/'+t.y)).size,c.sides)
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
  const next=get(confirmation,'manifest')
  assert.deepEqual([digest(next),get(confirmation,'verified'),next.inputs,next.split,next.batches.map(t=>t[0])],
    [second,{key:second,count:48,seats:96},[...inputs,parent],'search',[12021,12022,12023,12024]])
  validate([...first.maps,...next.maps],'search')
  const old=[...a.maps,...b.maps,...p.maps,...g.maps,...first.maps,...next.maps]
  assert.ok(old.every(m=>m.index<12025))
  return {inputs:[...inputs,parent,second],first:first.maps,next:next.maps,
    seen:new Set([...prior.excluded,...old.map(t=>t.terrain)]),
    seeds:new Set([...prior.seeds,...old.map(t=>t.config.seed)])}
}


export function create(){
  const {inputs,first,next,seen,seeds}=state(),old=get(parentDir,'manifest'),prior=get(parentDir,'verified')
  assert.deepEqual([old.inputs,old.split,prior.key,prior.batches],[[...inputs],'search',digest(old),[12025,12026,12027,12028]])
  for(const m of [...old.duels,...old.groups]){
    seen.add(m.terrain);seeds.add(m.config.seed)
  }
  const targets=[,,[],[],[]],batches=[]
  for(let index=12029;targets.some((ms,n)=>ms.length<(n===2?48:24));index++){
    assert.ok(index<12072&&!existsSync(join(home,'..','routing','search','batch-'+index)))
    const batch=trainingBoards(index,{worker:true})
    batches.push([index,batch.hash])
    for(const t of batch.tasks){
      const n=t.players,maps=targets[n],j=maps.length
      if(t.seat||j>=(n===2?48:24))continue
      const {row}=batch.load(t),seed=row.config.seed
      assert.deepEqual([row.split,Math.floor(t.i/36),row.config.sides],['search',index,n])
      if(seeds.has(seed))continue
      const config=n===2?design(j,seed):{...city(j,row.config).config,mode:j%3===0?'city':'war',victory:'leaders',
        townLimits:{actions:j%4===3?2:1,trade:1,build:1,train:1,craft:1,project:1}}
      if(n===2)for(const p of [first,next,old.duels])assert.deepEqual(config,{...p[j].config,seed})
      const hash=terrain(config)
      if(seen.has(hash))continue
      seen.add(hash);seeds.add(seed)
      maps.push({index,i:t.i,config,players:n,seats:config.races.map((_,k)=>k),terrain:hash})
    }
  }
  const blocks=[]
  for(let j=0;j<6;j++)blocks.push([2,3,4].flatMap(n=>{
    const k=n===2?8:4
    return targets[n].slice(j*k,j*k+k)
  }))
  return {revision,split:'search',inputs:[...inputs,prior.key],batches,blocks}
}
export function check(plan){
  const maps=plan.blocks.flat()
  validate(maps,'search')
  assert.deepEqual([plan.split,plan.revision,plan.blocks.length,maps.length],['search',revision,6,96])
  for(const group of plan.blocks){
    assert.deepEqual([2,3,4].map(n=>group.filter(m=>m.players===n).length),[8,4,4])
    for(const m of group)assert.equal(m.config.victory,'leaders')
  }
  return {key:digest(plan),split:plan.split,maps:maps.length,seats:maps.flatMap(t=>t.seats).length,
    batches:plan.batches.map(t=>t[0])}
}
export function load(){
  const plan=get(root,'manifest'),receipt=check(plan)
  assert.deepEqual(get(root,'verified'),receipt)
  return {key:receipt.key,blocks:plan.blocks}
}
export function reserve(verify=false){
  const plan=create(),receipt=check(plan)
  save(root,'manifest',plan,verify);save(root,'verified',receipt,verify)
  console.log(root,receipt)
}
if(import.meta.main)reserve(process.argv.includes('--verify'))
