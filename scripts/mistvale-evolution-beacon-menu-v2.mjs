// Blind, fully played early muster arm. No score aggregation in this module.
// The archives for both controls are bound into every candidate game.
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
import {home,protocol,match,replay} from './mistvale-evolution-beacon-orders.mjs'
import {home as baseHome,load,readControl,inspect,indices,control} from './mistvale-evolution-beacon-control.mjs'
import {manifest,design,stored} from './mistvale-evolution-beacon-reference-v2.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {rally} from './mistvale-evolution-compass-muster.mjs'
import {result as musterResult} from './mistvale-evolution-compass-muster-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['beacon-orders','beacon-reference-v2','beacon-control',
  'compass-muster','compass-zones','compass-muster-games','rendezvous-play','rendezvous-sight','march-field',
  'maneuver-stage','maneuver-intent','maneuver-intent-fit','maneuver-policy','contact-field','pressure-hold',
  'adaptive-driver','known-forts','runtime','rank-cache','fork-play','challenger-games','guardrail-games']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-menu-v2/'+revision
export function freeze(verify=false){
  const schedule=read(join(baseHome,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  const fit=frozen(),reference=design(true)
  assert.ok(schedule.maps.every(t=>!fit.plan.terrains.includes(t.terrain)))
  const plan={revision,protocol,manifest,intent:fit.seal.key,reference:reference.key,arms:['muster'],
    primary:'compass-muster.rally versus staged',panels:indices,stream:0,
    controls:['shared','staged'],alternatives:'one full game per seat from the opening, no selection'}
  const key=digest(plan),dir=join(home,'branches',key)
  write(dir,'plan',plan,verify)
  return {dir,key,plan}
}
export function tasksFor(db){
  assert.equal(db.key,digest(db.plan))
  assert.equal(db.plan.revision,revision)
  assert.equal(db.plan.manifest,manifest)
  for(const index of indices)readControl(index)
  const ref=design(true),links=[]
  assert.equal(db.plan.reference,ref.key)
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
  const ledger=read(join(ref.dir,'orders.json'))
  assert.equal(ledger.key,ref.key)
  assert.deepEqual(ledger.audit.map(t=>t.link),links)
  assert.deepEqual(read(join(ref.dir,'seal.json')),{key:ref.key,n:tasks.length,links:digest(links),orders:digest(ledger)})
  return tasks
}
// The staged attack and preparation events before the first substituted
// order must be identical too. A declined intervention must reproduce every
// order, event and result, even for timeout or remnant games.
export function audit(base,data,moves,seat){
  musterResult(base,data,moves,seat)
  if(!moves.length){
    assert.deepEqual(data,base)
    return
  }
  const j=data.events.findIndex(t=>t.stage==='muster')
  assert.deepEqual(base.events.slice(0,j),data.events.slice(0,j))
  const events=data.events.filter(t=>t.stage==='muster')
  const first=events[0]
  assert.deepEqual(base.events[j],{...first,stage:'deploy',action:moves[0].prior})
  for(const [k,e] of events.entries()){
    const {zone,prior,action,gain,side,round,role}=moves[k]
    assert.ok(zone.warning&&Number.isFinite(gain)&&gain>=1.5)
    assert.equal(action.kind,'move')
    assert.ok(prior.x!==action.x||prior.y!==action.y)
    assert.deepEqual([side,round,role],[e.side,e.round,e.role])
    assert.deepEqual(data.trace[e.offset],[seat,round,action])
  }
}
export function validate(t,source){
  const {link,moves,data}=packed(t.file)
  const {proof,env,job}=source
  assert.deepEqual([env.index,job.j,job.task.i,job.task.seat],[t.index,t.j,t.i,t.seat])
  assert.equal(link,digest([t.key,proof,moves,data]))
  const prior=stored(t.ref,source)
  assert.equal(t.prior,prior.link)
  const base=prior.data
  assert.deepEqual(t.staged,prior.result)
  audit(base,data,moves,t.seat)
  const result=inspect(proof,data)
  assert.deepEqual(check({proof,base},data),result)
  return {link,moves,data,result}
}
export function live(M,{proof,env},intent){
  const moves=[]
  const data=match(M,proof,env.weights.policy,ctx=>rally(M,
    {notify:ctx.notify,fallback:control(ctx)},intent,e=>moves.push(e)))
  return {data,moves}
}
function simulate(M,t,ref,intent){
  const source=ref.get(t.ref),{proof}=source
  const {data,moves}=live(M,source,intent)
  const link=digest([t.key,proof,moves,data])
  assert.ok(!existsSync(t.file))
  compress(t.file,{link,moves,data})
  assert.equal(validate(t,source).link,link)
  return link
}
if(workerData===tag){
  const M=runtime(),ref=design(true),intent=frozen().model.x
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,t=>simulate(M,t,ref,intent))
}
export function seal(db,tasks,verify){
  const ref=design(true),links=[]
  assert.deepEqual(tasks.map(t=>t.ref),ref.tasks)
  for(const t of tasks){
    assert.equal(t.key,digest([db.key,t.base,t.prior]))
    assert.equal(t.file,join(db.dir,'games',t.i+'-'+t.seat+'.json.gz'))
  }
  const M=runtime(),undo=installKnownForts(M)
  try{
    const audit=tasks.map(t=>{
      const source=ref.get(t.ref),{data,link}=validate(t,source)
      links.push(link)
      return {i:t.i,seat:t.seat,link,...replay(M,source.proof,data)}
    })
    write(db.dir,'orders',{key:db.key,audit},verify)
  }finally{undo()}
  const receipt={key:db.key,n:tasks.length,links:digest(links)}
  write(db.dir,'seal',receipt,verify)
  return receipt
}
export async function run({verify=false,planOnly=false,threads=4}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=4)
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
