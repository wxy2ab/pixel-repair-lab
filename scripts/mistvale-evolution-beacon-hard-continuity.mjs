// Run the actual archived controller from turn one. Only the game setup and
// public policy parameters cross the worker boundary. Stored commands are
// available to the parent process for post-game equality checks only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previous as floor,resume,pick,sources} from './mistvale-evolution-circuit-relief-origin.mjs'
import {schedule} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {home,run as transferred} from './mistvale-evolution-beacon-hard-transfer.mjs'
export const previous='24a022a0328adc03755c2801626f543f998a806177cfdb27d89a29fa214c411d'
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-hard-arsenal','beacon-hard-transfer','rendezvous-play',
  'circuit-relief-origin','rally-field-origin','rally-field-shift-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-control-'+revision

export function different(first,next){
  const n=Math.max(first.length,next.length)
  for(let i=0;i<n;i++)
    if(JSON.stringify(first[i])!==JSON.stringify(next[i]))
      return {offset:i,before:first[i]??null,after:next[i]??null}
  return null
}
export function turn(M,ctx,model,{controller,blocks},log){
  // Keep one parent per match, never one parent per action or per turn.
  const parent=resume(M,ctx,model,controller)
  return schedule(M,ctx,parent,blocks,log)
}
export function input({job,task,key,file}){
  const {controller,blocks}=task
  return {key,file,proof:job.proof,controller,blocks}
}
if(workerData===tag){
  const M=runtime(),model=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const log=[],data=match(M,t.proof,ctx=>turn(M,ctx,model,t,log))
    const link=digest([t.key,data,log])
    assert.equal(log.length,0)
    assert.ok(!existsSync(t.file))
    compress(t.file,{link,data,log})
    return link
  })
}
export async function run({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const transfer=await transferred({verify:true}),prior=load(previous)
  assert.equal(prior.receipts.transfer.key,transfer.db.key)
  assert.equal(prior.attempts.length,transfer.rows.length)
  const targets=transfer.db.targets.map(t=>{
    assert.ok(prior.remaining.includes(t.id))
    const start=t.prefix.round
    return {...t,arm:'undisturbed',start,blocks:[{start,span:40,carry:true}]}
  })
  const plan={previous,revision,transfer:transfer.db.key,targets}
  const key=digest(plan),dir=join(home,'continuity',key)
  const all=targets.map((task,i)=>({task,job:transfer.db.jobs[i],key:digest([key,task]),file:join(dir,task.id+'.json.gz')}))
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const missing=all.filter(t=>!existsSync(t.file))
  if(locked)assert.equal(missing.length,0)
  if(missing.length){
    console.log(JSON.stringify({dir,pending:missing.length}))
    await batch(url,tag,missing.reverse().map(input),null,threads)
  }
  const book=sources(load(floor))
  const rows=all.map(({task,job,file,key})=>{
    const {data,log,link}=packed(file),base=pick(job,book)
    assert.equal(link,digest([key,data,log]))
    assert.equal(base.link,task.parent)
    assert.equal(log.length,0)
    assert.equal(digest(data.trace.slice(0,task.prefix.n)),task.prefix.hash)
    const actual=outcome(data,job.proof.row.seat)
    assert.deepEqual(check(job,data),actual.result)
    const split=different(base.data.trace,data.trace)
    const equal=!split&&data.hash===base.data.hash&&digest(data.result)===digest(base.data.result)
    if(equal){
      assert.deepEqual(data.trace,base.data.trace)
      assert.deepEqual(data.result,base.data.result)
      assert.deepEqual(actual,task.actual)
    }
    const prior=transfer.all.filter(t=>t.job.id===job.id).map(t=>{
      const a=packed(t.file)
      return {arm:t.task.arm,link:a.link,extra:a.log.length,first:different(data.trace,a.data.trace),
        actual:outcome(a.data,job.proof.row.seat)}
    })
    return {key,link,id:job.id,expected:task.actual,actual,equal,split,prior}
  })
  const summary={key,n:rows.length,hash:digest(rows),eligible:rows.filter(t=>t.equal).map(t=>t.id),
    discrepancies:rows.filter(t=>!t.equal).map(t=>t.id)}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db:{key,dir,plan,targets},rows,summary,all,transfer}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
