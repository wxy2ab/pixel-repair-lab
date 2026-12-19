// Diagnostic on the inactive arms only. Keep the same threat threshold,
// the same public forecast and the same five-turn window. Remove just
// the score cutoff and the limit of two proposals at each eligible board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {reference,worker} from './mistvale-evolution-rendezvous-play.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {ranking} from './mistvale-evolution-joint-brain.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {setup,chained,inspect} from './mistvale-evolution-mandate-chain.mjs'

const url=new URL(import.meta.url)
const revision=reference(url.href,['mandate-chain','joint-brain','joint-search','entry-policy','rendezvous-zones'])
const tag='mandate-unpruned/'+revision+'/'
export function reason(ranked,mode,brain){
  const j=ranked.findIndex(t=>t.mode===mode)
  assert.ok(j>=0)
  const cutoff=ranked[j].score<=brain.margin,limit=j>=brain.budget
  assert.ok(cutoff||limit,'Previously available proposal activated unexpectedly')
  return {rank:j+1,score:ranked[j].score,cutoff,limit}
}
if(workerData?.startsWith?.(tag)){
  const {model,seal}=loadModel(),{brain,key}=trained()
  const wide={...brain,margin:-Infinity,budget:Number.MAX_SAFE_INTEGER}
  await worker(url,workerData,(M,c,arm)=>{
    assert.deepEqual(arm.models,[seal,key])
    return chained(M,c,arm,model,wide)
  })
}
export async function run({threads=3,repeat=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=5)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),source=read(join(db.dir,'summary.json')),prior=read(join(db.dir,'rows.json'))
  assert.equal(source.key,db.key)
  assert.equal(source.hash,digest(prior))
  const {brain}=trained()
  const selected=prior.filter(t=>!t.first)
  const plan={revision,source,margin:brain.margin,budget:brain.budget,tasks:selected.map(t=>[t.index,t.link])}
  const key=digest(plan),dir=join(db.dir,'unpruned',key)
  const jobs=selected.map(t=>{
    const old=db.jobs[t.index]
    assert.deepEqual(t,inspect(old).row)
    return {...old,key:digest([key,old.key,t.link]),file:join(dir,'games',t.index+'.json.gz')}
  })
  const locked=repeat||verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&!!inspect(t).row.first
    }).map(({once,...t})=>t)
    console.log(JSON.stringify({dir,key,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
    const rows=jobs.map((job,j)=>{
      const {row,data}=inspect(job)
      const first=data.events[1],control=selected[j]
      let gate=null
      if(first){
        const ranked=ranking(first.x,brain)
        gate=reason(ranked,first.decided.mode,brain)
        assert.deepEqual(ranked[gate.rank-1],first.proposal)
      }else{
        assert.deepEqual(row.result,control.result)
        assert.deepEqual(data,packed(db.jobs[job.j].file).data)
      }
      return {...row,gate,prior:control.link}
    })
    const active=rows.filter(t=>t.gate)
    const summary={key,hash:digest(rows),tried:rows.length,active:active.length,
      cutoff:active.filter(t=>t.gate.cutoff).length,limit:active.filter(t=>t.gate.limit).length,
      tasks:new Set(selected.map(t=>t.id)).size,changed:new Set(active.map(t=>t.id)).size,
      wins:rows.filter(t=>t.result.win).map(t=>t.id)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {key,jobs,dir,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
