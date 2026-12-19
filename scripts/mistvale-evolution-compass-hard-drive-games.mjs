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
import {selection,resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {drive} from './mistvale-evolution-compass-hard-drive.mjs'
export const previous='46a904e498113606930ab3f704261ce03cf31c2ee79cfb57691883ab9737a8d1'
const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/compass-hard')
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'compass-hard-drive','compass-hard-games','compass-hard-windows','expedition-end-policy',
  'compass-hard-policy','circuit-wave','circuit-detachment','circuit-pursue','circuit-relief-origin',
  'circuit-relief-policy','circuit-relief-initiative','pressure-hold','contact-field','outrider-wing',
  'rally-field-origin','rally-field-policy','rally-field-shift-policy','rendezvous-sight','march-field',
  'maneuver-policy','maneuver-stage','maneuver-interrupt','maneuver-intent-fit',
  'maneuver-intent','adaptive-driver','rendezvous-play','runtime','known-forts','rank-cache',
  'lineup-games','duty-hard'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='compass-hard-drive-'+revision
export function setup({locked=false}={}){
  const sel=selection({verify:true}),fit=frozen()
  const origin=join(home,'1e07b6067f455276daf204314ecaff125d3968e91fca0c9ee843017911a95ffd')
  const source=read(join(origin,'plan.json'))
  assert.equal(digest(source),'1e07b6067f455276daf204314ecaff125d3968e91fca0c9ee843017911a95ffd')
  const {key:ref,...audit}=read(join(home,'windows','d88c99906d0a78c5a8f53f2eb4b614bb6646fe1c805d326e91885e8da48553ca','selection.json'))
  assert.equal(ref,digest(audit))
  assert.equal(audit.plan.key,digest(source))
  const targets=audit.targets.filter(t=>t.cuts.length&&t.best.close>=3)
    .sort((a,b)=>b.best.value-a.best.value).map(t=>{
      const old=source.targets.find(j=>j.id===t.id)
      assert.equal(old.parent,t.link)
      return {...old,cuts:t.cuts}
    })
  assert.ok(targets.length)
  const jobs=targets.map(t=>sel.jobs.find(j=>j.id===t.id))
  const plan={revision,previous,source:sel.key,selection:ref,fit:fit.seal.key,targets,arms:['rush','cover']}
  const key=digest(plan),dir=join(home,key)
  write(dir,'plan',plan,locked)
  return {key,dir,plan,targets,jobs}
}
export function tasks(db){
  return db.targets.flatMap((t,i)=>db.plan.arms.map((arm,j)=>{
    const {id,parent,controller}=t
    const prefix=t.cuts[0]
    const task={id,arm,parent,controller,prefix,start:prefix.round,span:5,bold:j===0}
    return {job:db.jobs[i],task,file:join(db.dir,arm,t.id+'.json.gz'),key:digest([db.key,task])}
  }))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>drive(M,ctx,resume(M,ctx,model,task.controller),task,log))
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
  assert.deepEqual(data.events.filter(e=>e.stage==='drive').map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const orders={contact:log.filter(e=>e.action.kind==='attack').length,move:log.filter(e=>e.action.kind==='move').length,
    refill:log.filter(e=>e.role==='resupply').length}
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
