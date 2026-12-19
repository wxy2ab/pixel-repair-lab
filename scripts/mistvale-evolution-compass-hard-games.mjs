import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {selection,previous as floor,resume,pick,sources} from './mistvale-evolution-circuit-relief-origin.mjs'
import {compass} from './mistvale-evolution-compass-hard-policy.mjs'
export const previous='46a904e498113606930ab3f704261ce03cf31c2ee79cfb57691883ab9737a8d1'
const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/compass-hard')
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'compass-hard-policy','circuit-wave','circuit-detachment','circuit-pursue','circuit-relief-origin',
  'circuit-relief-policy','circuit-relief-initiative','pressure-hold','contact-field','outrider-wing',
  'rally-field-origin','rally-field-policy','rally-field-shift-policy','rendezvous-sight','march-field',
  'maneuver-policy','maneuver-stage','maneuver-interrupt','maneuver-intent-fit',
  'maneuver-intent','adaptive-driver','rendezvous-play','runtime','known-forts','rank-cache',
  'lineup-games','duty-hard'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='compass-hard-'+revision
export function onset(t,data){
  const initial=t.history.find(t=>t.dead>=3&&t.complete&&t.chief)
  const firstOut=Math.min(100,...data.result.outAt.filter((r,i)=>i!==t.seat&&r!==null))
  const end=t.actual.survived
  const pivot=end>=40?Math.min(firstOut-5,end-17):initial.round-3
  const from=Math.max(2,pivot)
  const row=t.history.find(h=>h.round===from)
  assert.ok(row?.begin>0)
  return {round:from,n:row.n,hash:digest(data.trace.slice(0,row.n))}
}
export function setup({locked=false}={}){
  const sel=selection({verify:true}),old=load(floor),prior=load(previous),fit=frozen()
  const targets=sel.targets.filter(t=>prior.remaining.includes(t.id))
    .sort((a,b)=>b.actual.survived-a.actual.survived)
  const jobs=targets.map(t=>sel.jobs.find(j=>j.id===t.id))
  assert.deepEqual([...targets.map(t=>t.id)].sort(),prior.remaining.toSorted())
  assert.equal(targets.length,14)
  const book=sources(old)
  const roots=targets.map((t,i)=>{
    const src=pick(jobs[i],book)
    assert.equal(src.link,t.link)
    const prefix=onset(t,src.data)
    return {id:t.id,parent:t.link,prefix,controller:t.controller,mode:t.mode,actual:t.actual}
  })
  const plan={revision,previous,source:sel.key,selection:sel.hash,fit:fit.seal.key,
    targets:roots,arms:['lower','upper']}
  const key=digest(plan),dir=join(home,key)
  write(dir,'plan',plan,locked)
  return {key,dir,plan,targets:roots,jobs}
}
export function tasks(db){
  return db.targets.flatMap((t,i)=>db.plan.arms.map((arm,j)=>{
    const {id,parent,controller,prefix}=t
    const task={id,arm,parent,controller,prefix,start:prefix.round,from:prefix.round,
      span:13,size:7,axis:j?-1:1,mode:'gather'}
    return {job:db.jobs[i],task,file:join(db.dir,arm,t.id+'.json.gz'),key:digest([db.key,task])}
  }))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>compass(M,ctx,resume(M,ctx,model,task.controller),task,log))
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
  assert.deepEqual(data.events.filter(e=>e.stage==='compass').map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const orders={contact:log.filter(e=>e.action.kind==='attack').length,move:log.filter(e=>e.action.kind==='move').length,
    seen:log.filter(e=>e.seen).length,formed:log.some(e=>!e.go),released:log.find(e=>e.go)?.round??null}
  return {...task,key,link,actual,counts,orders,changed:actual.result.hash!==origin.actual.result.hash,
    rank:origin.actual.rank-actual.rank,turns:actual.survived-origin.actual.survived}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({threads=3,verify=false,repeat=false,audit=false}={}){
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
  await run({...v,threads:Number(v.threads??3)})
}
