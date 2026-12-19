import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {validate} from './mistvale-evolution-concert-repeat.mjs'
import {home} from './mistvale-evolution-concert-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {reinforce} from './mistvale-evolution-concert-post.mjs'
import {book as alarms,describe} from './mistvale-evolution-concert-alarm.mjs'

// Prior completed training batches only. Count every seat still issuing
// an end command at each age, including eventual wins and near misses.
export function fit(rows){
  const counts={}
  for(const t of rows){
    const bucket=counts[t.town]??={}
    for(const w of t.windows){
      const slot=bucket[w.round]??={n:0,burst:0}
      slot.n++
      slot.burst+=+describe(w).burst
    }
  }
  const start={}
  for(const [town,series] of Object.entries(counts)){
    const first=Object.keys(series).map(Number).sort((a,b)=>a-b).find(r=>{
      const {n,burst}=series[r]
      return n>=12&&(burst+1)/(n+10)>=.15
    })
    if(first)start[town]=first
  }
  return {counts,start}
}
// Only this tiny table and the pre-existing intent model go to the player.
export function watch(M,ctx,intent,model,log){
  let driver
  return live=>{
    const town=M.townLimits(live).actions
    driver??=reinforce(M,ctx,intent,model.start[town]??Infinity,'guard',log)
    return driver(live)
  }
}

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['concert-repeat','concert-post','concert-alarm',
  'contact-field','detach-lanes','detach-policy','relief-mask','pivot-source','council-games','known-forts','maneuver-stage',
  'beacon-orders','rendezvous-play','sentry-atlas','fork-play','maneuver-intent-fit','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='watch/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,start})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,seat,players,index,terrain}=t
    const trials={},wins=[],results={base:t.source,watch:t.source}
    const town=src.proof.row.config.townLimits?.actions??0
    const row={i,seat,players,index,terrain,town,trials,wins,results}
    if(!start[town])return row
    const file=join(dir,'watch',i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,start])
    function play(){
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        const player=watch(M,team,intent,{start},e=>log.push(e))
        return checked(M,team,v=>{
          assert.equal(M.townLimits(v).actions,town)
          return player(v)
        },r=>repairs.push(r))
      })
      return {log,repairs,data}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      validate(t,old,start[town],game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const result=validate(t,old,start[town],game)
    if(verify&&(result.win!==t.source.win||game.repairs.length))assert.deepEqual(play(),game)
    if(result.win&&result.hash!==t.source.hash)wins.push(evidence(t,src.proof,'concert-watch',file,link,game.data,result))
    results.watch=result
    trials.watch={link,repairs:game.repairs.length,log:game.log}
    return row
  })
}
let archive
export function setup(n){
  assert.ok(Number.isInteger(n)&&n>=34&&n<=42)
  const db=archive??=alarms(),src=design(n)
  const history=db.rows.filter(t=>t.index<n)
  const seen=new Set(history.map(t=>t.terrain))
  assert.ok(src.tasks.every(t=>!seen.has(t.terrain)))
  const model=fit(history)
  const plan={revision,n,engine:environment(),history:digest(history),model,
    source:src.key,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'watch',key)
  return {key,dir,plan,tasks:src.tasks}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(o.plan,get(o.dir,'plan'))
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  return {...o,rows,summary}
}
export async function run(n,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,tasks}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const {start}=plan.model
    console.log(JSON.stringify({key,n,start}))
    const jobs=tasks.map(t=>({t,key,dir,verify,start}))
    const rows=await batch(url,tag,jobs,null,threads)
    const actual=rows.filter(t=>t.trials.watch)
    const summary={key,hash:digest(rows),n,played:actual.length,changed:actual.filter(t=>t.trials.watch.log.length).length,
      gained:actual.filter(t=>!t.results.base.win&&t.results.watch.win).map(t=>[t.i,t.seat]),
      dropped:actual.filter(t=>t.results.base.win&&!t.results.watch.win).map(t=>[t.i,t.seat]),
      repairs:actual.reduce((s,t)=>s+t.trials.watch.repairs,0),play:report(rows,['base','watch'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    const {play,...info}=summary
    console.log(JSON.stringify(info))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.WATCH_WORKERS||3))
