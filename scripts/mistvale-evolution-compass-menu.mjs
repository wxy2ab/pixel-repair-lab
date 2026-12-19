// Blind collection of both precommitted controllers. Emit no metrics.
// The chooser, training range and primary contrast are set in the plan.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,load,readControl,inspect,indices,match,control} from './mistvale-evolution-compass-control.mjs'
import {manifest,design,stored} from './mistvale-evolution-compass-reference.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {compass} from './mistvale-evolution-compass-policy.mjs'
import {proposal,arms,dependencies,prefix} from './mistvale-evolution-compass-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['compass-reference','compass-control','compass-games','compass-cycle',
  'compass-learn','council-fit','rendezvous-learn','campaign-stats',...dependencies].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='compass-menu/'+revision
export function freeze(verify=false){
  const schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  const fit=frozen(),reference=design(true)
  assert.ok(schedule.maps.every(t=>!fit.plan.terrains.includes(t.terrain)))
  const plan={revision,manifest,intent:fit.seal.key,reference:reference.key,arms,
    primary:'compass-cycle through 11 versus staged',panels:[39,40],stream:0,
    controls:['shared','staged'],alternatives:'march and group at the first public opportunity'}
  const key=digest(plan),dir=join(home,'branches',key)
  write(dir,'plan',plan,verify)
  return {dir,key,plan}
}
export function tasksFor(db){
  for(const index of indices)readControl(index)
  const ref=design(true),links=[]
  const tasks=ref.tasks.map(t=>{
    const source=ref.get(t),r=stored(t,source)
    const {proof,env,job}=source
    const {data:base,row}=load(env,job)
    assert.deepEqual(check({proof,base},r.data),r.result)
    links.push(r.link)
    const key=digest([db.key,row.link,r.link])
    return {...t,key,file:join(db.dir,'games',t.i+'-'+t.seat+'.json.gz'),ref:t,
      base:row.link,prior:r.link,rule:proof.row.config.victory,terrain:r.data.terrain,
      shared:row.shared,staged:r.result}
  })
  assert.deepEqual(read(join(ref.dir,'seal.json')),{key:ref.key,n:tasks.length,links:digest(links)})
  return tasks
}
export function validate(t,source){
  const {link,decision,variants}=packed(t.file)
  const {proof}=source
  assert.equal(link,digest([t.key,proof,decision,variants]))
  assert.deepEqual(Object.keys(variants),decision?arms:[])
  const base=stored(t.ref,source).data
  const results={}
  for(const arm of arms){
    if(!decision){results[arm]=t.staged;continue}
    const data=variants[arm]
    prefix(base,data,t.seat,decision)
    results[arm]=inspect(proof,data)
    assert.deepEqual(check({proof,base},data),results[arm])
  }
  return {link,decision,results}
}
export function live(M,source,model,decision,arm){
  const {proof,env}=source,calls=[]
  const data=match(M,proof,env.weights.policy,ctx=>compass(M,
    {notify:ctx.notify,fallback:control(ctx)},model,o=>calls.push(o)))
  assert.deepEqual(calls,decision?[{...decision.offer,arm}]:[])
  return data
}
function simulate(M,t,ref,intent){
  const source=ref.get(t.ref),{proof}=source,base=stored(t.ref,source).data
  const decision=proposal(M,proof,base),variants={}
  if(decision){
    const undo=installKnownForts(M)
    try{
      for(const arm of arms)variants[arm]=live(M,source,{intent,rule:arm},decision,arm)
    }finally{undo()}
  }
  const link=digest([t.key,proof,decision,variants])
  assert.ok(!existsSync(t.file))
  compress(t.file,{link,decision,variants})
  assert.equal(validate(t,source).link,link)
  return link
}
if(workerData===tag){
  const M=runtime(),ref=design(true),intent=frozen().model.x
  installRankCache(M)
  await batch(url,tag,null,t=>simulate(M,t,ref,intent))
}
export function seal(db,tasks,verify){
  const ref=design(true),links=tasks.map(t=>validate(t,ref.get(t.ref)).link)
  const receipt={key:db.key,n:tasks.length,links:digest(links)}
  write(db.dir,'seal',receipt,verify)
  return receipt
}
export async function run({verify=false,planOnly=false,threads=4}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=6)
  const db=freeze(verify)
  console.log(JSON.stringify({dir:db.dir,key:db.key}))
  if(planOnly)return
  const sealed=verify||existsSync(join(db.dir,'seal.json'))
  const release=sealed?()=>{}:lock(db.dir)
  try{
    const tasks=tasksFor(db)
    const todo=tasks.filter(t=>!existsSync(t.file)).sort((a,b)=>b.staged.actions-a.staged.actions)
    if(sealed)assert.equal(todo.length,0)
    if(todo.length)await batch(url,tag,todo,null,threads)
    console.log(JSON.stringify(seal(db,tasks,sealed)))
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},planOnly:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
