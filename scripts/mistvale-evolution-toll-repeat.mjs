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
import {home,id,book,prior} from './mistvale-evolution-toll-games.mjs'
import {route} from './mistvale-evolution-toll-route.mjs'
import {menu,pick} from './mistvale-evolution-toll-sort.mjs'
import {gale} from './mistvale-evolution-ledger-gale.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['toll-games','toll-route','toll-sort','toll-position','ledger-gale',
  'truce-frames','truce-play','outrider-wing','crossfire-policy','contact-field','crossfire-index','pivot-elite',
  'council-games','rendezvous-play','pressure-hold','sentry-atlas','beacon-orders','relief-mask',
  'known-forts','pivot-source','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-recover/'+revision
export function probe(M,src,intent,q){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy),record=e=>log.push(e)
    const act=q.kind==='route'?route(M,team,intent,q,record):
      gale(M,team,intent,q.start,()=>q.kind,record)
    return checked(M,team,act,e=>repairs.push(e))
  })
  return {data,log,repairs}
}
export function inspect(t,old,game,q){
  const {data,log}=game
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const extra=data.events.filter(e=>['toll-route','gale'].includes(e.stage))
  assert.deepEqual(extra.map(e=>e.action),q.kind==='route'?log.map(t=>t.action):log.flatMap(t=>t.steps.map(e=>e.action)))
  assert.ok(extra.every(t=>t.round>=q.start&&t.round<q.start+q.span))
  if(!extra.length)assert.deepEqual(data.trace,old.trace)
  else{
    const pivot=old.trace.findIndex(([seat,r])=>t.seat===seat&&r===extra[0].round)
    assert.equal(extra[0].offset,pivot)
    assert.deepEqual(data.trace.slice(0,pivot),old.trace.slice(0,pivot))
  }
  const offset=data.trace.findIndex((a,j)=>digest(a)!==digest(old.trace[j]??null))
  if(offset>=0)assert.deepEqual(data.trace[offset].slice(0,2),old.trace[offset].slice(0,2))
  return {result:terminal(data,t.seat),edits:extra.length,
    first:offset===-1?null:{offset,round:data.trace[offset][1],before:old.trace[offset][2],after:data.trace[offset][2]}}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,choice,arm})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t,{q}=choice
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm])
    const replay=()=>probe(M,src,intent,q)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      inspect(t,old,game,q)
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,link,request:w}=packed(file)
    assert.equal(request,w)
    assert.equal(link,digest([request,game]))
    const {result:r,edits,first}=inspect(t,old,game,q)
    if(verify&&(r.win||game.repairs.length))assert.deepEqual(replay(),game)
    const wins=r.win?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits}}}
  })
}
export function setup(){
  const old=prior(),base=book('core'),f=frames()
  const plan={revision,engine:environment(),prior:old.key,base:base.key,frames:f.key,intent:frozen().seal.key,
    lossOnly:true,stopAfterDry:3,clock:'public input, offline variants chosen after baseline losses'}
  const key=digest(plan),dir=join(home,'recover',key)
  const positions=new Map(f.rows.map(t=>[id(t),t.frames]))
  const tasks=new Map(base.jobs.map(t=>[id(t.t),t.t]))
  return {dir,key,plan,positions,tasks,initial:add(old.rows,base.rows).merged}
}
export function propose(rows,positions,tasks,history){
  const jobs=[]
  for(const t of rows){
    if(t.wins.length)continue
    const k=id(t),obs=positions.get(k),list=menu(obs,t.players)
    const choice=pick(list,obs,t.players,history,history.filter(t=>t.id===k))
    if(choice)jobs.push({t:tasks.get(k),choice})
  }
  return jobs
}
export async function run(n,verify=false,threads=4){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=12)
  const {dir,key,plan,positions,tasks,initial}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    let rows=initial,dry=0
    const history=[],passes=[]
    for(let j=1;j<=n&&dry<plan.stopAfterDry;j++){
      const jobs=propose(rows,positions,tasks,history)
      if(!jobs.length)break
      const arm='toll-'+j,path=join(dir,arm)
      const stage={key,j,history:digest(history),choices:jobs.map(({t,choice})=>[id(t),choice])}
      write(path,'plan',stage,verify)
      console.log(JSON.stringify({key,j,count:jobs.length}))
      const trial=await batch(url,tag,jobs.map(t=>({...t,key:digest(stage),dir,arm,verify})),null,threads)
      const {merged,added}=add(rows,trial)
      rows=merged
      const feedback=trial.map(t=>{
        const {choice,edits,first}=t.trials[arm],r=t.results[arm]
        return {id:id(t),...choice,edits,first,win:r.win,actions:r.actions,hash:r.hash}
      })
      history.push(...feedback)
      const summary={key:digest(stage),hash:digest(trial),n:jobs.length,added,all:totals(rows),
        actions:feedback.reduce((s,t)=>s+t.actions,0),changed:feedback.filter(t=>t.first).length,
        repairs:trial.reduce((s,t)=>s+t.trials[arm].repairs,0)}
      passes.push(summary)
      for(const [k,v] of Object.entries({trial,summary}))write(path,k,v,verify)
      console.log(JSON.stringify(summary))
      dry=added.length?0:dry+1
    }
    const summary={key,passes,hash:digest(rows),history:digest(history),all:totals(rows),
      stop:dry>=plan.stopAfterDry?'dry':passes.length<n?'exhausted':'budget'}
    const path=join(dir,'through-'+n)
    for(const [k,v] of Object.entries({rows,history,summary}))write(path,k,v,verify)
    return {dir:path,rows,history,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]),process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||4))
