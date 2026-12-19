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
import {home} from './mistvale-evolution-ledger-games.mjs'
import {union,id} from './mistvale-evolution-ledger-union.mjs'
import {watch} from './mistvale-evolution-ledger-watch.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['ledger-union','ledger-team','ledger-gale','ledger-watch',
  'truce-frames','adapt-situation','adapt-play','truce-play','council-games','rendezvous-play',
  'detach-policy','pressure-hold','sentry-atlas','campaign-stats','beacon-orders','relief-mask',
  'known-forts','pivot-source','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-field/'+revision
function field(M,src,intent){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,watch(M,team,intent,e=>log.push(e)),e=>repairs.push(e))
  })
  return {data,log,repairs}
}
function check(t,old,game){
  const {data,log}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const seen=new Set()
  for(const {p,mode,guard,attack} of log){
    const r=p.round
    assert.equal(p.players,t.players)
    assert.ok(!seen.has(r));seen.add(r)
    const actions=data.trace.filter(([seat,round])=>seat===t.seat&&round===r)
    assert.ok(actions.length)
    if(mode==='guard'){
      assert.deepEqual(actions[0][2],guard.action)
      assert.ok(guard.after.defense>guard.before.defense)
    }
    if(mode==='bank')assert.ok(!actions.some(([,,a])=>['recruit','hireHero'].includes(a.kind)))
    if(mode==='focus'||mode==='split'){
      assert.equal(attack.mode,mode)
      assert.deepEqual(attack.steps.map(t=>t.action),actions.slice(0,attack.steps.length).map(a=>a[2]))
    }
  }
  if(log.length&&!log.some(t=>!['base','finish'].includes(t.mode)))assert.deepEqual(data.trace,old.trace)
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t
    const file=join(dir,'watch',i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy])
    const replay=()=>field(M,src,intent)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      check(t,old,game)
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,link,request:q}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,game]))
    const r=check(t,old,game)
    if(verify&&(r.win!==t.source.win||game.repairs.length))assert.deepEqual(replay(),game)
    const wins=r.win&&r.hash!==t.source.hash?[evidence(t,src.proof,'watch',file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,watch:r},wins,
      trials:{watch:{link,repairs:game.repairs.length,log:game.log.map(t=>({round:t.p.round,mode:t.mode,
        change:t.p.change,role:t.guard?.role??null,edge:t.guard?t.guard.after.defense-t.guard.before.defense:null,
        attacks:t.attack?.steps.filter(t=>t.reason==='hit').length??0}))}}}
  })
}
function setup(){
  const db=union(),seats=db.rows.filter(t=>!t.wins.length||t.index>=41)
  const plan={revision,engine:environment(),source:db.source,intent:frozen().seal.key,seats:seats.map(id)}
  const key=digest(plan),dir=join(home,'field',key)
  const tasks=seats.map(r=>db.tasks.get(id(r)))
  return {key,plan,dir,tasks}
}
export function fieldBook(){
  const o=setup(),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(o.key,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),o.plan.seats)
  return {...o,summary,rows}
}
export async function run(verify=false,threads=4){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan,tasks}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,count:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({t,key,dir,verify})),null,threads)
    const trials=rows.map(t=>t.trials.watch),log=trials.flatMap(t=>t.log)
    const modes=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.mode)).map(([k,v])=>[k,v.length]))
    const changes=Object.fromEntries(['intent','redirect','roles','partners'].map(k=>[k,log.filter(t=>t.change[k]).length]))
    const complete=rows.filter(t=>t.index>=41)
    assert.equal(complete.length,108)
    const summary={key,hash:digest(rows),trials:rows.length,turns:log.length,modes,changes,
      repairs:trials.reduce((s,t)=>s+t.repairs,0),play:report(complete,['base','watch'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,modes,changes,repairs:summary.repairs,arms:summary.play.all.arms}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.LEDGER_WORKERS||4))
