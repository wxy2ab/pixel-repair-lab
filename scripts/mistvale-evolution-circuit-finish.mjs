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
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-circuit-data.mjs'
import {setup as initial,tasks as help} from './mistvale-evolution-circuit-relief-games.mjs'
import {setup as later,tasks as attack} from './mistvale-evolution-circuit-relief-initiative-games.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {relief} from './mistvale-evolution-circuit-relief-policy.mjs'
import {initiative} from './mistvale-evolution-circuit-relief-initiative.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'
import {parent} from './mistvale-evolution-rally-field-origin.mjs'

export const previous='3a816c5eb0e41b58c49012ff1612145665b85ca4ad7b73885a606b020317918f'
const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-pursue','circuit-relief-games','circuit-relief-initiative-games',
  'circuit-relief-origin','circuit-relief-policy','circuit-relief-initiative','rally-field-origin',
  'march-field','contact-field','rendezvous-sight','rendezvous-play','runtime','known-forts',
  'rank-cache','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-finish/'+revision
export function setup(){
  const prior=load(previous),fit=frozen(),old=load(load(prior.previous).previous)
  const first=help(initial({locked:true})),second=attack(later({locked:true}))
  const origins=[
    {src:second.find(t=>t.job.id==='5-103'),starts:[38,41,44],kind:'attack'},
    {src:first.find(t=>t.job.id==='7-21'&&t.task.arm==='triage'),starts:[43,46,49],kind:'relief'},
    {src:second.find(t=>t.job.id==='5-115'),starts:[50,53,55],kind:'branch'}
  ]
  const arms=[{spread:false,attack:false,cap:8},{spread:true,attack:false,cap:12},
    {spread:true,attack:true,cap:12}]
  const rows=[]
  for(const {src:{job,file,task,key},kind,starts} of origins){
    const id=job.id,seat=job.proof.row.seat
    assert.ok(prior.remaining.includes(id))
    const actual=kind==='branch'?parent(job,old):packed(file)
    if(kind==='branch')assert.equal(actual.link,task.parent)
    else{
      assert.equal(actual.link,digest([key,actual.data,actual.log]))
      assert.ok(prior.attempts.some(t=>t.id===id&&t.link===actual.link))
    }
    const end=outcome(actual.data,seat)
    assert.ok(end.result.timeout)
    for(const from of starts){
      const n=actual.data.trace.findIndex(([k,r])=>k===seat&&r===from)
      assert.ok(n>0)
      const prefix={n,hash:digest(actual.data.trace.slice(0,n))}
      for(const [j,params] of arms.entries()){
        const arm='r'+from+'-'+j
        rows.push({job,id,arm,spec:{id,kind,task,from,...params,parent:actual.link,original:end,prefix,arm}})
      }
    }
  }
  const plan={previous,revision,fit:fit.seal.key,rows:rows.map(t=>t.spec)}
  const key=digest(plan),dir=join(home,'finish',key)
  const all=rows.map(t=>({...t,key:digest([key,t.spec]),file:join(dir,t.id,t.arm+'.json.gz')}))
  return {plan,all,dir,key}
}
export function driver(M,ctx,model,spec,log){
  const {task,kind}=spec
  let prior=resume(M,ctx,model,task.controller)
  if(kind==='attack'){
    if(task.opener)prior=relief(M,ctx,prior,task.opener,[])
    prior=initiative(M,ctx,prior,task,[])
  }else if(kind==='relief')prior=relief(M,ctx,prior,task,[])
  return pursue(M,ctx,prior,spec,log)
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
  assert.deepEqual(data.events.filter(t=>t.stage==='pursue').map(({offset,...t})=>t),log)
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
