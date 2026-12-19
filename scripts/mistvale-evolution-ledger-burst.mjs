import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {gale} from './mistvale-evolution-ledger-gale.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['ledger-games','ledger-gale','truce-play','outrider-wing',
  'detach-lanes','contact-field','rendezvous-play','beacon-orders','pivot-source','known-forts',
  'council-games','sentry-atlas','campaign-stats','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-burst/'+revision
export function simulate(M,src,intent,start,decide){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,gale(M,team,intent,start,decide,e=>log.push(e)),e=>repairs.push(e))
  })
  return {log,repairs,data}
}
export function verifyGame(t,old,start,game){
  const {log,data}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  const extra=data.events.filter(e=>e.stage==='gale')
  assert.deepEqual(extra.map(({offset,...e})=>e),log.flatMap(t=>t.steps))
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  assert.ok(log.length<=1&&extra.every(t=>t.round===start))
  if(!extra.length)assert.deepEqual(data.trace,old.trace)
  else{
    const pivot=old.trace.findIndex(([seat,r])=>t.seat===seat&&r===start)
    assert.equal(extra[0].offset,pivot)
    assert.deepEqual(data.trace.slice(0,pivot),old.trace.slice(0,pivot))
  }
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,start,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,seat,players,terrain}=t
    const trials={},wins=[],results={base:t.source}
    for(const mode of ['focus','split']){
      if(players===2&&mode==='split'){results.split=results.focus;continue}
      const file=join(dir,mode,i+'-'+seat+'.json.gz')
      const request=digest([key,t,src.proof,src.env.config.policy,mode,start])
      const replay=()=>simulate(M,src,intent,start,()=>mode)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=replay()
        verifyGame(t,old,start,game)
        compress(file,{game,request,link:digest([request,game])})
      }
      const {request:q,game,link}=packed(file)
      assert.equal(request,q)
      assert.equal(link,digest([request,game]))
      const r=verifyGame(t,old,start,game)
      if(verify&&(r.win!==t.source.win||game.repairs.length))assert.deepEqual(replay(),game)
      results[mode]=r
      const note=game.log[0]
      trials[mode]={link,repairs:game.repairs.length,p:note?.situation??null,
        steps:note?.steps.map(e=>[e.reason,e.heads??0,e.groups??0,e.side??0])??[]}
      if(mode==='split')assert.deepEqual(trials.split.p,trials.focus.p)
      if(r.win&&r.hash!==t.source.hash)wins.push(evidence(t,src.proof,'gale-'+start+'-'+mode,file,link,game.data,r))
    }
    return {index,i,seat,terrain,players,results,trials,wins}
  })
}
export function setup(start,first,last){
  assert.ok(Number.isInteger(start)&&start>0&&start<30&&first>=33&&last>=first&&last<=42)
  const boards=Array.from({length:last-first+1},(_,j)=>design(first+j))
  const plan={revision,engine:environment(),first,last,start,boards:boards.map(g=>g.key),intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'burst',key)
  return {key,plan,dir,boards}
}
export function burst(start,first=33,last=42){
  const o=setup(start,first,last),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(summary.key,o.key)
  assert.equal(digest(rows),summary.hash)
  return {...o,summary,rows}
}
export async function run(start,first,last,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,boards}=setup(start,first,last)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const fetch=input()
    const tasks=boards.flatMap(g=>g.tasks.filter(t=>!fetch(t).proof.row.config.townLimits?.actions))
    assert.equal(tasks.length,18*boards.length)
    console.log(JSON.stringify({key,n:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({t,dir,key,start,verify})),null,threads)
    const trials=rows.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),trials:trials.length,repairs:trials.reduce((s,t)=>s+t.repairs,0),
      play:report(rows,['base','focus','split'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,repairs:summary.repairs,arms:summary.play.all.arms}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]),Number(process.argv[3]??33),
  Number(process.argv[4]??42),process.argv.includes('--verify'),Number(process.env.GALE_WORKERS||3))
