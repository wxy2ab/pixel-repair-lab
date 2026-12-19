// Same train block, changing only the opportunity to reconsider mid-turn.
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
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {interrupt} from './mistvale-evolution-maneuver-interrupt.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-maneuver-games.mjs'
import {setup as source,inspect} from './mistvale-evolution-maneuver-stage-games.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-maneuver-interrupt.mjs','mistvale-evolution-maneuver-stage-games.mjs'])
const tag='maneuver-interrupt/'+revision
export function setup(){
  const base=source(),rows=read(join(base.dir,'rows.json'))
  assert.equal(digest(rows),read(join(base.dir,'summary.json')).hash)
  const plan={revision,source:base.key,control:digest(rows)}
  const key=digest(plan),dir=join(home,'maneuver-interrupt',key)
  const tasks=base.tasks.map(({job})=>({job,items:[{arm:'interrupt',key:digest([key,job.id]),
    file:join(dir,job.id+'.json.gz'),control:rows.find(t=>t.id===job.id&&t.arm==='both')}]}))
  return {dir,key,tasks,plan}
}
function compare(t){
  const row=inspect(t.job,t),{log}=packed(t.file),pivot=log.find(r=>r.trigger)
  const diff=row.actual.result.hash!==t.control.actual.result.hash
  if(!pivot)assert.ok(!diff)
  else assert.equal(pivot.trigger.after.kind,'move')
  return {...row,diff,control:t.control.actual.result,trigger:pivot?.round??null}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),model=frozen().model.x
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,items})=>{
    for(const t of items){
      const log=[],data=match(M,job.proof,ctx=>interrupt(M,ctx,model,log))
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
    const rows=all.map(compare)
    const wins=rows.filter(t=>t.actual.result.win)
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      changed:rows.filter(t=>t.diff).length,triggers:rows.filter(t=>t.trigger).length,wins:wins.map(t=>[t.id,t.arm,t.actual.result.rounds,t.actual.result.losses])}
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
