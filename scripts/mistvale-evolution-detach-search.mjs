// Complete training forks. Learn which handler to try first only after
// closing every seat for a terrain. No deployment controller reads a key.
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
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {source,pool} from './mistvale-evolution-detach-sweep.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'

const folder=join(root,'training/mistvale/evolution')
const sweep=join(folder,'detach/sweep/c502e7d113837811a7a3dd9db5429a4d620e3eb1d76235e0a534ff5af33b67a8')
const revision=version([import.meta.url,...['detach-sweep','detach-rotate','detach-policy','detach-lanes',
  'detach-split','relief-public','relief-muster','relief-axis','relief-budget','relief-mask','maneuver-policy',
  'maneuver-stage','pressure-hold','sentry-atlas','outrider-wing','outrider-column','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='detach-search/'+revision,url=new URL(import.meta.url)
const id=t=>t.i+'/'+t.seat
const get=(d,k)=>read(join(d,k+'.json'))
function simulate(M,src,model,axis,mode){
  const log=[],repairs=[],fire=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    const base=mode==='staged'?staged(M,team,model,'both'):rotate(M,team,model,axis,log,mode!=='rotate')
    const start=mode==='rotate'?base:finish(M,team,base,t=>fire.push(t))
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,log,repairs,fire}
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const M=runtime(),readSource=input(),model=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,mode,axis,key,dir,verify,prefix})=>{
    const src=readSource(t),{proof,env}=src
    assert.deepEqual([proof.row.terrain,proof.row.config.victory,proof.row.seat],[t.terrain,'leaders',t.seat])
    const request=digest([key,axis,mode,proof,env.config.policy])
    const file=join(dir,axis,id(t).replace('/','-')+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,model,axis,mode)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:stamp,game,link}=packed(file),{data,log,fire}=game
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
    return {id:id(t),players:t.players,terrain:t.terrain,axis,mode,score,win,link,hold,fire,
      cap:proof.row.config.townLimits?.actions??0,repairs:game.repairs.length,
      defense:hold.reduce((n,t)=>n+t.fighters.length+Number(!!t.guard),0),
      rally:data.events.filter(t=>['rally','reserve-rally'].includes(t.stage)&&hold.some(h=>h.round===t.round)).length}
  })
}
export function design(mode){
  const {meta,rows}=source(),byId=new Map(rows.map(t=>[id(t),t])),prior=get(sweep,'summary')
  const controls=get(sweep,'rows'),sourcePlan=get(sweep,'plan')
  assert.equal(prior.key,digest(sourcePlan))
  assert.equal(prior.hash,digest(controls))
  const jobs=[]
  if(mode==='rotate'){
    for(const t of controls.filter(t=>t.mode==='wait'&&t.hold.length)){
      const file=join(sweep,t.axis,'wait',t.id.replace('/','-')+'.json.gz')
      const {request,game}=packed(file)
      assert.equal(t.link,digest([request,game]))
      const job=byId.get(t.id),round=t.hold[0].round
      const n=game.data.trace.findIndex(([k,r])=>k===job.seat&&r===round)
      assert.ok(n>=0)
      jobs.push({t:job,axis:t.axis,mode,prefix:{round,hash:digest(game.data.trace.slice(0,n))}})
    }
  }else{
    assert.ok(['pressure','flank','staged'].includes(mode))
    const readSource=input()
    for(const t of rows){
      if(t.score.win||prior.saved.includes(id(t))||readSource(t).proof.row.config.victory!=='leaders')continue
      jobs.push({t,axis:mode,mode:mode==='staged'?'staged':'rotate-fire'})
    }
    jobs.sort((a,b)=>a.t.score.actions-b.t.score.actions)
  }
  const plan={revision,mode,anchor:digest(meta),sweep:digest(prior),jobs:jobs.map(t=>[id(t.t),t.axis,t.prefix??null])}
  const key=digest(plan),dir=join(folder,'detach/search',key)
  return {key,dir,plan,jobs,controls,sourcePlan,byId}
}
export async function run(mode,verify,threads){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,jobs,controls,sourcePlan,byId}=design(mode)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const comparisons={}
    if(mode==='rotate')for(const axis of ['flank','pressure']){
      const before=sourcePlan.cases.filter(t=>t.axis===axis).map(t=>
        controls.find(u=>u.axis===axis&&u.id===t.id&&u.mode==='wait')??t)
      const after=before.map(t=>rows.find(u=>u.axis===axis&&u.id===t.id)??t)
      comparisons[axis]={before:pool(before),after:pool(after),
        gained:after.filter((t,j)=>t.score.win&&!before[j].score.win).map(t=>t.id),
        lost:after.filter((t,j)=>!t.score.win&&before[j].score.win).map(t=>t.id)}
    }
    const saved=[...new Set(rows.filter(a=>a.win&&!byId.get(a.id).score.win).map(a=>a.id))]
    const summary={key,hash:digest(rows),mode,...pool(rows),saved,comparisons,
      reassigned:rows.filter(t=>t.hold.some(h=>h.switches?.length)).length,fire:rows.filter(t=>t.fire.length).length}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv[2],process.argv.includes('--verify'),Number(process.env.DETACH_WORKERS||2))
