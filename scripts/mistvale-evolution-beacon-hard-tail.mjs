// A non-interrupting economic tail. The parent chooses every ordinary
// command. Only an actual end-of-turn proposal allows additional orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {home} from './mistvale-evolution-beacon-hard-transfer.mjs'
import {previous,different,input} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {block,run as carry,stats} from './mistvale-evolution-beacon-hard-carry.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {schedule} from './mistvale-evolution-beacon-hard-arsenal.mjs'
export {previous}
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-hard-arsenal','beacon-hard-continuity','beacon-hard-carry','rendezvous-play',
  'circuit-relief-origin','rally-field-origin','rally-field-shift-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-tail-'+revision
const arms=['late-sale','late-line']
export function postpone(driver,extend){
  let queue
  return {next(live){
    if(!queue){
      const action=driver.next(live)
      if(action.kind!=='end')return action
      queue=extend(live,action)
    }
    return queue.next(live)
  }}
}
export function tail(M,ctx,model,{controller,blocks},log){
  const parent=resume(M,ctx,model,controller)
  return v=>{
    const driver=parent(v)
    if(v.round<blocks[0].start||v.round>=blocks[0].start+blocks[0].span)return driver
    return postpone(driver,(live,end)=>schedule(M,ctx,()=>({next:()=>end}),blocks,log)(live))
  }
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const log=[],data=match(M,t.proof,ctx=>tail(M,ctx,model,t,log))
    const link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{link,data,log})
    }
    return link
  })
}
export function setup(first){
  const control=first.db.base
  const targets=first.db.plan.targets.map(t=>{
    const {controller}=t
    // Once-only refill opportunities remain eligible without modification.
    const start=controller.kind==='shift'?Math.max(t.start,controller.start):t.start
    const initial=packed(control.all.find(a=>a.job.id===t.id).file).data
    const seat=control.all.find(a=>a.job.id===t.id).job.proof.row.seat
    const n=initial.trace.findIndex(([k,r])=>k===seat&&r===start)
    assert.ok(n>0)
    return {...t,start,prefix:{round:start,n,hash:digest(initial.trace.slice(0,n))}}
  })
  const plan={previous,revision,control:control.summary,carry:first.summary.key,arms,targets}
  const key=digest(plan),dir=join(home,'tail',key)
  const all=targets.flatMap(t=>arms.map(arm=>{
    const {job}=control.all.find(z=>z.job.id===t.id)
    const task={...t,arm,blocks:[block(t.start,arm.replace('late-','carry-'))]}
    return {job,task,file:join(dir,arm,t.id+'.json.gz'),key:digest([key,task])}
  }))
  return {key,dir,plan,all,control,first}
}
function inspect(db,t){
  const {task,job,key,file}=t,{arm,id,prefix}=task
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  assert.equal(data.trace[prefix.n][1],task.start)
  const extra=data.events.filter(e=>e.stage==='beacon')
  assert.deepEqual(extra.map(({offset,...e})=>e),log)
  const first=extra[0]?.offset??null
  const root=packed(db.control.all.find(t=>t.job.id===id).file).data
  const early=packed(db.first.all.find(t=>t.job.id===id&&t.task.arm===arm.replace('late-','carry-')).file).data
  const compare=base=>{
    const expected=outcome(base,job.proof.row.seat)
    const split=different(base.trace,data.trace)
    if(!split)assert.deepEqual(base.result,data.result)
    return {expected,split,rank:expected.rank-actual.rank,turns:actual.survived-expected.survived}
  }
  const baseline=compare(root)
  assert.equal(baseline.split?.offset??null,first)
  if(first!==null)assert.equal(root.trace[first][2].kind,'end')
  const additions=new Set(extra.map(e=>e.offset))
  for(const {offset}of extra){
    const next=data.trace[offset+1]
    assert.equal(next[0],job.proof.row.seat)
    assert.equal(next[1],data.trace[offset][1])
    assert.ok(additions.has(offset+1)||next[2].kind==='end')
  }
  const orders={sold:log.filter(e=>e.action.op==='sell').length,called:log.filter(e=>e.action.kind==='recruit').length,
    healed:log.filter(e=>e.action.item==='daybreak').length}
  return {...task,key,link,actual,first,orders,extra:log.length,root:baseline,early:compare(early)}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(await carry({verify:true})),{all,dir,key}=db
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',db.plan,locked)
  const pending=all.filter(t=>!existsSync(t.file))
  if(locked)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,pending:pending.length}))
    await batch(url,tag+'/play',pending.map(input),null,threads)
  }
  const rows=all.map(t=>inspect(db,t))
  const wins=all.filter((_,i)=>rows[i].actual.result.win)
  const again=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
  if(again.length){
    assert.ok(!locked||repeat)
    const links=await batch(url,tag+'/repeat',again.map(input),null,threads)
    for(const [i,t] of again.entries())write(dir,proofName(t),{key:t.key,link:links[i]},locked)
  }
  for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
  const summary={key,n:rows.length,hash:digest(rows),
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
    root:arms.map(arm=>({arm,...stats(rows.filter(t=>t.arm===arm),'root')})),
    early:stats(rows,'early')}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
