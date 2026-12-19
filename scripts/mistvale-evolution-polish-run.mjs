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
import {polishInput} from './mistvale-evolution-polish-input.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {player,follows,dominates} from './mistvale-evolution-polish-policy.mjs'

export const dir=join(location,'..','polish')
export const fitStreams=[0,1,2,3,4],testStreams=[11,12,13,14]
const tag='polish-run/'
function directory(job){return join(dir,'jobs',label(job.task))}
function jobFile(key,job){return join(directory(job),digest([key,job])+'.json.gz')}
function prepare(worker){
  const {source,shared}=core(),input=polishInput({worker})
  const key=digest([input.hash,source,shared,version(['polish-input','polish-policy','polish-run',
    'reactive-policy','adaptive-recipe'].map(n=>'mistvale-evolution-'+n+'.mjs'))])
  return {shared,input,key}
}
if(workerData?.startsWith?.(tag)){
  const {shared,input,key}=prepare(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const events=[],proof=input.load(job.task)
    const {hash,result,trace,win,terrain,combat}=playRules(proof,job.stream,player(shared,job.policy,events))
    const data={hash,result,trace,win,terrain,combat,events}
    const path=jobFile(key,job)
    assert.ok(!existsSync(path))
    compress(path,{data,link:digest([key,job,data])})
    return hash
  })
}
export function harness({threads=9,verify=false}={}){
  const {input,key}=prepare(false)
  const {tasks}=input,proofs=tasks.map(task=>input.load(task))
  const seeds=proofs.map(p=>({seed:p.program,rules:[]}))
  const job=(i,stream,policy=seeds[i])=>({task:tasks[i],stream,policy})
  function load(j){
    const {data,link}=packed(jobFile(key,j)),{result,trace,events,hash,win,terrain,combat}=data
    const i=tasks.findIndex(t=>label(j.task)===label(t))
    const proof=proofs[i],{seat}=proof.row
    assert.equal(link,digest([key,j,data]))
    assert.equal(traceHash(trace),hash)
    assert.equal(terrain,proof.row.terrain)
    assert.equal(win,result.winner===seat)
    assert.ok(follows(j.policy,events))
    if(j.stream===0&&!j.policy.rules.length){
      assert.ok(win)
      assert.equal(hash,proof.hash,'Seed program no longer reproduces its win')
    }
    return {events,link,hash,win,combat,rounds:result.rounds,losses:result.losses[seat],actions:trace.length,
      ownActions:trace.filter(a=>a[0]===seat).length,timeout:result.reason==='timeout'}
  }
  async function run(jobs){
    const pending=jobs.filter(j=>!existsSync(jobFile(key,j)))
    if(pending.length){
      assert.ok(!verify)
      assert.equal(new Set(pending.map(j=>jobFile(key,j))).size,pending.length)
      await batch(new URL(import.meta.url),tag+key,pending,null,threads)
    }
    return jobs.map(load)
  }
  return {input,key,tasks,proofs,seeds,job,load,run}
}

export async function baseline(study,verify=false){
  const {tasks,job,run,key}=study
  const jobs=tasks.flatMap((t,i)=>fitStreams.map(s=>job(i,s)))
  const results=await run(jobs)
  const pack={key,tasks,fitStreams,testStreams,links:results.map(g=>g.link),
    wins:results.filter(g=>g.win).length,actions:results.reduce((n,g)=>n+g.actions,0)}
  write(dir,'baseline',pack,verify)
  return {key:digest(pack),pack,bank:tasks.map((t,i)=>results.slice(i*fitStreams.length,(i+1)*fitStreams.length))}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  const unlock=v.verify?()=>{}:lock(dir)
  try{
    const {pack,key}=await baseline(harness(v),v.verify)
    console.log({key,wins:pack.wins,actions:pack.actions})
  }finally{unlock()}
}
