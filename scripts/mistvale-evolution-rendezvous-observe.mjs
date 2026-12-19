// Seal every observation before extracting any encounter labels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
const revision=version([import.meta.url,...['rendezvous-sight','routing-games','fork-source',
  'known-forts'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const home=join(root,'training/mistvale/evolution/encounters',revision)
export function roster(group){
  const split=group==='train'?'search':'dev'
  assert.ok(group==='train'||/^dev-([1-9][0-9]*)$/.test(group))
  const list=group==='train'?[0,1,2]:[Number(group.slice(4))]
  const keys=[],rows=[]
  for(const index of list){
    const {env,book}=readPanel(split,index)
    keys.push(book.hash)
    for(const t of env.input.tasks){
      const {data:{base},row}=load(env,t),proof=env.input.load(t)
      assert.equal(proof.row.terrain,base.terrain)
      assert.equal(proof.row.split,split)
      assert.equal(proof.row.rival,'v1312')
      assert.equal(row.seat,t.seat)
      rows.push({id:t.i+'/'+t.seat,proof,base})
    }
  }
  assert.equal(new Set(rows.map(t=>t.base.terrain)).size,list.length*36)
  const plan={group,revision,keys,tasks:rows.map(t=>[t.id,t.base.hash,t.base.terrain])}
  return {rows,plan,dir:join(home,group)}
}
if(workerData===revision){
  const M=runtime()
  await batch(new URL(import.meta.url),revision,null,record=>{
    const {seat,i}=record.proof.row,frames=[]
    scan(record,({view,offset,round})=>{
      if(round<=32){
        assert.equal(view.seat,seat)
        const observation=sighting(M,view)
        assert.equal(observation.round,round)
        frames.push({offset,observation})
      }
    },['turn'])
    return {seat,i,id:record.id,terrain:record.base.terrain,hash:record.base.hash,frames}
  })
}
export function frames(group){
  const dir=join(home,group)
  const plan=read(join(dir,'plan.json')),rows=packed(join(dir,'frames.json.gz'))
  assert.equal(plan.revision,revision)
  assert.equal(plan.group,group)
  assert.deepEqual(rows.map(t=>[t.id,t.hash,t.terrain]),plan.tasks)
  const seal={plan:digest(plan),data:digest(rows),frames:rows.reduce((a,t)=>a+t.frames.length,0)}
  assert.deepEqual(read(join(dir,'seal.json')),seal)
  return {dir,plan,seal,rows}
}
if(isMainThread&&import.meta.main){
  const {values:o}=parseArgs({options:{group:{type:'string',default:'train'},threads:{type:'string',default:'4'},verify:{type:'boolean'}}})
  const {group,verify}=o,{dir,rows,plan}=roster(group)
  const release=verify?()=>{}:lock(dir)
  try{
    const file=join(dir,'frames.json.gz'),locked=verify||existsSync(join(dir,'seal.json'))
    write(dir,'plan',plan,locked)
    const data=await batch(new URL(import.meta.url),revision,rows,null,Number(o.threads))
    if(!locked&&!existsSync(file))compress(file,data)
    assert.equal(digest(packed(file)),digest(data))
    write(dir,'seal',{plan:digest(plan),data:digest(data),frames:data.reduce((a,t)=>a+t.frames.length,0)},locked)
    console.log(JSON.stringify({dir,...frames(group).seal}))
  }finally{release()}
}
