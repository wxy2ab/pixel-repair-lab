import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {campaignInput} from './mistvale-evolution-campaign-input.mjs'
import {campaign,matchesPath} from './mistvale-evolution-campaign-policy.mjs'
import {publicVersion} from './mistvale-evolution-reactive-public.mjs'
import {fingerprint} from './mistvale-evolution-reactive-source.mjs'
export const home=join(location,'..','campaign')
const tag='campaign-trials/',file=(key,job)=>join(home,'games',label(job.task),digest([key,job])+'.json.gz')
export function core(){
  const shared=read(join(location,'public','policy.json')),config=read(join(location,'public','config.json'))
  assert.equal(config.source,publicVersion())
  assert.equal(digest(shared),digest(config.policy))
  assert.equal(digest(config),read(join(location,'public','summary.json')).key)
  const source=digest([fingerprint(),config.source,version(['campaign-policy','campaign-trials','campaign-input',
    'reactive-macros','reactive-play'].map(n=>'mistvale-evolution-'+n+'.mjs'))])
  return {shared,source}
}
function study(worker){
  const input=campaignInput({worker}),{source,shared}=core()
  return {input,shared,key:digest([input.hash,source,shared])}
}
export function quality(result,trace,seat){
  const {losses,hp,outAt}=result
  const own=trace.filter(a=>a[0]===seat)
  return {turns:new Set(own.map(a=>a[1])).size,attacks:own.filter(a=>a[2].kind==='attack').length,
    exchanges:losses.reduce((s,n)=>s+n,0)-losses[seat]*losses.length,
    survivors:hp.filter((v,k)=>k!==seat&&v>0).length,
    share:hp[seat]/Math.max(1,hp.reduce((s,v)=>s+v,0)),alive:outAt[seat]==null}
}
function readTrial(key,job,proof){
  const {data,hash}=packed(file(key,job))
  assert.equal(hash,digest([key,job,data]))
  const {row}=proof
  assert.equal(data.terrain,row.terrain)
  assert.equal(data.win,data.result.winner===row.seat)
  assert.equal(data.hash,traceHash(data.trace))
  assert.ok(matchesPath(job.program,data.events))
  assert.ok(data.events.every(e=>e.choice>=0&&Number.isInteger(e.choice)))
  return {events:data.events,program:job.program,hash:data.hash,link:hash,win:data.win,
    timeout:data.result.reason==='timeout',actions:data.trace.length,
    changes:data.events.filter(t=>t.choice).length,...quality(data.result,data.trace,row.seat)}
}
if(workerData?.startsWith?.(tag)){
  const {input,shared,key}=study(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const proof=input.load(job.task),events=[]
    const {result,trace,win,hash,terrain}=playRules(proof,0,campaign(shared,job.program,events))
    const data={result,trace,win,hash,terrain,events}
    const path=file(key,job)
    assert.ok(!existsSync(path))
    compress(path,{data,hash:digest([key,job,data])})
    return hash
  })
}

export function trials({threads=10,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const {input,shared,key}=study(false)
  const tasks=input.tasks,proofs=tasks.map(t=>input.load(t))
  function load(job){
    const i=tasks.findIndex(t=>label(t)===label(job.task))
    assert.deepEqual(job.task,tasks[i])
    return readTrial(key,job,proofs[i])
  }
  async function run(jobs){
    const missing=jobs.filter(job=>!existsSync(file(key,job)))
    if(missing.length){
      assert.ok(!verify)
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    return jobs.map(load)
  }
  return {key,tasks,proofs,shared,load,run}
}
export async function anchors({threads=10,verify=false}={}){
  const study=trials({threads,verify})
  const unlock=verify?()=>{}:lock(home)
  try{
    const jobs=study.tasks.map(task=>({task,program:{base:'shared'}}))
    const records=await study.run(jobs)
    const games=records.map(({events,...r},i)=>({id:label(jobs[i].task),...r}))
    const summary={key:study.key,solved:games.filter(g=>g.win).map(g=>g.id),
      actions:games.reduce((s,g)=>s+g.actions,0),games}
    write(home,'anchors',summary,verify)
    return {actions:summary.actions,solved:summary.solved}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await anchors(v))
}
