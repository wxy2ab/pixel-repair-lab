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
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {command} from './mistvale-evolution-sequence-driver.mjs'
import {home,book as source} from './mistvale-evolution-sequence-source.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['sequence-source','sequence-plan','sequence-driver','crossfire-source','crossfire-policy','beacon-orders','rendezvous-play',
  'campaign-stats','sentry-atlas','fork-play','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sequence/'+revision
export const arms=['team','solo']
export function simulate(M,src,intent,arm){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,command(M,team,intent,()=>arm,e=>log.push(e)),r=>repairs.push(r))
  })
  return {log,repairs,data}
}
export function validate(t,old,arm,game){
  const {log,data}=game
  const {point:{offset,hash,proposal},seat}=t
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  assert.equal(log.length,1)
  const entry=log[0]
  assert.deepEqual(entry.point,proposal)
  assert.deepEqual(entry.proposed,t.team)
  assert.equal(entry.choice,arm)
  assert.equal(digest(data.trace.slice(0,offset)),hash)
  assert.deepEqual(old.trace.slice(0,offset),data.trace.slice(0,offset))
  assert.ok(entry.steps.length<=(arm==='solo'?1:3))
  const events=data.events.filter(e=>e.stage==='sequence')
  assert.deepEqual(events.map(e=>e.action),entry.sent)
  assert.equal(entry.changed,events.length>0)
  if(!events.length){
    assert.deepEqual(data.trace,old.trace)
    assert.deepEqual(data.result,old.result)
  }else{
    const cut=events[0].offset
    assert.ok(cut>=offset)
    assert.deepEqual(data.trace.slice(0,cut),old.trace.slice(0,cut))
    assert.deepEqual(old.trace[cut],[seat,proposal.round,entry.replaced])
    for(const e of events)assert.equal(e.round,proposal.round)
  }
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  return terminal(data,seat)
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
      evidence(t,src.proof,'sequence-'+arm,file,link,game.data,result):null
    return {arm,link,result,win,repairs:game.repairs.length,blocked:!!game.log[0].cancelled,info:game.log[0],offset:game.data.events.find(e=>e.stage==='sequence')?.offset??null}
  })
}
export function setup(n){
  const db=source(n)
  const plan={revision,n,source:db.key,hash:db.summary.hash,intent:frozen().seal.key,arms}
  const key=digest(plan),dir=join(home,'games',key)
  return {key,dir,plan,db}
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
  const {key,dir,plan,db}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    const jobs=db.rows.flatMap(t=>arms.filter(()=>t.team)
      .map(arm=>({t,arm,key,dir,verify})))
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n,jobs:jobs.length}))
    const plays=jobs.length?await batch(url,tag,jobs,null,threads):[]
    let j=0
    const rows=db.rows.map(t=>{
      const trials={},results={base:t.source},wins=[]
      for(const k of arms){
        if(!t.team){results[k]=t.source;continue}
        const {arm,win,result,...info}=plays[j++]
        assert.equal(arm,k)
        results[arm]=result
        trials[arm]=info
        if(win)wins.push(win)
      }
      const {i,seat,players,index,terrain,point,team}=t
      return {i,seat,players,index,terrain,point,team,trials,results,wins}
    })
    assert.equal(j,plays.length)
    for(const t of rows.filter(t=>t.team)){
      const {solo,team}=t.trials
      assert.deepEqual(solo.info.steps[0],team.info.steps[0])
      if(solo.info.changed)assert.equal(solo.offset,team.offset)
    }
    const active=plays.filter(t=>t.arm==='team')
    const summary={key,hash:digest(rows),n,played:j,play:report(rows,['base',...arms]),
      changed:active.filter(t=>t.info.changed).length,multi:active.filter(t=>t.info.steps.length>=2).length,
      kept:active.filter(t=>t.info.kept).length,blocked:plays.filter(t=>t.blocked).length,repairs:plays.reduce((s,t)=>s+t.repairs,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({n,arms:summary.play.all.arms,blocked:summary.blocked,repairs:summary.repairs}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.SEQ_WORKERS||3))
