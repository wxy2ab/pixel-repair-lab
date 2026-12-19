// Only the two parent trajectories on which maintaining the controller
// and selling surplus increased survival are extended. Phase timing is
// chosen before starting these games. No prior command reaches the AI.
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
import {previous,different,input,turn} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {block,run as carry} from './mistvale-evolution-beacon-hard-carry.mjs'
export {previous}
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-hard-arsenal','beacon-hard-continuity','beacon-hard-carry','rendezvous-play',
  'circuit-relief-origin','rally-field-origin','rally-field-shift-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-pulse-'+revision
export function choose(lead){
  const deferred=lead.controller.kind==='shift'
  const from=deferred?Math.max(lead.start,lead.controller.start+1):lead.start
  const arms=deferred?['steady','pulse-6','aid-6','line']:['pulse-6','pulse-12','aid-6','aid-12']
  return arms.map(arm=>{
    const span=Number(arm.split('-')[1]??40)
    const blocks=[{...block(from,arm==='line'?'carry-line':'carry-sale'),span}]
    if(arm.startsWith('aid-'))blocks.push(block(from+span,'carry-line'))
    assert.ok(blocks.every(t=>t.carry&&!t.sweep))
    return {arm,blocks,cut:deferred?from:from+span}
  })
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const log=[],data=match(M,t.proof,ctx=>turn(M,ctx,model,t,log))
    const link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{link,data,log})
    }
    return link
  })
}
export function setup(early){
  const roots=early.rows.filter(t=>t.arm==='carry-sale'&&t.root.turns>0&&!t.actual.result.win)
  const selected=roots.flatMap(lead=>{
    const id=lead.id,controller=lead.controller
    const group=controller.kind==='shift'?early.db.base:early
    const arm=group===early?'carry-sale':'undisturbed'
    const seed=group.all.find(t=>t.job.id===id&&t.task.arm===arm)
    const {job}=seed,{data,link}=packed(seed.file),seat=job.proof.row.seat
    return choose(lead).map(t=>{
      const n=data.trace.findIndex(([k,r])=>k===seat&&r===t.cut)
      assert.ok(n>0)
      const task={id,arm:t.arm,controller,blocks:t.blocks,parent:link,start:t.cut,
        prefix:{n,hash:digest(data.trace.slice(0,n)),round:t.cut}}
      return {task,job,seed}
    })
  })
  const plan={previous,revision,source:early.summary.key,targets:selected.map(t=>t.task)}
  const key=digest(plan),dir=join(home,'pulse',key)
  const all=selected.map(t=>({...t,file:join(dir,t.task.arm,t.job.id+'.json.gz'),key:digest([key,t.task])}))
  return {key,dir,plan,all,early}
}
function inspect(db,t){
  const {task,job,key,file}=t,{prefix}=task
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  assert.equal(data.trace[prefix.n][1],task.start)
  assert.deepEqual(data.events.filter(e=>e.stage==='beacon').map(({offset,...e})=>e),log)
  const branch=packed(t.seed.file)
  assert.equal(branch.link,task.parent)
  const split=different(branch.data.trace,data.trace)
  if(split)assert.ok(split.offset>=prefix.n)
  const prior=db.early.rows.find(r=>r.id===job.id&&r.arm==='carry-sale')
  const root=prior.root.expected
  return {...task,key,link,actual,split,extra:log.length,prior:prior.actual,root}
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
  const summary={key,n:rows.length,hash:digest(rows),unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
    outcomes:rows.map(t=>[t.id,t.arm,t.actual.survived,t.actual.rank,t.actual.result.losses])}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
