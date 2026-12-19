// Paired assignment-level training rollouts, from turn one. Every
// observer independently rediscovers its own first opportunity. No old
// command, forecast, window or response is passed to the controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {original} from './mistvale-evolution-compass-games.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {controller} from './mistvale-evolution-beacon-cover-policy.mjs'
import {home,run as scan} from './mistvale-evolution-beacon-cover-scan.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['beacon-cover-scan','beacon-cover-policy',
  'council-games','maneuver-stage','rendezvous-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='beacon-cover-games/'+revision
export async function setup(){
  const base=await scan({verify:true})
  const trials=base.rows.flatMap((t,j)=>t.decision?.offer?[j]:[])
  const plan={revision,reference:base.summary.key,hash:base.summary.hash,indices:base.db.plan.indices,trials}
  const key=digest(plan),dir=join(home,'games',key)
  const all=trials.map(j=>{
    const {id,index,i,seat,players}=base.rows[j]
    return {id,j,lookup:{index,i,seat,players},file:join(dir,'games',id+'.json.gz'),key:digest([key,id,j])}
  })
  return {key,dir,plan,base,all}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const {proof,env}=get(t.lookup),observed=[]
    const data=match(M,proof,ctx=>controller(M,parent(ctx,env.config.policy),model,observed))
    const link=digest([t.key,data,observed])
    if(repeat)assert.equal(packed(t.file).link,link)
    else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{link,data,observed})
    }
    return link
  })
}
export function confirm(decision,seat,reference,data,observed){
  const {offset,...rest}=decision
  assert.deepEqual(observed,[rest])
  const {action}=decision.offer
  assert.equal(action.kind,'move')
  assert.equal(data.combat,reference.combat)
  assert.equal(data.terrain,reference.terrain)
  assert.equal(traceHash(data.trace),data.hash)
  assert.deepEqual(reference.trace.slice(0,offset),data.trace.slice(0,offset))
  assert.deepEqual(reference.trace[offset],[seat,decision.round,{kind:'end'}])
  assert.deepEqual(data.trace[offset],[seat,decision.round,action])
  assert.deepEqual(data.trace[offset+1],reference.trace[offset])
  assert.deepEqual(data.events.filter(t=>t.stage==='cover'),[{offset,stage:'cover',round:decision.round,action}])
  assert.ok(!reference.trace.slice(0,offset).some(([k,r,a])=>k===seat&&r===decision.round&&
    a.id===action.id&&(a.kind==='attack'||a.kind==='skill')))
}
export function inspect(get,db,t){
  const {id,j,key,file,lookup}=t,task=db.base.db.tasks[j].task
  const source=get(lookup),base=original(task,source)
  const {link,data,observed}=packed(file)
  assert.equal(link,digest([key,data,observed]))
  const row=db.base.rows[j]
  confirm(row.decision,lookup.seat,base,data,observed)
  const before=task.r.results.staged,after=check({proof:source.proof,base},data)
  const {offer,offset,round}=row.decision
  return {id,key,j,link,...lookup,terrain:row.terrain,offset,round,offer,before,after}
}
export function compare(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,wins:n(t=>t.after.win),old:n(t=>t.before.win),
    gains:n(t=>t.after.win&&!t.before.win),lost:n(t=>!t.after.win&&t.before.win),
    fewerLosses:n(t=>t.after.losses<t.before.losses),moreLosses:n(t=>t.after.losses>t.before.losses)}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=await setup(),{dir,key,plan,all}=db
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const pending=all.filter(t=>!existsSync(t.file)).sort((a,b)=>
    +db.base.rows[b.j].decision.offer.shot- +db.base.rows[a.j].decision.offer.shot||
    db.base.db.tasks[b.j].task.r.results.staged.actions-db.base.db.tasks[a.j].task.r.results.staged.actions)
  if(locked)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,pending:pending.length}))
    await batch(url,tag+'/play',pending,null,threads)
  }
  const get=input(),rows=all.map(t=>inspect(get,db,t))
  const summary={key,hash:digest(rows),reference:db.base.summary.hash,total:compare(rows),
    byKind:Object.fromEntries([...Map.groupBy(rows,t=>t.offer.type)].map(([k,v])=>[k,compare(v)])),
    byIndex:plan.indices.map(index=>compare(rows.filter(t=>t.index===index)))}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  if(repeat){
    const again=all.filter((_,i)=>rows[i].before.win!==rows[i].after.win)
    const links=again.length?await batch(url,tag+'/repeat',again,null,threads):[]
    write(dir,'repeated',{source:digest(summary),ids:again.map(t=>t.id),links},existsSync(join(dir,'repeated.json')))
    console.log(JSON.stringify({repeated:again.length}))
  }
  return {db,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
