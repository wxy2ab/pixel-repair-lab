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
import {book,home,id} from './mistvale-evolution-toll-games.mjs'
import {back} from './mistvale-evolution-toll-back.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs',...['toll-games','toll-back',
  'toll-driver','toll-position','contact-field','crossfire-policy','truce-play','campaign-stats','pivot-source',
  'council-games','sentry-atlas','known-forts','beacon-orders'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-return/'+revision
export function setup(){
  const a=book('core'),b=book('rest')
  const plan={revision,engine:environment(),a:a.key,b:b.key,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'back',key)
  const rows=[],jobs=[]
  for(const d of [a,b])for(const [j,r] of d.rows.entries()){
    if(r.index<34)continue
    rows.push(r)
    const q=r.trials.toll
    // Until the first actual end-of-turn move the controller is identical.
    if(!q.steps.some(t=>t[1]==='move'))continue
    const file=join(d.dir,'toll',r.i+'-'+r.seat+'.json.gz')
    jobs.push({...d.jobs[j],file,link:q.link})
  }
  assert.equal(rows.length,486)
  return {plan,key,dir,rows,jobs}
}
export function hiring(trace,seat,start){
  return trace.filter(([k,r,a])=>k===seat&&r>=start&&r<start+5&&['hireHero','recruit'].includes(a.kind)).length
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,file,model,link})=>{
    const src=fetch(t),old=baseline(t,src).data,anchor=packed(file)
    assert.equal(link,anchor.link)
    assert.equal(link,digest([anchor.request,anchor.game,anchor.point]))
    const reference=anchor.game.data
    const {i,index,players,terrain,seat}=t
    const path=join(dir,'return',i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,model,link])
    const replay=()=>{
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,back(M,team,intent,model,e=>log.push(e)),e=>repairs.push(e))
      })
      return {log,repairs,data}
    }
    if(!existsSync(path)){
      assert.ok(!verify)
      const game=replay()
      compress(path,{request,game,link:digest([request,game])})
    }
    const {game,request:q,link:stamp}=packed(path)
    assert.equal(request,q)
    assert.equal(stamp,digest([request,game]))
    const {data,log}=game
    assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
    for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    const events=data.events.filter(e=>e.stage==='toll-return')
    assert.deepEqual(events.map(e=>e.action),log.map(t=>t.action))
    const j=events[0]?.offset
    if(!events.length)assert.deepEqual(data.trace,reference.trace)
    else assert.deepEqual(data.trace.slice(0,j),reference.trace.slice(0,j))
    const r=terminal(data,seat),compare=terminal(reference,seat)
    if(verify&&(r.win!==compare.win||r.win!==t.source.win||game.repairs.length))assert.deepEqual(replay(),game)
    const wins=r.win&&r.hash!==compare.hash&&r.hash!==t.source.hash?[evidence(t,src.proof,'return',path,stamp,data,r)]:[]
    const start=events[0]?.round??Infinity
    const buys=[reference,data].map(d=>hiring(d.trace,seat,start))
    return {i,index,players,terrain,seat,results:{base:t.source,toll:compare,back:r},wins,
      trials:{return:{stamp,log,repairs:game.repairs.length,buys}}}
  })
}
export async function run(verify=false,threads=4){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan,rows,jobs}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const trial=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const index=new Map(trial.map(t=>[id(t),t]))
    const complete=rows.map(t=>{
      const a=index.get(id(t))
      if(a)assert.deepEqual(a.results.toll,t.results.toll)
      return a??{...t,results:{...t.results,back:t.results.toll}}
    })
    const events=trial.map(t=>t.trials.return)
    const summary={key,hash:digest(trial),tested:trial.length,returns:events.filter(t=>t.log.length).length,
      times:events.reduce((v,t)=>v+t.log.length,0),buys:[0,1].map(i=>events.reduce((v,t)=>v+t.buys[i],0)),
      repairs:events.reduce((v,t)=>v+t.repairs,0),play:report(complete,['base','toll','back'])}
    write(dir,'trial',trial,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,play:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||4))
