// Isolate counterfactual jobs from the live search. The same program and
// proof always use the same content key, regardless of the scheduling arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {home,simulate,describe} from './mistvale-evolution-relay-games.mjs'

export const dir=join(home,'..','rank')
const tag='rank-paired/'
const path=(where,job)=>join(where,'games',label(job.task),digest(job)+'.json.gz')
function identity(){
  const {source,shared}=core()
  return {shared,key:tag+digest([source,shared,version([import.meta.url,'mistvale-evolution-relay-games.mjs',
    'mistvale-evolution-relay-tactics.mjs','mistvale-evolution-relay-policy.mjs'])])}
}
if(workerData?.startsWith?.(tag)){
  const {shared,key}=identity()
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),key,null,({job,proof})=>{
    assert.equal(job.input,digest(proof))
    assert.equal(job.stream,0)
    const data=simulate(shared,proof,job)
    const file=path(dir,job)
    assert.ok(!existsSync(file))
    const link=digest([job,data])
    compress(file,{link,data})
    return link
  })
}
export function isolated(db,{threads=6,verify=false}={}){
  const {key,shared}=identity()
  assert.deepEqual(shared,db.shared)
  const index=new Map(db.tasks.map((t,i)=>[label(t),i]))
  function proof(j){
    const i=index.get(label(j.task))
    assert.deepEqual(j,db.job(i,j.program))
    return db.proofs[i]
  }
  function load(j){
    const input=proof(j)
    if(!existsSync(path(dir,j)))return db.load(j)
    const {data,link}=packed(path(dir,j))
    if(existsSync(path(home,j)))assert.equal(link,db.load(j).link)
    return describe(j,input,data,link)
  }
  async function run(jobs,locked=false){
    const missing=new Map()
    for(const {job,cost} of jobs){
      const file=path(dir,job)
      if(!existsSync(file)&&!existsSync(path(home,job)))missing.set(file,{job,cost,proof:proof(job)})
    }
    if(missing.size){
      assert.ok(!verify&&!locked,'Missing committed pairing')
      await batch(new URL(import.meta.url),key,[...missing.values()].sort((a,b)=>b.cost-a.cost),null,threads)
    }
    return jobs.map(({job})=>load(job))
  }
  return {...db,load,run,identity:key}
}
