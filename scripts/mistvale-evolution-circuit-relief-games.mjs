import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {selection,home,previous,resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {relief} from './mistvale-evolution-circuit-relief-policy.mjs'
export {previous}
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'circuit-relief-origin','circuit-relief-policy','pressure-hold','contact-field',
  'rally-field-origin','rally-field-policy','rally-field-shift-policy',
  'maneuver-policy','maneuver-stage','maneuver-interrupt','maneuver-intent-fit',
  'maneuver-intent','adaptive-driver','rendezvous-play','runtime','known-forts','rank-cache',
  'lineup-games','duty-hard'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-relief-'+revision

export function setup({audit=false,locked=false}={}){
  const sel=selection({verify:locked,audit}),fit=frozen()
  const plan={revision,previous,source:sel.key,selection:sel.hash,fit:fit.seal.key,
    targets:sel.targets.map(t=>({id:t.id,seat:t.seat,parent:t.link})),arms:['triage','screen']}
  const key=digest(plan),dir=join(home,key)
  write(dir,'plan',plan,locked)
  return {key,dir,plan,targets:sel.targets,jobs:sel.jobs}
}
export function tasks(db){
  return db.targets.flatMap((t,i)=>db.plan.arms.map((arm,j)=>{
    const prefix=t.cuts[j]
    const task={id:t.id,arm,parent:t.link,controller:t.controller,prefix,start:prefix.round,span:j?4:3}
    return {job:db.jobs[i],task,file:join(db.dir,arm,t.id+'.json.gz'),key:digest([db.key,task])}
  }))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>relief(M,ctx,resume(M,ctx,model,task.controller),task,log))
    const link=digest([key,data,log])
    if(repeat)assert.equal(link,packed(file).link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data,log})
    }
    return link
  })
}
export function inspect(t,origin){
  const {job,task,key,file}=t,{prefix}=task
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash,'Original control diverged before '+job.id+' '+task.arm)
  assert.equal(data.trace[prefix.n][1],task.start)
  assert.deepEqual(data.events.filter(e=>e.stage.startsWith('relief-')).map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const orders=log.filter(e=>e.stage==='relief-order').map(e=>[e.round,e.action.order,e.group.length])
  return {...task,key,link,actual,counts,orders,changed:actual.result.hash!==origin.actual.result.hash,
    rank:origin.actual.rank-actual.rank,turns:actual.survived-origin.actual.survived}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({threads=2,verify=false,repeat=false,audit=false}={}){
  assert.ok([1,2,3].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup({audit,locked:verify||repeat}),{dir,key}=db,all=tasks(db)
  const sealed=repeat||verify||existsSync(join(dir,'summary.json'))
  const pending=all.filter(t=>!existsSync(t.file))
  if(sealed)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,todo:pending.length}))
    await batch(url,tag+'/play',pending,null,threads)
  }
  const rows=all.map(t=>inspect(t,db.targets.find(z=>z.id===t.job.id)))
  const wins=all.filter((_,i)=>rows[i].actual.result.win)
  const again=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
  if(again.length){
    assert.ok(!sealed||repeat)
    const links=await batch(url,tag+'/repeat',again,null,threads)
    for(const [i,t] of again.entries())write(dir,proofName(t),{key:t.key,link:links[i]},sealed)
  }
  for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
  const summary={key,n:rows.length,hash:digest(rows),selection:digest(db.targets),
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
    arms:db.plan.arms.map(arm=>{
      const a=rows.filter(t=>t.arm===arm)
      return {arm,n:a.length,wins:a.filter(t=>t.actual.result.win).length,
        changed:a.filter(t=>t.changed).length,rankUp:a.filter(t=>t.rank>0).length,
        rankDown:a.filter(t=>t.rank<0).length,longer:a.filter(t=>t.turns>0).length,
        shorter:a.filter(t=>t.turns<0).length}
    })}
  write(dir,'rows',rows,sealed)
  write(dir,'summary',summary,sealed)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},audit:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
