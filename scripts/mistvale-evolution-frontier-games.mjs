// Search and retain both complete reserve plans before any follow-up.
// No knowledge of the previous defeat time enters either controller.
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
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {frontier} from './mistvale-evolution-frontier-policy.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['frontier-policy','bastion-garrison',
    'rendezvous-play','known-forts','rank-cache','duty-hard','lineup-games','adaptive-driver','runtime']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='frontier-games/'+revision
export const previous='4aeb165f171e6fe55e274031997e2f470f1004e92053a55748e8b6d908caa3a7'
export const variants={
  regroup:{from:8,span:5,radius:5,share:1,pace:1,wait:4,scout:false},
  reserve:{from:7,span:5,radius:4,share:.5,pace:1,wait:5,scout:true}
}
export function setup(){
  const prior=load(previous),db=hard()
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const records=db.rows.filter(t=>prior.remaining.includes(t.id)&&t.proof.row.config.victory==='eliminate')
  const targets=records.map(job=>{
    const {seat,config}=job.proof.row
    return {id:job.id,seat,players:config.races.length,fog:config.fog,proof:digest(job.proof),
      hash:job.base.hash,original:outcome(job.base,seat)}
  })
  assert.equal(targets.length,28)
  const plan={revision,previous,source:db.key,targets,variants}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/frontier-games',key)
  return {plan,key,dir,records}
}
export function jobsFor(db){
  return db.records.flatMap(job=>Object.entries(variants).map(([arm,spec])=>{
    const task={id:job.id,arm,spec}
    return {job,task,key:digest([db.key,task]),file:join(db.dir,arm,job.id+'.json.gz')}
  }))
}
export function finish(M,{job,task}){
  const log=[],moves=M.moves
  const data=match(M,job.proof,ctx=>frontier(M,ctx,task.spec,log))
  assert.equal(M.moves,moves)
  check(job,data)
  return {data,log}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const {data,log}=finish(M,t),link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
    return link
  })
}
export function inspect(t){
  const {task,job}=t,{data,log,link}=packed(t.file)
  assert.equal(link,digest([t.key,data,log]))
  const {seat}=job.proof.row,actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(data.events.length,log.length)
  assert.equal(data.events.filter(e=>e.opening).length,+!!data.events.length)
  const start=log[0]?.round??null,stop=start?start+task.spec.span-1:null
  if(start!==null){
    const e=data.events[0]
    assert.deepEqual(job.base.trace[e.offset],[seat,start,e.original])
    assert.ok(log.every(t=>t.round>=start&&t.round<=stop))
  }
  const actions=data.trace.filter(([k,r])=>k===seat&&r>=start&&r<=stop)
  const count=k=>actions.filter(([,,a])=>a.kind===k).length
  return {...task,link,actual,start,stop,log,orders:log.length,recruits:count('recruit'),heroes:count('hireHero'),
    attacks:count('attack'),moves:count('move'),earlyEnds:log.filter(t=>t.stopped).length}
}
export function tally(targets,rows){
  const base=new Map(targets.map(t=>[t.id,t.original]))
  const n=f=>rows.filter(r=>f(r.actual,base.get(r.id),r)).length
  return {n:rows.length,changed:n((a,b)=>a.result.hash!==b.result.hash),
    gained:n((a,b)=>a.rank<b.rank),dropped:n((a,b)=>a.rank>b.rank),
    later:n((a,b)=>a.survived>b.survived),earlier:n((a,b)=>a.survived<b.survived),
    timeout:n(a=>a.result.timeout),earlyEnds:rows.reduce((s,t)=>s+t.earlyEnds,0),
    won:rows.filter(t=>t.actual.result.win).map(t=>t.id)}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4].includes(threads))
  const db=setup(),{dir,plan,key}=db,all=jobsFor(db)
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
    const summary={key,hash:digest(rows),unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      results:Object.fromEntries(Object.keys(variants).map(k=>[k,tally(plan.targets,rows.filter(t=>t.arm===k))]))}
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
