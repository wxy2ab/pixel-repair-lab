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
import {frozen} from './mistvale-evolution-circuit-select.mjs'
import {home,load,readControl,inspect,indices,match,control} from './mistvale-evolution-circuit-control.mjs'
import {manifest,design,stored,evaluate} from './mistvale-evolution-circuit-reference.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {circuit,allows} from './mistvale-evolution-circuit-policy.mjs'
import {proposal,boundary} from './mistvale-evolution-circuit-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-reference','circuit-control','circuit-fit','circuit-policy','circuit-select','circuit-games','circuit-vector','fork-source',
  'campaign-stats','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-arena/'+revision
const folder=join(home,'candidate')
export function freeze(verify=false){
  const {plan:train,key,model}=frozen(),schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  assert.ok(schedule.maps.every(t=>!train.maps.includes(t.terrain)))
  const reference=design(true)
  const plan={revision,manifest,source:key,model:digest(model),reference:reference.key,
    compare:['shared','staged','circuit'],recheck:'any winner change, controls and first of each block/count/choice'}
  const dir=join(folder,digest(plan)),sealed=verify||existsSync(join(dir,'plan.json'))
  write(dir,'model',model,sealed)
  write(dir,'plan',plan,sealed)
  return {dir,key:digest(plan),plan}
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
export function result(t,source,model){
  const {link,decision,data}=packed(t.file)
  assert.equal(link,digest([t.key,source.proof,decision,data]))
  assert.equal(!!data,!!decision?.accepted)
  if(decision)assert.equal(decision.accepted,allows(model.accept,decision.x))
  if(data){
    const base=stored(t.ref,source).data
    boundary(base,data,decision,t.seat)
    assert.deepEqual(check({proof:source.proof,base},data),inspect(source.proof,data))
  }
  return {link,decision,result:data?inspect(source.proof,data):t.staged}
}
function simulate(M,t,ref,model,repeat){
  const source=ref.get(t.ref),{proof,env}=source
  if(t.self){
    const data=match(M,proof,env.weights.policy,control)
    assert.deepEqual(data,load(env,source.job).data)
    return t.base
  }
  const {data:base}=stored(t.ref,source)
  const decision=proposal(M,proof,base,model)
  if(decision)decision.accepted=allows(model.accept,decision.x)
  let data=null
  if(repeat||decision?.accepted){
    const uninstall=installKnownForts(M)
    try{
      const calls=[]
      const live=match(M,proof,env.weights.policy,ctx=>circuit(M,
        {notify:ctx.notify,fallback:control(ctx)},model,o=>calls.push(o)))
      if(decision){
        const {offset,...publicDecision}=decision
        assert.deepEqual(calls,[publicDecision])
      }else assert.equal(calls.length,0)
      if(decision?.accepted)data=live
      else assert.deepEqual(live,base)
      if(repeat&&data&&t.staged.win!==inspect(proof,data).win)
        assert.deepEqual(evaluate(M,source,model.intent).data,base)
    }finally{uninstall()}
  }
  const link=digest([t.key,proof,decision,data])
  if(!repeat){
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,decision})
  }
  assert.equal(result(t,source,model).link,link)
  return link
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),ref=design(true),{model}=frozen()
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    if(!t.self)return simulate(M,t,ref,model,repeat)
    const undo=installKnownForts(M)
    try{return simulate(M,t,ref,model,repeat)}finally{undo()}
  })
}
export function summarize(db,tasks,sealed){
  const ref=design(true),model=frozen().model
  const rows=tasks.map(t=>{
    const {i,index,players,seat,rule,terrain,base,prior,shared,staged}=t
    const r=result(t,ref.get(t.ref),model)
    const arm=!r.decision?'none':r.decision.accepted?'adjust':'keep'
    return {i,index,players,seat,rule,terrain,arm,base,prior,decision:r.decision,
      source:r.link,results:{shared,staged,circuit:r.result}}
  })
  const n=k=>rows.filter(r=>r.arm===k).length
  const stats=rs=>report(rs,db.plan.compare)
  const summary={key:db.key,hash:digest(rows),n:rows.length,
    choices:{none:n('none'),keep:n('keep'),adjust:n('adjust')},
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
    const {arm,results:{shared,staged,circuit}}=rows[j]
    const flip=shared.win!==staged.win||shared.win!==circuit.win
    const key=[t.index,t.players,arm].join('/')
    if(flip||!seen.has(key))needed.push({...t,arm})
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
    const todo=(repeat?repeats(tasks,prior.rows):tasks.filter(t=>!existsSync(t.file)))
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
