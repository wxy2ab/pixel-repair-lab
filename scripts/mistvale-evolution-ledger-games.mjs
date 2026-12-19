import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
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
import {eligible,offer,ledger,names} from './mistvale-evolution-ledger-play.mjs'

export const home=join(root,'training/mistvale/evolution/ledger')
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['ledger-play','truce-play','truce-games',
  'rendezvous-play','beacon-orders','fork-play','pivot-source','council-games','sentry-atlas',
  'campaign-stats','maneuver-intent-fit','known-forts','adaptive-driver','maneuver-stage','detach-policy']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger/'+revision
export function locate(M,src,old){
  const {seat,config}=src.proof.row,g=open(config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,old.combat)
    for(const [offset,[k,r,a]] of old.trace.entries()){
      assert.equal(k,g.side);assert.equal(r,g.s.round)
      if(k===seat&&eligible(r,a)){
        const v=g.view()
        v.config.seed=0
        const proposal=offer(M,v,a)
        if(proposal)return {offset,round:r,proposal}
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),old.result)
    return null
  }finally{g.dispose()}
}
export function simulate(M,src,intent,decide){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,ledger(M,team,intent,decide,e=>log.push(e)),r=>repairs.push(r))
  })
  return {data,log,repairs}
}
export function validate(t,old,point,mode,game){
  const {data,log}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  const events=data.events.filter(e=>e.stage==='ledger')
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  if(!point||mode==='base'){
    assert.deepEqual(events,[])
    assert.deepEqual(data.trace,old.trace)
  }else{
    const {round,proposal,offset}=point
    assert.deepEqual(log,[{round,proposal,mode}])
    assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
    assert.deepEqual(old.trace[offset],[t.seat,round,proposal.original.action])
    assert.equal(events.length,1)
    assert.equal(events[0].offset,offset)
    assert.equal(events[0].reason,mode)
    assert.deepEqual(data.trace[offset].slice(0,2),[t.seat,round])
    if(mode!=='save'){
      assert.deepEqual(events[0].action,proposal.choices[mode].action)
      assert.notDeepEqual(events[0].action,proposal.original.action)
    }
  }
  return terminal(data,t.seat)
}
export function continuation(data,t,p){
  const own=data.trace.slice(p.offset).filter(([k,r])=>k===t.seat&&r===p.round).map(e=>e[2])
  const counts={}
  for(const a of own)counts[a.op??a.kind]=(counts[a.op??a.kind]??0)+1
  const previous=p.proposal.original.action
  const repeated=own.some(a=>a.kind===previous.kind&&(a.kind==='recruit'?a.type===previous.type:a.hero===previous.hero))
  return {first:own[0],counts,repeated}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const point=locate(M,src,old)
    const {i,index,seat,players,terrain}=t
    const results={base:t.source},wins=[],trials={},turn={}
    if(point)turn.base=continuation(old,t,point)
    for(const mode of names){
      if(!point?.proposal.choices[mode]){results[mode]=t.source;continue}
      const file=join(dir,mode,i+'-'+seat+'.json.gz')
      const request=digest([key,t,src.proof,src.env.config.policy,mode,point])
      const replay=()=>simulate(M,src,intent,()=>mode)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=replay()
        validate(t,old,point,mode,game)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:q,link,game}=packed(file)
      assert.equal(request,q)
      assert.equal(link,digest([request,game]))
      const result=validate(t,old,point,mode,game)
      if(verify&&(result.win!==t.source.win||game.repairs.length))assert.deepEqual(replay(),game)
      if(result.win&&result.hash!==t.source.hash)
        wins.push(evidence(t,src.proof,'ledger-'+mode,file,link,game.data,result))
      trials[mode]={link,repairs:game.repairs.length}
      results[mode]=result
      turn[mode]=continuation(game.data,t,point)
    }
    return {i,index,seat,players,terrain,point,results,turn,trials,wins}
  })
}
export function setup(n){
  const db=design(n),plan={revision,engine:environment(),n,source:db.key,intent:frozen().seal.key,names}
  const key=digest(plan),dir=join(home,'games',key)
  return {db,plan,key,dir}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(o.plan,get(o.dir,'plan'))
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(t=>[t.i,t.seat,t.results.base]),o.db.tasks.map(t=>[t.i,t.seat,t.source]))
  return {...o,rows,summary}
}
export async function run(n,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {db,plan,key,dir}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=db.tasks.map(t=>({t,dir,key,verify}))
    console.log(JSON.stringify({n,key}))
    const rows=await batch(url,tag,jobs,null,threads)
    const trials=rows.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),n,trials:trials.length,repairs:trials.reduce((s,t)=>s+t.repairs,0),
      play:report(rows,['base',...names])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({n,repairs:summary.repairs,trials:summary.trials,arms:summary.play.all.arms}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.LEDGER_WORKERS||3))
