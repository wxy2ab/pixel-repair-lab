// Controlled omission. At an actual post-shot guard proposal keep that
// guard in its original hex for the rest of the turn, with the same
// movement reservation. No new order for the shooter is substituted.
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
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {escort} from './mistvale-evolution-council-escort.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-maneuver-games.mjs'
import {setup as origin,inspect as original} from './mistvale-evolution-council-escort-games.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-council-escort-games.mjs','mistvale-evolution-council-escort.mjs'])
const tag='council-omit/'+revision
export function setup(){
  const source=origin()
  const plan={revision,source:source.key}
  const key=digest(plan),dir=join(home,'council','omit',key)
  const tasks=[]
  for(const {job,items} of source.tasks){
    const used=new Set(),trials=[]
    for(const t of items){
      const r=original(job,t)
      if(!r.guards||used.has(r.actual.result.hash))continue
      used.add(r.actual.result.hash)
      const {data}=packed(t.file),guards=data.events.filter(e=>e.stage==='guard')
      // Hold all; then keep just one back in each replay. Select by the
      // ordinal in the actual live driver, never by saved game state.
      const picks=r.guards===1?[0]:[0,...guards.map((_,j)=>j+1)]
      for(const skip of picks){
        const arm=t.arm+'-'+skip
        const {offset,round,action}=guards[Math.max(0,skip-1)]
        const prefix=traceHash(data.trace.slice(0,offset))
        trials.push({arm,skip,mode:t.arm,link:r.link,offset,round,action,prefix,
          key:digest([key,r.link,arm]),file:join(dir,arm,job.id+'.json.gz')})
      }
    }
    if(trials.length)tasks.push({job,items:trials})
  }
  return {key,dir,plan,tasks}
}
export function suppress(M,ctx,start,skip,log){
  let seen=0,prevent=false
  const play=start({...ctx,notify:e=>{
    prevent=e.stage==='guard'&&(++seen===skip||skip===0)
    if(prevent)log.push(e)
    else ctx.notify(e)
  }})
  return v=>{
    const driver=play(v)
    let released
    return {next(s=v){
      if(released)return released.next(s)
      for(;;){
        prevent=false
        const action=driver.next(s)
        // Holding an unmoved guard hides full MP. A group refill can be
        // legal on the planning board but have zero real recipients.
        if(!prevent){
          if(action?.kind==='order'&&!M.recipients(s,action.id,action.order).length){
            released=ctx.fallback(s)
            return released.next(s)
          }
          return action
        }
        assert.equal(action.kind,'move')
        assert.deepEqual(log.at(-1).action,action)
      }
    }}
  }
}
export function inspect(job,t){
  const {link,data,log}=packed(t.file)
  assert.equal(link,digest([t.key,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(traceHash(data.trace.slice(0,t.offset)),t.prefix)
  assert.equal(log[0].round,t.round)
  assert.deepEqual(log[0].action,t.action)
  assert.notDeepEqual(data.trace[t.offset]?.[2],t.action)
  if(t.skip)assert.equal(log.length,1)
  else assert.ok(data.events.every(t=>t.stage!=='guard'))
  return {id:job.id,arm:t.arm,key:t.key,link,parent:t.link,actual,skipped:log,changed:true}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),model=frozen().model.x
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,items})=>{
    for(const t of items){
      const log=[],data=match(M,job.proof,ctx=>suppress(M,ctx,c=>escort(M,c,model,t.mode,[]),t.skip,log))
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
