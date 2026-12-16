// New maps. Use the released pilot to reach the test positions, then
// evaluate the previous pilot and the new pilot from the same snapshots.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1310-runtime.mjs'
import {episode,check} from './learn-mistvale-v1310.mjs'
import {groups,grade,round,mean} from './fit-mistvale-v1310.mjs'
import {trainJob,read,save,hash} from './mistvale-v1310-data.mjs'
import {batch,src,sha} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('hold1310/')
export function compare(data){
  const cases=groups(data),ref=g=>g.rows[M.v1310Pick(g.rows,null)],pick=g=>g.rows[M.v1310Pick(g.rows)]
  const old=grade(cases,ref),now=grade(cases,pick)
  const raw=data.flatMap(t=>t.groups)
  const pairs=cases.map((g,i)=>{
    const r=raw[i].rows
    const original=r[M.v1310Pick(g.rows,null)+1]
    const current=r[M.v1310Pick(g.rows)+1]
    const values=current.results.map((o,j)=>round(o.score-original.results[j].score))
    const delta=mean(values,x=>x)
    return {map:g.map,delta,changed:original!==current,
      better:values.filter(x=>x>0).length,worse:values.filter(x=>x<0).length}
  })
  const changed=pairs.filter(t=>t.changed)
  const count=f=>changed.filter(f).length
  return {old,now,changes:changed.length,better:count(t=>t.better>=3),worse:count(t=>t.worse>=3),
    meanDelta:round(mean(pairs,t=>t.delta)),positive:count(t=>t.delta>0),negative:count(t=>t.delta<0)}
}
if(worker||import.meta.main){
  const key='holdout',jobs=Array.from({length:40},(_,i)=>trainJob(0,i))
  const digest=sha([hash('pairs','policy','weights'),src(new URL('learn-mistvale-v1310.mjs',file))].join('/'))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,'hold1310/'+digest,jobs,t=>episode(t,0,M.v1310Weights),process.argv[2])
  if(data){
    assert.equal(data.length,jobs.length)
    console.log(save(key,data,{digest,...check(data,0,M.v1310Weights),...compare(data)}))
  }
}
