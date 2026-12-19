// Restore all seats' engine and controller state only at turn boundaries.
// Tactical decisions see the same public interface as a fresh full game.
// A success must match an independent no-cache, turn-one execution.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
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
import {setup as origin,tasks as branches} from './mistvale-evolution-compass-hard-drive-games.mjs'
import {drive} from './mistvale-evolution-compass-hard-drive.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {strategy} from './mistvale-evolution-beacon-hard-policy.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
export const previous='20ee2aeb38ded6bfc7f4a419d0dfaca95875a0fb9938778e6a935578f59649f1'
const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/beacon-hard')
export const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'beacon-hard-policy','compass-hard-drive','compass-hard-drive-games','compass-hard-policy',
  'circuit-pursue','circuit-relief-origin','outrider-wing','expedition-end-policy',
  'rally-field-origin','rally-field-policy','rendezvous-sight','march-field','joint-sim',
  'maneuver-policy','maneuver-stage','maneuver-interrupt','maneuver-intent-fit',
  'maneuver-intent','adaptive-driver','rendezvous-play','runtime','known-forts','rank-cache',
  'lineup-games','duty-hard'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-hard-'+revision
export function source(){
  const db=origin({locked:true}),prior=load(previous)
  const t=branches(db).find(t=>t.job.id==='2-26'&&t.task.arm==='rush')
  const {key,job,task,file}=t,{data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  assert.ok(prior.remaining.includes(job.id)&&prior.attempts.some(r=>r.link===link))
  return {job,task,data,link}
}
export function cut(data,seat,round){
  const n=data.trace.findIndex(([s,r])=>s===seat&&r===round)
  assert.ok(n>=0)
  return {round,n,hash:digest(data.trace.slice(0,n))}
}
export function design(name,file,list){
  const src=source(),{job}=src,seat=job.proof.row.seat
  const targets=list.map(({arm,blocks,parent=src.link,trace=src.data})=>{
    assert.ok(blocks.length&&blocks.every((p,i)=>p.span>0&&(!i||p.start>blocks[i-1].start)))
    const start=blocks[0].start,prefix=cut(trace,seat,blocks.at(-1).start)
    return {id:job.id,arm,blocks,start,prefix,parent}
  })
  assert.equal(new Set(targets.map(t=>t.arm)).size,targets.length)
  const plan={previous,name,revision,driver:version([file]),parent:src.link,proof:digest(job.proof),
    fit:frozen().seal.key,targets}
  const key=digest(plan),dir=join(home,key)
  const all=targets.map(task=>({task,job,key:digest([key,task]),file:join(dir,task.arm+'.json.gz')}))
  return {key,dir,plan,all,src}
}
function prefix(M,ctx,model,task){
  return drive(M,ctx,resume(M,ctx,model,task.controller),task,[])
}
const canonical=e=>({offset:e.offset,round:e.round,action:e.action,stage:e.stage})
function native(M,src,model,blocks){
  const log=[]
  const data=match(M,src.job.proof,c=>strategy(M,c,prefix(M,c,model,src.task),blocks,log))
  const {combat,terrain,trace,hash,result}=data
  return {data:{combat,terrain,trace,hash,events:data.events.map(canonical),result},log}
}
export function engine(M,src,model){
  const env=simulator(M,src.job),saved=new Map()
  const {g,seat}=env
  let current,point=env.seek(1)
  const ctx={notify:e=>current.notify(e),get memory(){return current.memory},
    fallback:v=>adaptiveDriver(M,M.v1313Turn,v,{memory:current.memory,weights:src.job.proof.pool.champion},()=>0)}
  const prior=prefix(M,ctx,model,src.task)
  let step=g.s.round
  function play(p,driver){
    return env.cycle(p,(v,c)=>{current=c;return driver(v)})
  }
  function seek(round){
    if(saved.has(round))return saved.get(round)
    while(step<round){
      if(step>=30)saved.set(step,point)
      point=play(point,prior)
      step++
      assert.equal(point.trace.length,cut(src.data,seat,step).n)
    }
    assert.equal(step,round)
    assert.equal(digest(point.trace),cut(src.data,seat,step).hash)
    saved.set(round,point)
    return point
  }
  return {dispose:env.dispose,trial(blocks){
    let p=seek(blocks[0].start)
    env.restore(p)
    const log=[],frames=[]
    const branch=strategy(M,ctx,prior,blocks,log)
    while(g.s.phase==='playing'&&g.side===seat&&g.result().outAt[seat]===null){
      const view=M.v4Visible(env.view())
      const units=view.units.filter(u=>!u.guard&&u.hp>0)
      const army=units.filter(u=>!u.side),foes=units.filter(u=>u.side>0)
      const lord=army.find(t=>t.type==='leader')
      const leaders=foes.filter(t=>t.type==='leader').map(t=>({side:t.side,hp:t.hp,
        gap:army.map(a=>M.distance(t,a)).sort((a,b)=>a-b).slice(0,4),
        guard:foes.filter(a=>t.side===a.side&&M.distance(a,t)<=5&&a!==t).length}))
      frames.push({round:view.round,unit:army.length,enemy:foes.length,
        hp:army.reduce((s,t)=>s+t.hp,0),foeHP:foes.reduce((s,t)=>s+t.hp,0),chief:lord?.hp??0,leaders})
      p=play(p,branch)
    }
    const data=env.finish(p)
    return {data,log,frames}
  }}
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,src=source(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  const env=repeat?null:engine(M,src,model)
  await batch(url,workerData,null,({task,key,file})=>{
    const {data,log,frames}=repeat?native(M,src,model,task.blocks):env.trial(task.blocks)
    const link=digest([key,data,log])
    assert.equal(digest(data.trace.slice(0,task.prefix.n)),task.prefix.hash)
    if(repeat){
      const old=packed(file)
      assert.equal(data.hash,old.data.hash)
      assert.deepEqual(data.result,old.data.result)
      assert.equal(link,old.link)
    }else{
      assert.ok(!existsSync(file))
      compress(file,{data,log,link,frames,measurement:digest(frames)})
    }
    return link
  })
}
export function inspect(t){
  const {task,key,file,job}=t
  const {data,log,link,frames,measurement}=packed(file)
  assert.equal(link,digest([key,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(measurement,digest(frames))
  assert.equal(digest(data.trace.slice(0,task.prefix.n)),task.prefix.hash)
  assert.deepEqual(data.events.filter(t=>t.stage==='beacon').map(({offset,...e})=>e),
    log.map(({round,action,stage})=>({round,action,stage})))
  const seat=job.proof.row.seat,actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const {hp,lordHP,survivors}=data.result
  const other=xs=>xs.reduce((v,t)=>v+t,0)-xs[seat]
  const final={mine:survivors[seat],foes:other(survivors),chief:lordHP[seat],enemy:other(lordHP),
    hp:hp[seat],foeHP:other(hp)}
  const counts=Object.fromEntries([...Map.groupBy(log,e=>e.reason)].map(([k,v])=>[k,v.length]))
  return {...task,key,link,actual,measurement,final,counts}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function experiment(db,{threads=2,verify=false,repeat=false,prove=[]}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,all}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',db.plan,sealed)
  const todo=all.filter(t=>!existsSync(t.file))
  if(sealed)assert.equal(todo.length,0)
  const jobs=list=>list.map(({task,key,file})=>({task,key,file}))
  if(todo.length){
    console.log(JSON.stringify({dir,n:todo.length}))
    await batch(url,tag+'/play',jobs(todo),null,threads)
  }
  const rows=all.map(inspect)
  const targets=all.filter((t,i)=>rows[i].actual.result.win||prove.includes(t.task.arm))
  const pending=targets.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
  if(pending.length){
    assert.ok(!sealed||repeat)
    const links=await batch(url,tag+'/repeat',jobs(pending),null,threads)
    for(const [i,t] of pending.entries())write(dir,proofName(t),{key:t.key,link:links[i]},sealed)
  }
  for(const t of targets)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
  const summary={key,n:rows.length,hash:digest(rows),unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    proofs:targets.map(t=>t.task.arm),wins:rows.filter(r=>r.actual.result.win).map(r=>r.arm),
    surviving:rows.filter(r=>r.actual.out===null).map(r=>r.arm)}
  write(dir,'rows',rows,sealed)
  write(dir,'summary',summary,sealed)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
