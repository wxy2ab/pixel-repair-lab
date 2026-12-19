// A prospective test. Each match starts at round one and sees only its own view.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-circuit-data.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {parent} from './mistvale-evolution-rally-field-origin.mjs'
import {setup as finish} from './mistvale-evolution-circuit-finish.mjs'
import {wave} from './mistvale-evolution-circuit-wave.mjs'

export const previous='bb8588e036e2029d9c8dd9ae5a728b9b9164612cbb5f89403441533094954170'
const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-wave','circuit-detachment','circuit-finish','circuit-relief-origin',
  'circuit-pursue','march-field','contact-field','rendezvous-sight','rendezvous-play','runtime',
  'known-forts','rank-cache','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-flank/'+revision
export function setup(){
  const prior=load(previous),base=finish(),fit=frozen(),rows=[]
  const old=load(load(load(prior.previous).previous).previous)
  const {job,spec}=base.all.find(t=>t.spec.kind==='branch')
  const id=job.id,seat=job.proof.row.seat
  const actual=parent(job,old)
  assert.equal(actual.link,spec.parent)
  assert.ok(prior.remaining.includes(id))
  for(const from of [37,40,42,44,46,47]){
    const n=actual.data.trace.findIndex(([k,r])=>k===seat&&r===from)
    assert.ok(n>0)
    const prefix={n,hash:digest(actual.data.trace.slice(0,n))}
    for(const size of [4,8])for(const side of [-1,1]){
      const arm='r'+from+'-group'+size+'-side'+side
      rows.push({job,id,arm,spec:{id,task:spec.task,from,size,side,parent:actual.link,original:spec.original,prefix,arm}})
    }
  }
  const plan={previous,revision,fit:fit.seal.key,rows:rows.map(t=>t.spec)}
  const key=digest(plan),dir=join(home,'flank',key)
  const all=rows.map(t=>({...t,key:digest([key,t.spec]),file:join(dir,t.id,t.arm+'.json.gz')}))
  return {plan,all,dir,key}
}
export function driver(M,ctx,model,spec,log){
  const prior=resume(M,ctx,model,spec.task.controller)
  return wave(M,ctx,prior,spec,log)
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,file,spec,key})=>{
    const log=[],data=match(M,job.proof,ctx=>driver(M,ctx,model,spec,log))
    const link=digest([key,data,log])
    assert.equal(digest(data.trace.slice(0,spec.prefix.n)),spec.prefix.hash)
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data,log})}
    return link
  })
}
export function inspect({job,id,arm,spec,file,key}){
  const {link,data,log}=packed(file)
  assert.equal(digest([key,data,log]),link)
  assert.equal(digest(data.trace.slice(0,spec.prefix.n)),spec.prefix.hash)
  assert.equal(traceHash(data.trace),data.hash)
  assert.deepEqual(data.events.filter(t=>t.stage==='wave').map(({offset,...t})=>t),log)
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  return {id,arm,key,link,actual,ordered:log.length,changed:actual.result.hash!==spec.original.result.hash}
}
export async function run({threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=5)
  const db=setup(),{dir,key,plan,all}=db
  const sealed=repeat||verify||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=all.filter(t=>!existsSync(t.file))
    if(sealed)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag+'/play',todo,null,threads)
    const rows=all.map(inspect)
    const wins=all.filter((_,i)=>rows[i].actual.result.win)
    const summary={key,n:rows.length,hash:digest(rows),unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      changed:rows.filter(t=>t.changed).length,timeout:rows.filter(t=>t.actual.result.timeout).length,
      wins:rows.filter(t=>t.actual.result.win).map(r=>[r.id,r.arm,r.actual.result.rounds,r.ordered])}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const parent=digest(summary)
    if(repeat){
      const proof=wins.length?await batch(url,tag+'/repeat',wins,null,threads):[]
      write(dir,'verified',{parent,wins:proof},existsSync(join(dir,'verified.json')))
    }
    if(verify||repeat)assert.deepEqual(read(join(dir,'verified.json')),{parent,wins:rows.filter(r=>r.actual.result.win).map(r=>r.link)})
    console.log(JSON.stringify(summary))
    return {db,rows,summary,parent,all}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
