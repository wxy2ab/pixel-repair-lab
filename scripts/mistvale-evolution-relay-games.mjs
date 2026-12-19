import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {core,quality} from './mistvale-evolution-campaign-trials.mjs'
import {controls} from './mistvale-evolution-campaign-control.mjs'
import {player,elect} from './mistvale-evolution-relay-policy.mjs'

export const home=join(location,'..','relay')
const tag='relay-games/'
function engine(){
  const {shared,source}=core()
  const key=digest([source,shared,version([import.meta.url,'mistvale-evolution-relay-policy.mjs',
    'mistvale-evolution-relay-tactics.mjs','mistvale-evolution-rank-cache.mjs'])])
  return {key,shared}
}
const file=j=>join(home,'games',label(j.task),digest(j)+'.json.gz')
export function simulate(shared,proof,job){
  const events=[]
  const {result,win,terrain,trace,hash,combat}=playRules(proof,job.stream,player(shared,job.program,events))
  return {result,win,terrain,trace,hash,combat,events}
}
if(workerData?.startsWith?.(tag)){
  const {key,shared}=engine()
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),tag+key,null,({job,proof})=>{
    assert.equal(job.engine,key)
    assert.equal(digest(proof),job.input)
    const data=simulate(shared,proof,job)
    const path=file(job)
    assert.ok(!existsSync(path))
    compress(path,{link:digest([job,data]),data})
    return data.hash
  })
}

function development(){
  // Exactly one fixed seat on every development map, regardless of results.
  const old=controls()
  const tasks=old.tasks.filter(t=>t.seat===Math.floor(t.i/3)%t.players).map(t=>({...t,stage:0}))
  assert.equal(tasks.length,24)
  function load({stage,...task}){
    assert.equal(stage,0)
    const {proof,base}=old.load(task)
    return {...proof,hash:base.hash,length:base.trace.length}
  }
  return {tasks,hash:digest([old.key,tasks]),load}
}
export function describe(job,proof,data,link){
  const {result,win,hash,trace,terrain,events,combat}=data
  const {row}=proof,{stage,i}=job.task
  assert.equal(link,digest([job,data]))
  assert.equal(hash,traceHash(trace))
  assert.equal(win,result.winner===row.seat)
  assert.equal(terrain,row.terrain)
  assert.ok(events.every(e=>elect(job.program,e)===e.choice))
  if(!job.stream&&events.every(e=>e.choice===0))assert.equal(hash,proof.hash,'Changed base commands')
  return {stage,i,seat:row.seat,players:row.config.sides,stream:job.stream,program:job.program,
    hash,link,win,combat,timeout:result.reason==='timeout',rounds:result.rounds,losses:result.losses[row.seat],
    actions:trace.length,edits:events.filter(e=>e.choice!==0).length,...quality(result,trace,row.seat),events}
}
export async function study(group,{threads=9,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const source=group==='dev'?development():(await import('./mistvale-evolution-relay-input.mjs')).relayInput(group)
  const {tasks}=source,{key,shared}=engine()
  const index=new Map(tasks.map((t,i)=>[label(t),i]))
  assert.equal(index.size,tasks.length)
  const proofs=[],weights=[]
  for(const t of tasks){
    const {row,pool,hash,length}=source.load(t)
    const {i,config,seat,rival,terrain}=row
    assert.equal(i,t.i)
    proofs.push({row:{i,config,seat,rival,terrain},pool,hash})
    weights.push(length??row.trace?.length??0)
  }
  const inputs=proofs.map(t=>digest(t))
  function job(i,program,stream=0){
    return {engine:key,input:inputs[i],task:tasks[i],program,stream}
  }
  function load(j){
    const i=index.get(label(j.task))
    assert.deepEqual(j,job(i,j.program,j.stream))
    const {data,link}=packed(file(j))
    return describe(j,proofs[i],data,link)
  }
  async function run(jobs,locked=false){
    const todo=new Map()
    for(const j of jobs)if(!existsSync(file(j))){
      const i=index.get(label(j.task))
      assert.deepEqual(j,job(i,j.program,j.stream))
      todo.set(file(j),{job:j,proof:proofs[i],weight:weights[i]})
    }
    if(todo.size){
      assert.ok(!verify&&!locked,'Incomplete archived trial')
      const work=[...todo.values()].sort((a,b)=>b.weight-a.weight)
      await batch(new URL(import.meta.url),tag+key,work,null,threads)
    }
    return jobs.map(load)
  }
  return {key:digest([key,source.hash,inputs]),shared,proofs,tasks,job,load,run}
}
