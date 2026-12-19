// Unconditional reference on the new development maps. Do not open
// scores during fitting. No trained gate or response is used here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {council} from './mistvale-evolution-council-policy.mjs'
import {home,indices,setup,control,match,inspect} from './mistvale-evolution-council-control.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['council-control','council-policy','maneuver-policy','maneuver-stage',
  'maneuver-intent','maneuver-intent-fit','contact-field','race-view','march-field','pressure-hold',
  'rendezvous-sight','runtime','rank-cache','known-forts','challenger-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='council-reference/'+revision
export const manifest='72cc42ff5f81a6d07312f4f57604a970499c866c3dce6121bc54e27c31e5ae1a'
export function design(worker=false){
  const schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  const envs=indices.map(k=>setup(k,worker))
  assert.deepEqual(envs.map(e=>e.key),schedule.keys)
  const plan={revision,manifest,model:frozen().seal,adopt:true,alert:false}
  const key=digest(plan),dir=join(home,'reference',key)
  const tasks=envs.flatMap(e=>e.jobs.map(({j,task})=>({index:e.index,j,...task,key:digest([key,task]),
    file:join(dir,'games',task.i+'-'+task.seat+'.json.gz')})))
  assert.equal(tasks.length,216)
  function get(t){
    const env=envs.find(e=>e.index===t.index),job=env.jobs[t.j]
    const proof=env.input.load(job.task)
    assert.equal(proof.row.seat,t.seat)
    return {proof,env,job}
  }
  return {get,plan,key,dir,tasks}
}
export function evaluate(M,{env,proof},model){
  const decisions=[]
  const data=match(M,proof,env.weights.policy,ctx=>council(M,
    {notify:ctx.notify,fallback:control(ctx)},model,t=>decisions.push(t)))
  inspect(proof,data)
  return {data,decisions}
}
export function stored(t,{proof}){
  const {link,data,decisions}=packed(t.file)
  assert.equal(link,digest([t.key,proof,data,decisions]))
  assert.ok(decisions.length<=2)
  assert.equal(data.events.length>0,decisions.length>0)
  if(decisions.length)assert.ok(decisions[0].kind==='adopt'&&decisions[0].accepted)
  if(decisions.length>1)assert.ok(decisions[1].kind==='alert'&&!decisions[1].accepted)
  return {data,decisions,link,result:inspect(proof,data)}
}
if(workerData===tag){
  const M=runtime(),db=design(true),model={intent:frozen().model.x,adopt:true,alert:false}
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,t=>{
    const source=db.get(t),{data,decisions}=evaluate(M,source,model)
    const link=digest([t.key,source.proof,data,decisions])
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,decisions})
    return stored(t,source).link
  })
}
export async function run({verify=false,threads=3}={}){
  const db=design(),{key,dir,tasks,plan}=db
  assert.ok([1,2,3,4,5].includes(threads))
  const locked=verify||existsSync(join(dir,'seal.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=tasks.filter(t=>!existsSync(t.file)).sort((a,b)=>b.players-a.players)
    if(locked)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag,todo,null,threads)
    const seal={key,n:tasks.length,links:digest(tasks.map(t=>stored(t,db.get(t)).link))}
    write(dir,'seal',seal,locked)
    console.log(JSON.stringify(seal))
    return {db,seal}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
