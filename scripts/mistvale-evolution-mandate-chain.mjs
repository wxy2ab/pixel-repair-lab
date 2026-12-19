// Reopen both archived purchases on each remaining training task. Keep
// all orders through the changed turn, then plan at first actual contact
// on the new position. Control is the SAME purchase without role planning.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {panel,reviewed} from './mistvale-evolution-supply-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel,revision as simulator} from './mistvale-evolution-joint-games.mjs'
import {entry} from './mistvale-evolution-entry-policy.mjs'
import {reference,worker,check} from './mistvale-evolution-rendezvous-play.mjs'

const url=new URL(import.meta.url)
export const previous='acb971be0325d510bdc5a09fb22a78403401ffb33cf84bf05825c3f520f88f33'
const revision=reference(url.href,['supply-games','joint-fit','joint-brain','entry-policy','entry-archive'])
const tag='mandate-chain/'+revision+'/'
const file=(dir,j)=>join(dir,'games',j+'.json.gz')
export function chained(M,ctx,{point,task},model,brain){
  const {round,ordinal,arm}=task
  const {original,context,picks}=point,choice=picks[arm]
  const plan=entry(M,ctx,model,brain,()=>1)
  let switched=false
  return v=>{
    if(v.round>round){
      assert.ok(switched)
      return plan(v)
    }
    if(v.round<round)return ctx.fallback(v)
    let current=ctx.fallback(v),step=0
    return {next(live=v){
      current??=ctx.fallback(live)
      const a=current.next(live)
      if(step++!==ordinal)return a
      assert.deepEqual(a,original)
      assert.equal(live.gold[0],context.gold)
      assert.ok(!switched)
      switched=true
      current=null
      const action=choice.action
      ctx.notify({opening:true,round,action,stage:'supply-'+choice.mode,original,
        budget:{gold:context.gold,bill:choice.bill,reserve:choice.reserve}})
      return action
    }}
  }
}
if(workerData?.startsWith?.(tag)){
  const {model,seal}=loadModel(),{brain,key}=trained()
  await worker(url,workerData,(M,c,arm)=>{
    assert.deepEqual(arm.models,[seal,key])
    return chained(M,c,arm,model,brain)
  })
}
export function setup(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const db=panel(),models=[loadModel().seal,trained().key]
  const records=[]
  for(const [j,job] of db.records.entries()){
    if(!prior.remaining.includes(job.id))continue
    const {point}=read(join(db.dir,'menus',j+'.json'))
    const {seat}=job.proof.row
    const {offset,round}=point
    const ordinal=job.base.trace.slice(0,offset).filter(([k,r])=>k===seat&&r===round).length
    for(const [arm,choice] of point.picks.entries()){
      const {data,link}=packed(join(db.dir,'games',j+'-'+arm+'.json.gz'))
      assert.equal(link,digest([digest([db.key,j,digest(db.plan.records[j]),point,arm]),data]))
      const control=reviewed(job,point,arm,data)
      assert.ok(!control.win)
      const task={id:job.id,j,arm,seat,ordinal,offset,round,mode:choice.mode,source:link,
        menu:digest(point),proof:digest(job.proof),control}
      records.push({task,point,job,once:data})
    }
  }
  assert.deepEqual([...new Set(records.map(t=>t.task.id))],prior.remaining)
  const plan={revision,previous,simulator,models,source:db.key,tasks:records.map(t=>t.task)}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/mandate-chain',key)
  const jobs=records.map(({job,point,task,once},j)=>({
    record:job,key:digest([key,j,task]),file:file(dir,j),arm:{point,task,models},once,j
  }))
  return {dir,plan,key,jobs}
}
export function validate(task,once,data){
  assert.deepEqual(data.events[0],once.events[0])
  const first=data.events[1]
  if(first){
    assert.ok(first.opening&&first.round>task.round&&first.offset>task.offset)
    assert.deepEqual(data.trace.slice(0,first.offset),once.trace.slice(0,first.offset))
    assert.ok(data.events.slice(1).every(t=>t.round>=first.round&&t.round<first.round+5))
  }else{
    assert.deepEqual(data.trace,once.trace)
    assert.deepEqual(data.result,once.result)
  }
  return first?{round:first.round,offset:first.offset,mode:first.decided.mode,action:first.action}:null
}
export function inspect({file,key,record,arm:{task},once,j}){
  const {data,link}=packed(file)
  assert.equal(link,digest([key,data]))
  const result=check(record,data)
  const first=validate(task,once,data)
  const row={...task,index:j,first,orders:data.events.length,link,result}
  return {row,data}
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=6)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{dir,key,jobs,plan}=db
  const locked=repeat||verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&inspect(t).row.result.win
    }).map(({once,...t})=>t)
    console.log(JSON.stringify({dir,key,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
    const rows=jobs.map(t=>inspect(t).row)
    const wins=rows.filter(t=>t.result.win)
    const summary={key,hash:digest(rows),count:rows.length,acted:rows.filter(t=>t.first).length,
      changed:rows.filter(t=>t.result.hash!==t.control.hash).length,
      wins:wins.map(t=>[t.id,t.arm,t.round,t.first?.round,t.result.rounds,t.result.losses])}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
