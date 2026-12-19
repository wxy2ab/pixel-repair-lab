// Apply the public response to historical multiplayer failures. The outer
// search only queues games which continued on or after another elimination.
// The controller must independently detect its checkpoint during a full run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {pivot} from './mistvale-evolution-pivot-policy.mjs'
import {design,book} from './mistvale-evolution-pivot-division.mjs'
import {home} from './mistvale-evolution-pivot-source.mjs'
import {revision as games} from './mistvale-evolution-pivot-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-pivot-division.mjs','mistvale-evolution-pivot-policy.mjs'])
const tag='pivot-recovery/'+revision,url=new URL(import.meta.url)
const paths={pressure:'67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6',flank:'6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975'}
function origin(t){
  const {request,game,link}=packed(join(home,'../detach/search',paths[t.k],t.k,t.i+'-'+t.seat+'.json.gz'))
  assert.equal(t.link,link)
  assert.equal(link,digest([request,game]))
  assert.equal(terminal(game.data,t.seat).win,false)
  return {request,data:game.data}
}
export function schedule(arm){
  assert.ok(['reinforce','drive'].includes(arm))
  const previous=design(.5)
  const tasks=[]
  for(const k of Object.keys(paths)){
    const p=book('detach/search/'+paths[k])
    for(const t of previous.tasks){
      const {link}=p.rows.find(a=>a.id===t.i+'/'+t.seat),job={...t,k,link}
      const {data}=origin(job)
      const first=Math.min(...data.result.outAt.map((r,i)=>i===t.seat||!r?Infinity:r))
      if(data.trace.some(([seat,n])=>seat===t.seat&&n>=first))tasks.push(job)
    }
  }
  assert.equal(tasks.length,53)
  const plan={revision,games,previous:previous.key,arm,tasks}
  const key=digest(plan),dir=join(home,'recovery',key)
  return {key,plan,dir}
}
function simulate(M,src,t,intent,arm){
  const log={salvo:[],repairs:[]}
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,pivot(M,team,intent,()=>arm,log,t.k),e=>log.repairs.push(e))
  })
  return {data,log}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,arm,key,dir,verify})=>{
    const src=fetch(t),old=origin(t),{proof,env}=src
    assert.equal(old.request,digest([paths[t.k],t.k,'rotate-fire',proof,env.config.policy]))
    const request=digest([key,t,proof,env.config.policy])
    const file=join(dir,t.k,t.i+'-'+t.seat+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,t,intent,arm)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file),{data,log}=game
    assert.equal(q,request)
    assert.equal(digest([q,game]),link)
    assert.equal(data.combat,old.data.combat)
    assert.equal(data.terrain,old.data.terrain)
    const point=log.decision?.state??null
    const offset=point?data.trace.findIndex(([k,r])=>k===t.seat&&r===point.round):data.trace.length
    assert.ok(offset>=0)
    assert.deepEqual(data.trace.slice(0,offset),old.data.trace.slice(0,offset))
    if(!point)assert.equal(old.data.hash,data.hash)
    const score=terminal(data,t.seat)
    const win=score.win?evidence(t,proof,'pivot-'+t.k+'-'+arm,file,link,data,score):null
    if(win)assert.deepEqual(simulate(M,src,t,intent,arm),game)
    return {id:t.i+'/'+t.seat,axis:t.k,link,offset,point,win,score,changed:data.hash!==old.data.hash}
  })
}
export async function run(arm,verify,threads){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan}=schedule(arm)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,arm,n:plan.tasks.length}))
    const rows=await batch(url,tag,plan.tasks.map(t=>({t,key,dir,arm,verify})),null,threads)
    const report={key,hash:digest(rows),arm,n:rows.length,active:rows.filter(t=>t.point).length,
      changed:rows.filter(t=>t.changed).length,saved:rows.filter(t=>t.win).map(t=>[t.id,t.axis])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',report,verify)
    console.log(JSON.stringify(report))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const arm of process.argv[2].split(','))
  await run(arm,process.argv.includes('--verify'),Number(process.env.PIVOT_WORKERS||3))
