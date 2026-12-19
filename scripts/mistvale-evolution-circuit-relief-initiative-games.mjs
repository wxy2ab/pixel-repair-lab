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
import {home,previous,resume,pick,sources} from './mistvale-evolution-circuit-relief-origin.mjs'
import {relief} from './mistvale-evolution-circuit-relief-policy.mjs'
export {previous}
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {setup as reliefSet} from './mistvale-evolution-circuit-relief-games.mjs'
import {initiative} from './mistvale-evolution-circuit-relief-initiative.mjs'
import {chooseOrigin} from './mistvale-evolution-rally-field-origin.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-relief-games','circuit-relief-review','circuit-relief-origin',
  'circuit-relief-initiative','circuit-relief-policy','rally-field-origin','rally-field-policy',
  'contact-field','runtime','known-forts','rank-cache','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-relief-initiative-'+revision

// If the new parent has a superior terminal outcome, preserve its first
// intervention. Then branch at the first large response it still suffers.
export function window(history,floor=1){
  const usable=history.filter(t=>t.round>=floor&&t.complete&&t.chief>0)
  return usable.find(t=>t.dead>=3)??usable.find(t=>t.dead>=2)
}
export function source(t,rows,dir,review){
  const original={...t,opener:null,prefix:window(t.history)}
  assert.ok(original.prefix)
  const options=[original]
  for(const r of rows.filter(a=>a.id===t.id)){
    if(!r.changed||r.rank<0||!r.rank&&r.turns<=0)continue
    const name=r.id+'-'+r.arm,history=read(join(review.dir,name+'.json'))
    assert.equal(digest(history),review.rows.find(h=>h.link===r.link).trace)
    const pivot=window(history,r.start+1)
    if(!pivot)continue
    const game=packed(join(dir,r.arm,t.id+'.json.gz'))
    assert.equal(digest([r.key,game.data,game.log]),r.link)
    assert.equal(game.link,r.link)
    const prefix={round:pivot.round,n:pivot.n,hash:digest(game.data.trace.slice(0,pivot.n))}
    options.push({...t,link:r.link,actual:r.actual,mode:r.arm,opener:{start:r.start,span:r.span,arm:r.arm},
      prefix,history,pivot})
  }
  const chosen=chooseOrigin(options)
  return {...chosen,pivot:chosen.history.find(a=>a.round===chosen.prefix.round)}
}
export function setup({locked=false}={}){
  const before=reliefSet({locked:true})
  const rows=read(join(before.dir,'rows.json')),receipt=read(join(before.dir,'summary.json'))
  assert.equal(digest(rows),receipt.hash)
  assert.equal(receipt.key,before.key)
  const ref={revision:version(['mistvale-evolution-circuit-relief-review.mjs',
    'mistvale-evolution-circuit-relief-games.mjs','mistvale-evolution-circuit-relief-origin.mjs']),
    source:before.key,rows:receipt.hash}
  const dir=join(before.dir,'review',digest(ref)),info=read(join(dir,'summary.json'))
  const reviewed=read(join(dir,'rows.json'))
  assert.equal(digest(reviewed),info.hash)
  assert.equal(digest(ref),info.key)
  const book=sources(load(previous))
  const targets=before.targets.map((t,i)=>{
    const chosen=source(t,rows,before.dir,{dir,rows:reviewed})
    if(chosen.opener)return chosen
    const old=pick(before.jobs[i],book)
    assert.equal(old.link,t.link)
    const {n,round}=chosen.prefix
    return {...chosen,prefix:{n,round,hash:digest(old.data.trace.slice(0,n))}}
  })
  const plan={previous,revision,origin:before.key,review:info.hash,fit:before.plan.fit,
    selection:digest(targets),arms:['initiative']}
  const key=digest(plan),folder=join(home,key)
  write(folder,'plan',plan,locked)
  write(folder,'targets',targets,locked)
  return {dir:folder,key,plan,targets,jobs:before.jobs}
}
export function tasks(db){
  return db.targets.map((t,i)=>{
    const {id,link:parent,opener,controller,prefix}=t,arm='initiative'
    const task={id,arm,parent,opener,controller,prefix,start:prefix.round,span:4}
    return {job:db.jobs[i],task,file:join(db.dir,arm,t.id+'.json.gz'),key:digest([db.key,task])}
  })
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>{
      const first=resume(M,ctx,model,task.controller)
      const prior=task.opener?relief(M,ctx,first,task.opener,[]):first
      return initiative(M,ctx,prior,task,log)
    })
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
  assert.deepEqual(data.events.filter(e=>e.stage.startsWith('initiative-')).map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const orders=log.filter(e=>e.stage==='initiative-order').map(e=>[e.round,e.action.order,e.group.length])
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
