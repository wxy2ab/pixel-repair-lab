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
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {home as baseHome,indices,setup,control,inspect,load} from './mistvale-evolution-beacon-control.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {protocol,home,match,replay} from './mistvale-evolution-beacon-orders.mjs'
import {design as previous,stored as archived} from './mistvale-evolution-beacon-reference.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-reference','beacon-orders','beacon-control','rendezvous-play','fork-play','maneuver-policy','maneuver-stage',
  'maneuver-intent','maneuver-intent-fit','contact-field','race-view','march-field','pressure-hold',
  'rendezvous-sight','runtime','rank-cache','known-forts','challenger-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-reference-v2/'+revision
export const manifest='04bd84710674ab0efff80c6a6576b1de0b4493d0690170dfbe7381ff93510c36'
export function design(worker=false){
  const schedule=read(join(baseHome,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  const envs=indices.map(k=>setup(k,worker))
  assert.deepEqual(envs.map(e=>e.key),schedule.keys)
  const prior=previous(true)
  const plan={revision,manifest,model:frozen().seal,mode:'both',protocol,previous:prior.key,
    source:'Revalidate each unchanged game with all-seat order checks. Replay 1527-0 from scratch.'}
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
  return {get,plan,key,dir,tasks,prior}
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
function oldTask(db,t){
  const old=db.prior.tasks.find(p=>p.i===t.i&&p.seat===t.seat)
  assert.ok(old&&old.index===t.index&&old.j===t.j)
  return old
}
function replaceSeat(t){return t.i===1527&&!t.seat}
function origin(db,t,source){
  const old=oldTask(db,t)
  if(replaceSeat(t)){
    assert.ok(!existsSync(old.file))
    return null
  }
  return archived(old,source)
}
if(workerData===tag){
  const M=runtime(),db=design(true),model=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const source=db.get(t),earlier=origin(db,t,source)
    const {data,log}=earlier??evaluate(M,source,model)
    replay(M,source.proof,data)
    const link=digest([t.key,source.proof,data,log])
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,log})
    return stored(t,source).link
  })
}
export async function run({verify=false,threads=4}={}){
  assert.ok([1,2,3,4].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=design(),{key,dir,tasks,plan}=db
  const locked=verify||existsSync(join(dir,'seal.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const pending=tasks.filter(t=>!existsSync(t.file))
    const length=new Map()
    for(const t of pending)if(!length.has(t.i)){
      const {env,job}=db.get(t)
      length.set(t.i,load(env,job).data.trace.length)
    }
    const todo=pending.sort((a,b)=>+replaceSeat(b)-+replaceSeat(a)||length.get(b.i)-length.get(a.i))
    if(locked)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag,todo,null,threads)
    const M=runtime(),undo=installKnownForts(M),shared=[],audit=[],seen=new Set()
    try{
      const links=tasks.map(t=>{
        const source=db.get(t),{env,job,proof}=source
        const {data,link,result,log}=stored(t,source),{data:base,row}=load(env,job)
        assert.deepEqual(check({proof,base},data),result)
        if(!seen.has(t.i)){
          shared.push({i:t.i,link:row.link,...replay(M,proof,base)})
          seen.add(t.i)
        }
        const old=origin(db,t,source)
        if(old){
          assert.equal(old.link,digest([oldTask(db,t).key,proof,data,log]))
          assert.equal(data.replans,undefined)
        }
        const v=replay(M,proof,data)
        if(!old)assert.ok(v.repairs>0)
        audit.push({i:t.i,seat:t.seat,prior:old?.link??null,link,...v})
        return link
      })
      assert.equal(shared.length,72)
      assert.equal(audit.filter(t=>!t.prior).length,1)
      const ledger={key,shared,audit}
      write(dir,'orders',ledger,locked)
      const seal={key,n:tasks.length,links:digest(links),orders:digest(ledger)}
      write(dir,'seal',seal,locked)
      console.log(JSON.stringify(seal))
      return {db,seal}
    }finally{undo()}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
