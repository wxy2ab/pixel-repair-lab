import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {parent,analyze} from './mistvale-evolution-rally-field-origin.mjs'
import {field} from './mistvale-evolution-rally-field-policy.mjs'
export const previous='d3a10513ae047c0aa5ae6d9ab16c5bf71f5344b376ac608e60a732ef6554c1ff'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...['rally-field-origin',
  'rally-field-policy','maneuver-policy','maneuver-stage','maneuver-interrupt','maneuver-intent-fit',
  'maneuver-intent','adaptive-driver','rendezvous-play','runtime','known-forts','rank-cache',
  'lineup-games','duty-hard'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='rally-field-'+revision
export function setup({audit=false,locked=false}={}){
  const state=load(previous),source=hard()
  assert.deepEqual(state.ids,source.rows.map(j=>j.id))
  const jobs=source.rows.filter(j=>state.remaining.includes(j.id)&&j.proof.row.config.victory==='eliminate')
  assert.equal(jobs.length,21)
  const fit=frozen()
  const plan={revision,previous,source:source.key,fit:fit.seal.key,targets:jobs.map(job=>({id:job.id,
    seat:job.proof.row.seat,base:job.base.hash,proof:digest(job.proof)})),arms:['contact','peak']}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/rally-field',key)
  const path=join(dir,'selection.json')
  write(dir,'plan',plan,locked)
  let targets
  if(audit||!existsSync(path)){
    const M=runtime(),undo=installKnownForts(M)
    try{
      targets=jobs.map(job=>analyze(M,job,parent(job,state)))
      write(dir,'selection',{key,hash:digest(targets),targets},locked||existsSync(path))
    }finally{undo()}
  }else{
    const snapshot=read(path)
    targets=snapshot.targets
    assert.equal(snapshot.key,key)
    assert.equal(snapshot.hash,digest(targets))
    assert.deepEqual(targets.map(t=>[t.id,t.proof]),plan.targets.map(t=>[t.id,t.proof]))
  }
  return {key,dir,plan,targets,jobs}
}
export function tasks(db){
  return db.targets.flatMap((t,i)=>db.plan.arms.map((arm,j)=>{
    const prefix=j?t.best:t.initial
    const task={id:t.id,arm,parent:t.link,script:t.script,prefix,start:prefix.round,span:j?6:5,spec:j+1}
    return {job:db.jobs[i],task,file:join(db.dir,arm,t.id+'.json.gz'),key:digest([db.key,task])}
  }))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>field(M,ctx,model,task,log))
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
  assert.deepEqual(data.events.filter(e=>e.stage.startsWith('field-')).map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const orders=log.filter(e=>e.stage==='field-order').map(e=>[e.round,e.action.order,e.group.length])
  return {...task,key,link,actual,counts,orders,changed:actual.result.hash!==origin.actual.result.hash,
    rank:origin.actual.rank-actual.rank,turns:actual.survived-origin.actual.survived}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({threads=2,verify=false,repeat=false,audit=false}={}){
  assert.ok([1,2].includes(threads))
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
