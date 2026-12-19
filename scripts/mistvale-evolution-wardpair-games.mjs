// Same seat, original combat stream, fresh opponent decisions. The three
// alternatives branch only when the same pair is available to all of them.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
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
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {bastion,variants} from './mistvale-evolution-wardpair-policy.mjs'

export const home=join(root,'training/mistvale/evolution/wardpair')
export const revision=version([import.meta.url,...['wardpair-policy','detach-lanes','detach-policy','pivot-source',
  'relief-mask','contact-field','pressure-hold','maneuver-stage','maneuver-intent','maneuver-policy',
  'rendezvous-play','march-field','rendezvous-sight','beacon-orders','sentry-atlas','campaign-stats',
  'council-games','known-forts','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const url=new URL(import.meta.url),tag='wardpair/'+revision
export function simulate(M,proof,policy,intent,arm){
  const log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,policy)
    return checked(M,team,bastion(M,team,intent,arm,log),r=>repairs.push(r))
  })
  return {data,log,repairs}
}
export function check(t,old,game){
  const {log,data}=game
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  const first=log[0]
  if(!first){assert.equal(data.hash,old.hash);return null}
  const cut=old.trace.findIndex(([seat,r])=>seat===t.seat&&r===first.round)
  assert.ok(cut>=0)
  assert.deepEqual(old.trace.slice(0,cut),data.trace.slice(0,cut))
  const events=data.events.filter(e=>e.stage==='bastion')
  for(const e of events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  assert.deepEqual(events.map(t=>t.action),log.flatMap(t=>t.sent))
  return {round:first.round,offset:cut,pair:first.pair,lanes:first.lanes}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,t,verify})=>{
    const src=fetch(t),{proof,env}=src
    const old=baseline(t,src).data
    const results={base:t.source},trials={},wins=[]
    let point
    for(const arm of variants){
      if(arm!=='pair'&&!point){results[arm]=t.source;continue}
      const request=digest([key,t,proof,env.config.policy,arm])
      const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
      const play=()=>simulate(M,proof,env.config.policy,intent,arm)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=play()
        check(t,old,game)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {game,link,request:q}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([q,game]))
      const p=check(t,old,game)
      if(arm==='pair')point=p
      else assert.deepEqual(p,point)
      const score=terminal(game.data,t.seat)
      results[arm]=score
      if(verify&&(score.win!==t.source.win||game.repairs.length))assert.deepEqual(play(),game)
      if(score.win&&score.hash!==t.source.hash)wins.push(evidence(t,proof,'wardpair-'+arm,file,link,game.data,score))
      trials[arm]={link,windows:game.log.length,repairs:game.repairs.length,
        moves:game.log.flatMap(t=>t.sent).length,interrupts:game.log.filter(t=>t.break).length,
        cover:game.log.map(t=>t.plan.path[0].cover),orders:game.log.map(t=>t.sent.map(a=>a.id))}
    }
    const {index,i,seat,players,terrain}=t
    return {index,i,seat,players,terrain,point,results,trials,wins}
  })
}
export function stats(rows){
  const play=report(rows,['base','release','short','pair'])
  const group=rows.filter(t=>t.point),trials=rows.flatMap(t=>Object.values(t.trials))
  return {play,active:group.length,n:rows.length,played:trials.length,repairs:trials.reduce((v,t)=>v+t.repairs,0),
    gained:rows.filter(t=>!t.results.base.win&&t.wins.length).map(t=>[t.i,t.seat,t.wins.map(w=>w.arm)]),
    backFirst:group.filter(t=>t.trials.pair.orders[0][0]===t.point.pair.back&&t.trials.pair.orders[0].length===2).length,
    changed:rows.filter(t=>t.results.pair.hash!==t.results.short.hash).length}
}
export function setup(n){
  const entry=design(n)
  const plan={revision,engine:environment(),n,source:entry.key,intent:frozen().seal.key,variants}
  const key=digest(plan),dir=join(home,'games',key)
  return {key,dir,plan,tasks:entry.tasks}
}
export function book(n){
  const o=setup(n),rows=get(o.dir,'rows'),summary=get(o.dir,'summary')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  return {...o,rows,summary}
}
export async function run(n,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,tasks,plan}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n}))
    const rows=await batch(url,tag,tasks.map(t=>({t,key,dir,verify})),null,threads)
    const summary={key,hash:digest(rows),...stats(rows)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    const {play,...other}=summary
    console.log(JSON.stringify({...other,arms:play.all.arms,pair:play.all.pairs.pairVsBase}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.WARD_WORKERS||3))
