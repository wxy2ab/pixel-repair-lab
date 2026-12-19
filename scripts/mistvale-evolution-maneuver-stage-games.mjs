// A prospective test. Each match starts at round one and sees only its own view.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {previous,home,revision as base} from './mistvale-evolution-maneuver-games.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['maneuver-stage','maneuver-policy','maneuver-intent','maneuver-intent-fit',
  'pressure-hold','march-field','race-view','contact-field','rendezvous-sight'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='maneuver-stage/'+revision
export function setup(){
  const prior=load(previous),source=hard(),fit=frozen()
  const games=source.rows.filter(t=>prior.remaining.includes(t.id)&&t.proof.row.config.victory==='eliminate')
  assert.equal(games.length,27)
  assert.ok(games.every(t=>!fit.plan.terrains.includes(t.base.terrain)))
  const roots=games.map(t=>({id:t.id,base:t.base.hash,proof:digest(t.proof)}))
  const arms=['both','deploy','local']
  const plan={base,revision,previous,roots,model:fit.seal,arms}
  const key=digest(plan),dir=join(home,'maneuver-stage',key)
  const tasks=games.map(job=>({job,items:arms.map(arm=>({arm,key:digest([key,job.id,arm]),
    file:join(dir,arm,job.id+'.json.gz')}))}))
  return {dir,key,tasks,plan}
}
export function inspect(job,t){
  const {link,data,log}=packed(t.file)
  assert.equal(link,digest([t.key,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  const {seat}=job.proof.row
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.deepEqual(log.flatMap(r=>r.commands.map(a=>({...a,round:r.round}))),
    data.events.map(({offset,...e})=>e))
  const n=name=>data.events.filter(e=>e.stage===name).length
  const deploy=n('deploy'),local=n('exchange')+n('finish')
  assert.ok(t.arm!=='local'||deploy===0)
  assert.ok(t.arm!=='deploy'||local===0)
  for(const r of log)for(const a of r.commands)assert.equal(!!r.contact,a.stage!=='deploy')
  return {id:job.id,arm:t.arm,key:t.key,link,actual,changed:data.hash!==job.base.hash,deploy,local,
    first:data.events[0]?.round??null,near:log.find(r=>r.contact)?.round??null}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),model=frozen().model.x
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,items})=>{
    for(const t of items){
      const log=[],data=match(M,job.proof,ctx=>staged(M,ctx,model,t.arm,log))
      const link=digest([t.key,data,log])
      if(repeat)assert.equal(packed(t.file).link,link)
      else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
      inspect(job,t)
    }
    return job.id
  })
}
export async function run({threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4,5].includes(threads))
  const db=setup(),{dir,key,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=tasks.map(t=>({...t,items:t.items.filter(r=>{
      if(sealed)assert.ok(existsSync(r.file))
      return !existsSync(r.file)||repeat&&inspect(t.job,r).actual.result.win
    })})).filter(t=>t.items.length)
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const all=tasks.flatMap(t=>t.items.map(r=>({...r,job:t.job})))
    const rows=all.map(t=>inspect(t.job,t))
    const wins=rows.filter(t=>t.actual.result.win)
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      changed:rows.filter(t=>t.changed).length,wins:wins.map(t=>[t.id,t.arm,t.actual.result.rounds,t.actual.result.losses])}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const parent=digest(summary)
    if(repeat)write(dir,'verified',{parent,wins:wins.map(t=>t.link)},existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify(summary))
    return {db,all,rows,summary,parent}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
