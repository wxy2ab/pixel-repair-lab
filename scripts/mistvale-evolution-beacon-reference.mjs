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
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {home,indices,setup,control,match,inspect,load} from './mistvale-evolution-beacon-control.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-control','rendezvous-play','fork-play','maneuver-policy','maneuver-stage',
  'maneuver-intent','maneuver-intent-fit','contact-field','race-view','march-field','pressure-hold',
  'rendezvous-sight','runtime','rank-cache','known-forts','challenger-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-reference/'+revision
export const manifest='04bd84710674ab0efff80c6a6576b1de0b4493d0690170dfbe7381ff93510c36'
export function design(worker=false){
  const schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  const envs=indices.map(k=>setup(k,worker))
  assert.deepEqual(envs.map(e=>e.key),schedule.keys)
  const plan={revision,manifest,model:frozen().seal,mode:'both'}
  const key=digest(plan),dir=join(home,'reference',key)
  const tasks=envs.flatMap(e=>e.jobs.map(({j,task})=>({index:e.index,j,...task,key:digest([key,task]),
    file:join(dir,'games',task.i+'-'+task.seat+'.json.gz')})))
  assert.equal(tasks.length,216)
  const positions=new Map(tasks.map(t=>[t.index+'/'+t.j,{...t}]))
  assert.equal(positions.size,tasks.length)
  function get(t){
    const fixed=positions.get(t.index+'/'+t.j)
    assert.ok(fixed,'Unknown seat in reference')
    for(const k of Object.keys(fixed))assert.equal(t[k],fixed[k],'Changed reference task '+k)
    const env=envs.find(e=>e.index===t.index),job=env.jobs[t.j]
    const proof=env.input.load(job.task)
    assert.equal(proof.row.seat,t.seat)
    const terrain=schedule.maps.find(m=>m.i===t.i&&m.index===t.index)
    assert.equal(proof.row.terrain,terrain.terrain)
    assert.equal(proof.row.config.seed,terrain.seed)
    return {proof,env,job}
  }
  return {get,plan,key,dir,tasks}
}
export function evaluate(M,{env,proof},model){
  const log=[]
  const data=match(M,proof,env.weights.policy,ctx=>staged(M,
    {notify:ctx.notify,fallback:control(ctx)},model,'both',log))
  inspect(proof,data)
  return {data,log}
}
export function stored(t,{proof}){
  const {link,data,log}=packed(t.file)
  assert.equal(link,digest([t.key,proof,data,log]))
  assert.deepEqual(log.flatMap(f=>f.commands.map(a=>({...a,round:f.round}))),data.events.map(({offset,...e})=>e))
  return {data,log,link,result:inspect(proof,data)}
}
if(workerData===tag){
  const M=runtime(),db=design(true),model=frozen().model.x
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,t=>{
    const source=db.get(t),{data,log}=evaluate(M,source,model)
    const link=digest([t.key,source.proof,data,log])
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,log})
    return stored(t,source).link
  })
}
export async function run({verify=false,threads=3}={}){
  const db=design(),{key,dir,tasks,plan}=db
  assert.ok([1,2,3,4].includes(threads))
  const locked=verify||existsSync(join(dir,'seal.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    // Use the duration of the complete self-play control as scheduling
    // metadata only, never as input to the acting policy.
    const pending=tasks.filter(t=>!existsSync(t.file))
    const length=new Map()
    for(const t of pending)if(!length.has(t.i)){
      const {env,job}=db.get(t)
      length.set(t.i,load(env,job).data.trace.length)
    }
    const todo=pending.sort((a,b)=>length.get(b.i)-length.get(a.i))
    if(locked)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag,todo,null,threads)
    // Cross-check the original opening under the same physical seat and
    // combat stream. When there is no staged order, require the full trace.
    const links=tasks.map(t=>{
      const source=db.get(t),{env,job,proof}=source
      const {data,link,result}=stored(t,source),{data:base}=load(env,job)
      assert.deepEqual(check({proof,base},data),result)
      return link
    })
    const seal={key,n:tasks.length,links:digest(links)}
    write(dir,'seal',seal,locked)
    console.log(JSON.stringify(seal))
    return {db,seal}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
