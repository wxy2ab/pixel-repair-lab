// Third generation workers. Historical batches remain verifiable under
// their original worker and environment fingerprints.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {once} from 'node:events'
import {Worker,workerData,parentPort} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {compress,environment,version,unpack,match} from './mistvale-evolution-jobs.mjs'
import {runtime,validatePlayer,runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {search} from './mistvale-evolution-search.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'

// Historical game modules examine the worker tag as a string on import.
const tag='evolution-training-v3/'
export const simulation=()=>digest([environment(),version([...runtimeFiles,
  'mistvale-evolution-rank-cache.mjs','mistvale-evolution-workers.mjs',
  'mistvale-evolution-search.mjs','mistvale-evolution-budget.mjs'])])
const keyFor=(id,t)=>digest([id,t.type,t.job,t.weights,t.budget])
if(workerData?.startsWith?.(tag)){
  const {pool,source,engine}=JSON.parse(workerData.slice(tag.length))
  assert.equal(engine,simulation(),'Simulation changed on worker start')
  const id=digest({source,pool})
  for(const k of ['champion','previous'])if(pool[k])validatePlayer(pool[k])
  installRankCache(runtime())
  parentPort.on('message',t=>{
    assert.equal(t.key,keyFor(id,t))
    const {type,job,budget,file,key,weights}=t
    assert.ok(type==='search'||type==='play')
    const row=type==='search'?search(job,pool,budget):match(job,pool,validatePlayer(weights))
    compress(file,{key,hash:digest(row),row})
    parentPort.postMessage(key)
  })
}

export async function extendedBatch({tasks,pool,source,threads,paused=()=>false,progress=()=>{},verify=false}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const id=digest({source,pool}),engine=simulation(),queue=[],workers=[],rows=[]
  let next=0,done=0
  for(const [index,t] of tasks.entries()){
    const task={...t,key:keyFor(id,t),index}
    if(verify||existsSync(t.file)){rows[index]=unpack(task);done++}
    else queue.push(task)
  }
  progress(done,tasks.length)
  const run=async()=>{
    const execArgv=process.execArgv.includes('--import')?
      ['--import',new URL('./mistvale-v13-fast.mjs',import.meta.url).href]:[]
    const worker=new Worker(new URL(import.meta.url),{execArgv,workerData:tag+JSON.stringify({engine,source,pool})})
    workers.push(worker)
    let finished=false
    const exit=new Promise((_,reject)=>{
      worker.once('exit',code=>{if(!finished)reject(Error('Worker exited during game: '+code))})
      worker.on('error',reject)
    })
    try{
      while(!paused()&&next<queue.length){
        const task=queue[next++]
        const reply=once(worker,'message')
        worker.postMessage(task)
        const [key]=await Promise.race([reply,exit])
        assert.equal(key,task.key)
        rows[task.index]=unpack(task)
        progress(++done,tasks.length)
      }
    }finally{finished=true}
  }
  try{await Promise.all(Array.from({length:Math.min(threads,queue.length)},run))}
  finally{await Promise.all(workers.map(w=>w.terminate()))}
  return done===tasks.length?rows:null
}
