import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress,root,environment} from './mistvale-evolution-jobs.mjs'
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
import {truce,candidate,point as detect} from './mistvale-evolution-truce-play.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {open} from './mistvale-v138-ffa.mjs'
export const home=join(root,'training/mistvale/evolution/truce')
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['truce-play','concert-post','concert-shelter',
  'crossfire-policy','adapt-play','adapt-situation','duty-roster','march-field',
  'contact-field','detach-lanes','detach-policy','relief-mask','pivot-source','council-games','known-forts','maneuver-stage','beacon-orders','rendezvous-play',
  'campaign-stats','sentry-atlas','fork-play','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce/'+revision
export const arms=['shield','wait']
export function simulate(M,src,intent,arm){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,truce(M,team,intent,()=>arm,e=>log.push(e)),r=>repairs.push(r))
  })
  return {log,repairs,data}
}

// Find the first actual deviation by replaying an existing trace. If
// no such frame exists, both policies are identical by construction.
export function locate(P,t,src,old){
  const eligible=([seat,,a])=>seat===t.seat&&candidate(a)
  const last=old.trace.findLastIndex(eligible)
  if(last<0)return null
  const g=open(src.proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,old.combat)
    for(let offset=0;offset<=last;offset++){
      const entry=old.trace[offset],[seat,round,action]=entry
      assert.equal(seat,g.side)
      assert.equal(round,g.s.round)
      if(eligible(entry)){
        const v=g.view()
        v.config.seed=0
        const proposal=detect(P,v,action)
        if(proposal)return {offset,round,proposal,action}
      }
      assert.ok(g.act(action))
    }
    return null
  }finally{g.dispose()}
}
export function validate(t,old,point,game){
  const {data,log}=game
  const {seat}=t
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  assert.equal(log.length,1)
  const {forecast,turns,mode}=log[0]
  assert.deepEqual(forecast,point.proposal)
  assert.ok(arms.includes(mode))
  assert.deepEqual(data.trace.slice(0,point.offset),old.trace.slice(0,point.offset))
  assert.deepEqual(old.trace[point.offset],[seat,point.round,point.action])
  if(mode==='shield')assert.deepEqual(old.trace[point.offset],data.trace[point.offset])
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  const extra=data.events.filter(e=>e.stage==='truce')
  assert.deepEqual(extra.map(({offset,...e})=>e),turns.flatMap(t=>t.sent))
  assert.ok(turns.every((u,j)=>u.round>=forecast.round&&u.round<forecast.round+3&&(!j||u.round>turns[j-1].round)))
  if(mode==='wait'){
    assert.notDeepEqual(data.trace[point.offset],old.trace[point.offset])
    if(extra[0]?.offset!==point.offset)assert.deepEqual(data.trace[point.offset],[seat,point.round,{kind:'end'}])
  }else if(extra.length){
    const index=extra[0].offset
    assert.deepEqual(data.trace.slice(0,index),old.trace.slice(0,index))
    assert.deepEqual(old.trace[index],[seat,extra[0].round,{kind:'end'}])
  }else assert.deepEqual(data.trace,old.trace)
  return terminal(data,seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const point=locate(P,t,src,old)
    const trials={},results={base:t.source},wins=[]
    for(const arm of arms){
      if(!point){results[arm]=t.source;continue}
      const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
      const request=digest([key,t,src.proof,src.env.config.policy,point,arm])
      const play=()=>simulate(M,src,intent,arm)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=play()
        validate(t,old,point,game)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:q,link,game}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([request,game]))
      assert.equal(game.log[0].mode,arm)
      const result=validate(t,old,point,game)
      if(verify&&(result.win!==t.source.win||game.repairs.length))assert.deepEqual(play(),game)
      if(result.win&&result.hash!==t.source.hash)
        wins.push(evidence(t,src.proof,'truce-'+arm,file,link,game.data,result))
      results[arm]=result
      trials[arm]={link,repairs:game.repairs.length,log:game.log}
    }
    const {i,seat,players,index,terrain}=t
    return {i,seat,players,index,terrain,point,trials,results,wins}
  })
}
export function setup(n){
  const db=design(n)
  const plan={revision,n,engine:environment(),source:db.key,intent:frozen().seal.key,arms}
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
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n}))
    const jobs=db.tasks.filter(t=>t.players>=3).map(t=>({t,key,dir,verify}))
    const rows=await batch(url,tag,jobs,null,threads)
    const active=rows.filter(t=>t.point)
    const trials=active.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),n,played:trials.length,play:report(rows,['base',...arms]),
      active:active.length,changed:active.filter(t=>t.results.shield.hash!==t.results.base.hash).length,
      attack:active.filter(t=>t.point.proposal.kind==='attack').length,
      repairs:trials.reduce((s,t)=>s+t.repairs,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({n,arms:summary.play.all.arms,changed:summary.changed,active:summary.active,repairs:summary.repairs}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.TRUCE_WORKERS||3))
