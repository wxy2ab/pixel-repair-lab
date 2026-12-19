// Run each alternative with independent driver state, including all rivals.
// Entries without a public decision boundary share the unmodified result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {home,revision as sourceRev,get,source,baseline} from './mistvale-evolution-pivot-source.mjs'
import {pivot,responses} from './mistvale-evolution-pivot-policy.mjs'

export const revision=version([import.meta.url,...['pivot-policy','pivot-window','pivot-source','relief-budget',
  'outrider-wing','beacon-orders','detach-lanes','detach-policy','detach-rotate','maneuver-stage','rendezvous-play',
  'sentry-atlas','relief-mask'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pivot-games/'+revision,url=new URL(import.meta.url)
function simulate(M,src,intent,t,arm){
  const log={salvo:[],repairs:[]}
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,pivot(M,team,intent,()=>arm,log,t.k),e=>log.repairs.push(e))
  })
  return {data,log}
}
export function prefix(t,original,game,arm){
  const {data,log}=game
  assert.equal(data.combat,original.combat)
  assert.equal(data.terrain,original.terrain)
  const {offset,hash,state}=t.point
  assert.deepEqual(log.decision,{state,choice:arm})
  assert.equal(hash,digest(original.trace.slice(0,offset)))
  assert.equal(hash,digest(data.trace.slice(0,offset)))
  assert.deepEqual(data.trace[offset].slice(0,2),[t.seat,state.round])
  if(arm==='stay')assert.deepEqual(data,original)
}
export function trial(M,fetch,intent,{t,key,dir,arm,verify}){
  const src=fetch(t),{proof,env}=src
  const original=baseline(t,src).data
  const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
  const request=digest([key,arm,proof,env.config.policy,t.link])
  if(!existsSync(file)){
    assert.ok(!verify)
    const game=simulate(M,src,intent,t,arm)
    prefix(t,original,game,arm)
    compress(file,{request,game,link:digest([request,game])})
  }
  const {request:stamp,game,link}=packed(file)
  assert.equal(stamp,request)
  assert.equal(link,digest([request,game]))
  prefix(t,original,game,arm)
  const {data,log}=game,score=terminal(data,t.seat)
  if(verify&&(score.win!==t.source.win||log.repairs.length))assert.deepEqual(simulate(M,src,intent,t,arm),game)
  const win=score.win?evidence(t,proof,'pivot-'+t.k+'-'+arm,file,link,data,score):null
  const events=data.events.filter(t=>t.stage==='pivot-'+arm)
  return {arm,link,score,win,n:events.length,repairs:log.repairs.length,
    recruits:events.filter(t=>t.action.kind==='recruit').length,aid:events.filter(t=>t.action.kind==='skill').length}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,job=>trial(M,fetch,intent,job))
}
export function schedule(index,k,arm){
  assert.ok(responses.includes(arm))
  const db=source(index,k),tasks=db.rows.filter(t=>t.point)
  const plan={revision,sourceRev,index,k,arm,source:db.key,hash:db.summary.hash,entries:tasks.map(t=>[t.i,t.seat])}
  const key=digest(plan),dir=join(home,'games',key)
  return {plan,key,dir,tasks,db}
}
export function book(index,k,arm){
  const env=schedule(index,k,arm),{key,dir,plan,tasks}=env
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual(get(dir,'plan'),plan)
  assert.equal(key,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.equal(rows.length,tasks.length)
  return {...env,rows,summary}
}
export async function run(index,k,arm,verify,threads){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,key,dir,tasks}=schedule(index,k,arm)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({index,k,arm,key,n:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({t,key,dir,arm,verify})),null,threads)
    const sum=f=>rows.reduce((n,t,i)=>n+Number(f(t,tasks[i].source)),0)
    const summary={key,index,k,arm,hash:digest(rows),eligible:tasks.length,changed:sum((t,r)=>t.score.hash!==r.hash),
      original:sum((t,r)=>r.win),wins:sum(t=>t.score.win),gained:sum((t,r)=>!r.win&&t.score.win),
      lost:sum((t,r)=>r.win&&!t.score.win),orders:sum(t=>t.n),aid:sum(t=>t.aid),recruits:sum(t=>t.recruits)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  for(const arm of process.argv[4].split(','))await run(n,process.argv[3],arm,process.argv.includes('--verify'),Number(process.env.PIVOT_WORKERS||3))
