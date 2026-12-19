// Matched, deliberately short search-3 intervention. Restore every AI's
// memory by playing from the original deal. Keep the public first pivot
// identical, stop before asking anyone for the next friendly turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs,isDeepStrictEqual as same} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {snapshot,observe} from './mistvale-evolution-pressure-audit.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {hold} from './mistvale-evolution-pressure-hold.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure-hold','pressure-policy','pressure-audit','pressure-games','pressure-fit','pressure-data',
    'adaptive-driver','reactive-format','duty-trial','known-forts','rank-cache','runtime']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-hold/'+revision
export function source(){
  const base=trials.readTrial('search-3','divert'),prior=snapshot(3)
  assert.equal(base.key,'a7d4d0ff0fe5cb0c773e420b8b0ecf5117ba2f996660e509ac72d69db867d418')
  assert.equal(prior.summary.source,base.summary.hash)
  assert.equal(prior.rows.length,65)
  assert.deepEqual(prior.rows.map(r=>r.j),base.rows.filter(t=>t.x).map(t=>t.j))
  const jobs=prior.rows.map(old=>{
    const {j,id}=old,job=base.jobs[j],{row,data}=trials.unpack(job)
    assert.deepEqual(row,base.rows[j])
    assert.deepEqual(old.results,row.results)
    assert.equal(data.events.length,1)
    const event=data.events[0]
    assert.equal(event.offset,old.event.offset)
    assert.deepEqual(event.action,old.event.action)
    assert.deepEqual(data.trace[event.offset],[old.seat,event.round,event.action])
    assert.equal(data.hash,traceHash(data.trace))
    return {id,j,old,file:job.file,proof:job.proof,key:job.key,link:row.link}
  })
  const plan={revision,group:'search-3',source:base.key,policy:digest(base.policy),audit:prior.summary.hash,
    tasks:jobs.map(t=>[t.j,t.id,t.link,digest(t.proof)])}
  const key=digest(plan),dir=join(trials.dir,'hold',key)
  jobs.forEach(t=>{
    t.token=digest([key,t.j,t.link])
    t.output=join(dir,'games',t.j+'.json.gz')
  })
  return {key,dir,plan,jobs,policy:base.policy}
}
export function original(job){
  const {link,data}=packed(job.file)
  assert.equal(link,job.link)
  assert.equal(link,digest([job.key,data]))
  return data
}
export function window(trace,event,seat){
  const end=trace.findIndex(([k,r],i)=>i>event.offset&&k===seat&&r>event.round)
  return end===-1?trace:trace.slice(0,end)
}
export function compare(prior,data,seat){
  assert.deepEqual(data.events,prior.events)
  const [e]=prior.events
  assert.equal(e.action.kind,'move')
  assert.deepEqual([data.terrain,data.combat],[prior.terrain,prior.combat])
  const left=window(prior.trace,e,seat)
  assert.equal(data.hash,traceHash(data.trace))
  assert.deepEqual(data.trace,window(data.trace,e,seat))
  assert.deepEqual(data.trace.slice(0,e.offset+1),left.slice(0,e.offset+1))
  assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  const i=data.trace.findIndex((a,j)=>!same(a,left[j]))
  const first=i<0?left.length===data.trace.length?null:data.trace.length:i
  if(first!==null)assert.ok(first>e.offset)
  return {first,own:first!==null&&((left[first]?.[0]===seat)||(data.trace[first]?.[0]===seat)),unchanged:first===null,prefix:traceHash(data.trace.slice(0,e.offset+1)),
    before:traceHash(left),after:data.hash}
}
export function trial(M,job,model,policy,full=false){
  const {row,pool}=job.proof,{config,rival,seat}=row
  const g=open(config),trace=[],events=[],log={planning:0,released:[]}
  const stop=Symbol('next turn')
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(row.terrain,terrain)
    const view=g.view
    g.view=()=>{
      if(!full&&events.length&&g.side===seat&&g.s.round>events[0].round)throw stop
      const v=view()
      v.config.seed=0
      return v
    }
    const choose=shared(policy)
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const current={memory,weights:pool.champion}
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,current,choose)
      const notify=t=>events.push({offset:trace.length,...t})
      return hold(M,{memory,notify,fallback},model,log)
    })
    let result=null
    try{
      result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    }catch(e){
      if(e!==stop)throw e
    }
    assert.equal(events.length,1)
    assert.ok(result||!full&&g.side===seat&&g.s.round>events[0].round)
    const until=result?null:[g.side,g.s.round]
    return {terrain,combat,trace,events,hash:traceHash(trace),result,until,log}
  }finally{g.dispose()}
}
export function inspect(M,job,verifyBase=false){
  const prior=original(job),{data,link}=packed(job.output)
  assert.equal(link,digest([job.token,data]))
  const {id,j,old,proof}=job,{seat}=old
  const evidence=compare(prior,data,seat)
  if(data.result)assert.equal(data.until,null)
  else assert.deepEqual(data.until,[seat,data.events[0].round+1])
  const before=old.trial
  if(verifyBase)assert.deepEqual(observe(M,proof,prior,prior.events[0]),before)
  const after=observe(M,proof,data,data.events[0])
  assert.deepEqual([before.type,before.from],[after.type,after.from])
  if(evidence.unchanged)assert.deepEqual(after,before)
  return {id,j,seat,link,source:job.link,event:data.events[0],log:data.log,until:data.until,
    evidence,before,after}
}
export function stats(rows){
  const count=f=>rows.filter(f).length
  const side=k=>{
    const sum=f=>rows.reduce((a,t)=>a+Number(f(t[k])),0)
    const keys=['moved','attack','target','focus','lost','hits','ranged','others','chief','losses']
    return {...Object.fromEntries(keys.map(t=>[t,sum(r=>r[t])])),
      relocated:sum(r=>r.moved>0),output:sum(r=>r.attack>0),noReply:sum(r=>!r.reply)}
  }
  return {count:rows.length,changed:count(t=>!t.evidence.unchanged),
    changedOwn:count(t=>t.evidence.first!==null&&t.evidence.first>t.event.offset&&t.evidence.own),
    planned:count(t=>t.log.planning),released:count(t=>t.log.released.length),
    saved:count(t=>t.before.lost&&!t.after.lost),endangered:count(t=>!t.before.lost&&t.after.lost),
    fewerLosses:count(t=>t.after.losses<t.before.losses),moreLosses:count(t=>t.after.losses>t.before.losses),
    before:side('before'),after:side('after')}
}

if(workerData?.startsWith?.(tag)){
  const M=runtime(),{model}=frozen()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,workerData,null,({job,policy})=>{
    const data=trial(M,job,model,policy)
    const prior=original(job),evidence=compare(prior,data,job.old.seat)
    const link=digest([job.token,data])
    assert.ok(!existsSync(job.output))
    compress(job.output,{data,link})
    console.log(job.id,data.trace.length,evidence.unchanged?'same':'changed',data.log.released.length)
    return link
  })
}
export async function run({threads=2,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=2)
  const db=source(),{key,dir,jobs,plan,policy}=db
  const sealed=verify||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const queue=jobs.filter(t=>!existsSync(t.output)).map(job=>({job,policy}))
    console.log(JSON.stringify({dir,todo:queue.length}))
    if(sealed)assert.equal(queue.length,0)
    else if(queue.length)await batch(url,tag+'/'+key,queue,null,threads)
    const M=runtime(),undo=installKnownForts(M)
    try{
      const rows=jobs.map(t=>inspect(M,t,verify))
      const summary={key,hash:digest(rows),stats:stats(rows),changed:rows.filter(r=>!r.evidence.unchanged).map(t=>t.j)}
      write(dir,'rows',rows,sealed)
      write(dir,'summary',summary,sealed)
      console.log(JSON.stringify(summary))
      return {...db,summary,rows}
    }finally{undo()}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
