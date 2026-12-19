// Candidate-only replay plus two independently played references. The
// sealed, deterministic rules let us reuse an arm when every decision
// agrees. Native checks replay each changed winner and sampled agreements.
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
import {frozen,select} from './mistvale-evolution-council-fit.mjs'
import {home,load,readControl,inspect,indices,match,control} from './mistvale-evolution-council-control.mjs'
import {manifest,design,stored,evaluate} from './mistvale-evolution-council-reference.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['council-reference','council-control','council-fit','council-policy',
  'campaign-stats','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='council-arena/'+revision
const folder=join(home,'candidate')
export function freeze(verify=false){
  const {plan:train,key,model}=frozen(),schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  assert.ok(schedule.maps.every(t=>!train.maps.includes(t.terrain)))
  const reference=design(true)
  const plan={revision,manifest,source:key,model:digest(model),reference:reference.key,
    compare:['shared','staged','council'],recheck:'any winner change plus first of each block/count/choice'}
  const dir=join(folder,digest(plan)),sealed=verify||existsSync(join(dir,'plan.json'))
  write(dir,'model',model,sealed)
  write(dir,'plan',plan,sealed)
  return {dir,key:digest(plan),plan}
}
export function tasksFor(db){
  for(const index of indices)readControl(index)
  const ref=design(true),{model}=frozen(),links=[]
  const tasks=ref.tasks.map(t=>{
    const source=ref.get(t),r=stored(t,source)
    const {proof,env,job}=source
    const {data:base,row}=load(env,job)
    assert.deepEqual(check({proof,base},r.data),r.result)
    const arm=select(model,r.decisions)
    links.push(r.link)
    const key=digest([db.key,row.link,r.link,arm])
    return {...t,arm,key,file:join(db.dir,'games',t.i+'-'+t.seat+'.json.gz'),ref:t,
      base:row.link,prior:r.link,rule:proof.row.config.victory,terrain:r.data.terrain,
      decisions:r.decisions,shared:row.shared,staged:r.result}
  })
  assert.deepEqual(read(join(ref.dir,'seal.json')),{key:ref.key,n:tasks.length,links:digest(links)})
  return tasks
}
function decisionCheck(t,decisions){
  const expected=t.decisions.map(e=>({...e,accepted:e.kind==='adopt'?t.arm!=='shared':t.arm==='response'}))
  if(t.arm==='shared')expected.splice(1)
  assert.deepEqual(decisions,expected)
}
function result(t,source){
  const {data,decisions,link}=packed(t.file)
  assert.equal(link,digest([t.key,source.proof,data,decisions]))
  decisionCheck(t,decisions)
  return {link,result:inspect(source.proof,data),guards:data.events.filter(e=>e.stage==='guard').length}
}
function play(M,t,ref,model,repeat){
  const source=ref.get(t.ref)
  const {proof,env}=source
  if(t.self){
    const data=match(M,proof,env.weights.policy,control)
    assert.deepEqual(data,load(env,source.job).data)
    return t.base
  }
  const {data,decisions}=evaluate(M,source,model)
  const link=digest([t.key,proof,data,decisions])
  decisionCheck(t,decisions)
  if(!repeat){
    assert.equal(t.arm,'response')
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,decisions})
  }
  if(t.arm==='response'){
    assert.equal(result(t,source).link,link)
    const {data:base}=stored(t.ref,source)
    const alert=decisions[1].proposal
    const i=data.trace.findIndex((a,i)=>JSON.stringify(a)!==JSON.stringify(base.trace[i]))
    if(i>=0){
      assert.ok(data.events.some(e=>e.stage==='exchange'&&e.round===decisions[1].round&&
        e.offset<=i&&digest(e.action)===digest(alert.action)))
    }
  }else{
    const cached=t.arm==='shared'?load(env,source.job).data:stored(t.ref,source).data
    assert.deepEqual(data,cached)
  }
  if(repeat&&t.shared.win!==t.staged.win){
    const bare=match(M,proof,env.weights.policy,ctx=>staged(M,{notify:ctx.notify,fallback:control(ctx)},model.intent,'both'))
    assert.deepEqual(bare,stored(t.ref,source).data)
  }
  return link
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),ref=design(true),{model}=frozen()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>play(M,t,ref,model,repeat))
}
export function summarize(db,tasks,sealed){
  const ref=design(true)
  const rows=tasks.map(t=>{
    const {i,index,players,seat,rule,terrain,arm,base,prior,shared,staged}=t
    const r=arm==='response'?result(t,ref.get(t.ref)):null
    const council=r?.result??t[arm]
    return {i,index,players,seat,rule,terrain,arm,base,prior,offered:t.decisions.length,guards:r?.guards??0,
      source:r?.link??(arm==='shared'?base:prior),results:{shared,staged,council}}
  })
  const n=k=>rows.filter(r=>r.arm===k).length
  const stats=rs=>report(rs,db.plan.compare)
  const summary={key:db.key,hash:digest(rows),n:rows.length,
    choices:{shared:n('shared'),staged:n('staged'),response:n('response')},
    alert:rows.filter(t=>t.offered>1).length,guards:rows.reduce((s,r)=>s+r.guards,0),
    full:stats(rows),leaders:stats(rows.filter(t=>t.rule==='leaders')),
    eliminate:stats(rows.filter(t=>t.rule==='eliminate'))}
  assert.equal(summary.n,216)
  write(db.dir,'rows',rows,sealed)
  write(db.dir,'summary',summary,sealed)
  return {rows,summary}
}
export function repeats(tasks,rows){
  assert.equal(tasks.length,rows.length)
  const maps=new Set(),seen=new Set(),needed=[]
  for(const [j,t] of tasks.entries()){
    const {shared,staged,council}=rows[j].results
    const flip=shared.win!==staged.win||shared.win!==council.win
    const key=[t.index,t.players,t.arm].join('/')
    if(flip||!seen.has(key)||t.arm==='response')needed.push(t)
    if(flip)maps.add(t.i)
    seen.add(key)
  }
  const controls=tasks.filter(t=>!t.seat&&maps.has(t.i)).map(t=>({...t,self:true}))
  assert.equal(controls.length,maps.size)
  return [...needed,...controls]
}
export async function run({verify=false,repeat=false,seal=false,threads=4}={}){
  assert.ok([1,2,3,4,5].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=freeze(verify||repeat)
  console.log(JSON.stringify({key:db.key,dir:db.dir,model:db.plan.source}))
  if(seal)return db
  const sealed=verify||repeat||existsSync(join(db.dir,'summary.json'))
  const release=sealed?()=>{}:lock(db.dir)
  try{
    const tasks=tasksFor(db)
    const prior=repeat?summarize(db,tasks,true):null
    const todo=(repeat?repeats(tasks,prior.rows):tasks.filter(t=>t.arm==='response'&&!existsSync(t.file)))
      .sort((a,b)=>b.players-a.players)
    if(sealed&&!repeat)assert.equal(todo.length,0)
    console.log(JSON.stringify({todo:todo.length,repeat}))
    const proofs=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
    const {rows,summary}=summarize(db,tasks,sealed)
    if(repeat){
      const receipt={key:db.key,hash:digest(summary),controls:todo.filter(t=>t.self).length,
        verified:todo.map((t,j)=>({i:t.i,seat:t.seat,arm:t.self?'control':t.arm,link:proofs[j]}))}
      write(db.dir,'verified',receipt,existsSync(join(db.dir,'verified.json')))
    }
    console.log(JSON.stringify({choices:summary.choices,all:summary.full.all}))
    return {db,summary,rows}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},seal:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
