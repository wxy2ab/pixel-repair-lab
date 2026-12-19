// Reopen only trajectories reaching a contact decision. Matching happens
// outside the live policy. A reused trajectory never crossed its gate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup,load} from './mistvale-evolution-relief-axis-check.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {split} from './mistvale-evolution-detach-split.mjs'

const revision=version([import.meta.url,...['detach-split','relief-public','relief-muster','relief-axis',
  'relief-budget','relief-mask','relief-axis-check','maneuver-policy','maneuver-stage','pressure-hold',
  'sentry-atlas','outrider-wing','outrider-column','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const prior=join(root,'training/mistvale/evolution/relief/archive/03412aced31ffbb1a8c900ca6dac6f24f6851e28cd0b74ddf8b4423216fd4448')
const label=t=>t.i+'/'+t.seat
const tag='detach/'+revision
const url=new URL(import.meta.url)
export function simulate(M,src,model,axis,mode){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,split(M,team,model,mode,log,axis),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function source(){
  const rows=read(join(prior,'rows.json')),meta=read(join(prior,'summary.json'))
  assert.equal(digest(rows),meta.hash)
  assert.equal(digest(read(join(prior,'plan.json'))),meta.key)
  return {rows,meta}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),model=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,mode,axis,key,dir,verify,prefix})=>{
    const id=label(t),src=get(t),{proof,env}=src
    assert.deepEqual([proof.row.terrain,proof.row.config.victory,proof.row.seat],[t.terrain,'leaders',t.seat])
    const request=digest([key,axis,mode,proof,env.config.policy])
    const file=join(dir,axis,mode,id.replace('/','-')+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,model,axis,mode)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:stamp,game,link}=packed(file),{data,log}=game
    assert.equal(request,stamp)
    assert.equal(link,digest([request,game]))
    assert.equal(data.terrain,t.terrain)
    if(prefix){
      const n=data.trace.findIndex(([k,r])=>k===t.seat&&r===prefix.round)
      assert.ok(n>=0)
      assert.equal(digest(data.trace.slice(0,n)),prefix.hash)
    }
    const score=terminal(data,t.seat)
    if(score.win||verify&&prefix)assert.deepEqual(simulate(M,src,model,axis,mode),game)
    const win=score.win?evidence(t,proof,'detach-'+axis+'-'+mode,file,link,data,score):null
    const hold=log.filter(t=>t.hold!=null)
    return {id,axis,mode,score,win,link,hold,repairs:game.repairs.length,
      defense:hold.reduce((n,t)=>n+t.fighters.length+Number(!!t.guard),0),
      rally:data.events.filter(t=>t.stage==='rally'&&hold.some(h=>h.round===t.round)).length}
  })
}
export function pool(xs){
  return {n:xs.length,wins:xs.filter(t=>t.score.win).length,actions:xs.reduce((n,t)=>n+t.score.actions,0),
    hold:xs.filter(t=>t.hold?.length).length,defense:xs.filter(t=>t.defense).length,
    both:xs.filter(t=>t.rally&&t.defense).length,repairs:xs.reduce((n,t)=>n+(t.repairs??0),0)}
}
export async function run(verify=false,other=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{meta,rows}=source(),get=input()
  const cases=[],jobs=[]
  if(!other){
    for(const {id,job} of db.jobs)for(const axis of ['flank','pressure']){
      const {game,report}=load(db,id,axis),trigger=game.log.find(t=>t.contact&&t.order?.launch)
      cases.push({id,axis,score:report.score,round:trigger?.round??null})
      if(!trigger)continue
      const round=trigger.round,n=game.data.trace.findIndex(([k,r])=>k===job.seat&&r===round)
      assert.ok(n>=0)
      for(const mode of ['wait','split'])jobs.push({t:job,axis,mode,prefix:{round,hash:digest(game.data.trace.slice(0,n))}})
    }
  }else{
    for(const t of rows){
      if(t.score.win||db.jobs.some(j=>j.id===label(t)))continue
      const {proof}=get(t)
      if(proof.row.config.victory!=='leaders')continue
      jobs.push({t,axis:'flank',mode:'restore'})
    }
  }
  const plan={revision,source:db.key,anchor:digest(meta),other,cases,jobs:jobs.map(j=>[label(j.t),j.axis,j.mode,j.prefix??null])}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/detach/sweep',key)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n:jobs.length}))
    const results=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const byAxis={}
    for(const axis of ['flank','pressure']){
      const old=cases.filter(t=>t.axis===axis)
      if(!old.length)continue
      const pick=mode=>old.map(t=>results.find(a=>t.id===a.id&&t.axis===a.axis&&mode===a.mode)??t)
      byAxis[axis]={old:pool(old),wait:pool(pick('wait')),split:pool(pick('split'))}
    }
    const saved=[...new Set(results.filter(a=>a.win&&!rows.find(t=>label(t)===a.id).score.win).map(a=>a.id))]
    const summary={key,hash:digest(results),...pool(results),saved,byAxis}
    write(dir,'rows',results,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{unlock()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--other'),Number(process.env.DETACH_WORKERS||3))
