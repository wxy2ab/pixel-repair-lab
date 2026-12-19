// Local sensitivity around an independently replayed victory. One setting
// varies per arm. A change of share still respects leader / healer exceptions.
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
import {setup as cohort,variants as original,inspect,jobsFor,finish,tally} from './mistvale-evolution-frontier-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-frontier-games.mjs'])
const tag='frontier-sensitivity/'+revision
const changes={one:{span:1},three:{span:3},four:{span:4},six:{span:6},late:{from:9},
  narrow:{radius:3},wide:{radius:5},all:{share:1},few:{share:.25},static:{scout:false}}
export const variants=Object.fromEntries(Object.entries(changes).map(([arm,change])=>[arm,{...original.reserve,...change}]))
export function setup(){
  const d=cohort(),targets=d.plan.targets.filter(t=>t.id==='2-68')
  assert.equal(targets.length,1)
  const records=d.records.filter(t=>t.id===targets[0].id)
  const control=inspect(jobsFor(d).find(t=>t.task.id===targets[0].id&&t.task.arm==='reserve'))
  assert.ok(control.actual.result.win)
  const plan={revision,parent:d.key,control:control.link,targets,variants}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/frontier-sensitivity',key)
  const all=Object.entries(variants).map(([arm,spec])=>{
    const job=records[0],task={id:job.id,arm,spec}
    return {job,task,key:digest([key,task]),file:join(dir,arm,job.id+'.json.gz')}
  })
  return {plan,records,key,dir,all}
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
export async function run({threads=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4].includes(threads))
  const db=setup(),{dir,plan,key}=db,all=db.all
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
      results:tally(plan.targets,rows)}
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
