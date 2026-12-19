import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {adapt} from './mistvale-evolution-adapt-play.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['adapt-play','adapt-situation','duty-roster','march-field','detach-lanes',
  'pressure-hold','relief-hard-aim','rendezvous-play','beacon-orders','campaign-stats','pivot-source',
  'council-games','detach-policy','maneuver-stage','known-forts','sentry-atlas'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='adapt/'+revision
export const arms=['guard','reserve']
export function simulate(M,src,intent,arm){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,adapt(M,team,intent,arm,e=>log.push(e)),r=>repairs.push(r))
  })
  return {log,repairs,data}
}
export function validate(t,old,arm,game){
  const {data,log}=game
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const actual=data.events.filter(e=>e.stage.startsWith('adapt-')).map(e=>[e.round,e.stage,e.action])
  assert.deepEqual(actual,log.flatMap(t=>t.sent.map(e=>[t.round,e.stage,e.action])))
  const rounds=[...new Set(data.trace.filter(([k])=>k===t.seat).map(t=>t[1]))]
  assert.deepEqual(log.map(t=>t.round),rounds)
  const first=log.find(t=>t.sent.length||t.bank)
  if(!first||arm==='observe'){
    assert.deepEqual(data.trace,old.trace)
    assert.deepEqual(data.result,old.result)
  }else{
    const index=data.trace.findIndex(([k,r])=>k===t.seat&&r===first.round)
    assert.ok(index>=0)
    assert.deepEqual(data.trace.slice(0,index),old.trace.slice(0,index))
  }
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,arm,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,arm])
    const play=()=>simulate(M,src,intent,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      validate(t,old,arm,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const result=validate(t,old,arm,game)
    if(verify&&(result.win!==t.source.win||game.repairs.length))assert.deepEqual(play(),game)
    const win=result.win&&result.hash!==t.source.hash?
      evidence(t,src.proof,'adapt-'+arm,file,link,game.data,result):null
    const sum=k=>game.log.reduce((n,t)=>n+Number(k(t)),0)
    const count=stage=>sum(t=>t.sent.filter(a=>a.stage===stage).length)
    return {arm,result,link,win,info:{rounds:game.log.length,repairs:game.repairs.length,
      guard:count('adapt-guard'),stock:count('adapt-stock'),bank:sum(t=>t.bank),release:sum(t=>t.release),
      redirects:sum(t=>t.change.redirect),partners:sum(t=>t.change.partners),roles:sum(t=>t.change.roles),
      intent:sum(t=>t.change.intent),salvos:game.data.events.filter(e=>e.stage==='salvo-hit').length}}
  })
}
export function setup(n){
  assert.ok(Number.isInteger(n)&&n>=33&&n<=42)
  const db=design(n)
  const plan={revision,n,source:db.key,intent:frozen().seal.key,arms}
  const key=digest(plan),dir=join(home,'matches',key)
  return {key,dir,plan,db}
}
export async function run(n,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,db}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    const jobs=db.tasks.flatMap(t=>arms.filter(a=>a==='guard'||t.players>2).map(arm=>({t,arm,key,dir,verify})))
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n,jobs:jobs.length}))
    const plays=await batch(url,tag,jobs,null,threads)
    let j=0
    const rows=db.tasks.map(t=>{
      const trials={},results={base:t.source},wins=[]
      for(const k of arms){
        if(t.players===2&&k==='reserve'){results.reserve=results.guard;continue}
        const {arm,win,result,...info}=plays[j++]
        assert.equal(arm,k)
        results[arm]=result
        trials[arm]=info
        if(win)wins.push(win)
      }
      const {i,seat,index,terrain,players}=t
      return {i,seat,index,terrain,players,trials,results,wins}
    })
    assert.equal(j,plays.length)
    const totals=Object.fromEntries(arms.map(k=>[k,Object.fromEntries(Object.keys(plays[0].info).map(f=>
      [f,plays.filter(p=>p.arm===k).reduce((n,t)=>n+t.info[f],0)]))]))
    const summary={key,hash:digest(rows),n,played:j,play:report(rows,['base',...arms]),totals}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({n,play:summary.play.all,totals}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.ADAPT_WORKERS||3))
