// Offline search. Detect the first real change by replaying the archived
// game with the new public proposal rule. Do not charge another complete
// AI rollout to a branch that makes zero changes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {run as prior} from './mistvale-evolution-frontier-games.mjs'
import {durable as follow} from './mistvale-evolution-frontier-durable.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['frontier-games','frontier-durable','frontier-follow','pressure-hold','rendezvous-play','lineup-games','runtime','known-forts',
    'rank-cache','contact-field'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='frontier-durable/'+revision
export function scan(M,config,seat,base,after){
  const g=open(config),s=g.s,seen=new Set()
  try{
    assert.equal(s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    let current,order,orphan=false
    const start=follow(M,{fallback:()=>({next:()=>order})})
    for(const [offset,[k,r,a]] of base.trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      if(k===seat&&r>after&&!orphan){
        const v=g.view()
        v.config.seed=0
        current??=start(v)
        order=a
        const action=current.next(v)
        if(action!==a)return {offset,round:r,action,original:a}
      }
      g.act(a)
      if(a.kind==='end'||k!==g.side){orphan=false;current=null}
    }
    assert.deepEqual(g.result(),base.result)
    return null
  }finally{g.dispose()}
}
export async function setup(){
  const d=await prior({verify:true})
  const plan={revision,parent:d.parent,arms:['follow']},key=digest(plan)
  const dir=join(root,'training/mistvale/evolution/frontier-durable',key)
  const jobs=d.db.records.map(job=>{
    const base=job.base
    const task={id:job.id,arm:'follow',after:0,original:outcome(base,job.proof.row.seat)}
    return {job,base,task,key:digest([key,task]),file:join(dir,'follow',job.id+'.json.gz')}
  })
  return {plan,key,dir,jobs}
}
export function play(M,t){
  const {job,task,base}=t,{config,seat}=job.proof.row
  const first=scan(M,config,seat,base,task.after)
  if(!first)return {first,log:[],data:null}
  const log=[]
  const data=match(M,job.proof,ctx=>follow(M,ctx,log))
  return {first,data,log}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const {data,log,first}=play(M,t),link=digest([t.key,data,log,first])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{data,log,first,link})}
    return link
  })
}
export function inspect(t){
  const {task,job,base}=t,{data,log,first,link}=packed(t.file)
  assert.equal(link,digest([t.key,data,log,first]))
  assert.equal(!!data,!!first)
  if(!first)return {...task,link,first,log,actual:task.original}
  const {seat}=job.proof.row,actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const events=data.events.filter(e=>e.stage==='durable')
  assert.equal(events.length,log.length)
  assert.ok(events.every(e=>e.round<events[0].round+5&&e.lines.length>0))
  const {offset,round,action,original}=events[0]
  assert.deepEqual({offset,round,action,original},first)
  assert.ok(round>task.after)
  assert.deepEqual(base.trace[offset],[seat,round,original])
  return {...task,link,first,log,actual}
}
export function stats(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,played:n(t=>t.first),changes:rows.reduce((s,t)=>s+t.log.length,0),
    gained:n(t=>t.actual.rank<t.original.rank),dropped:n(t=>t.actual.rank>t.original.rank),
    won:rows.filter(t=>t.actual.result.win).map(t=>t.id),lost:rows.filter(t=>!t.actual.result.win&&t.original.result.win).map(t=>t.id)}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3].includes(threads))
  const db=await setup(),{dir,plan,key,jobs:all}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=all.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      return repeat&&inspect(t).actual.result.win
    })
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=all.map(inspect)
    const summary={key,hash:digest(rows),results:Object.fromEntries(plan.arms.map(k=>[k,stats(rows.filter(t=>t.arm===k))]))}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const parent=digest(summary)
    if(repeat)write(dir,'verified',{parent,wins:rows.filter(t=>t.actual.result.win).map(t=>t.link)},
      existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify(summary))
    return {db,all,rows,parent,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
