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
import {root} from './mistvale-evolution-jobs.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
export const home=join(root,'training/mistvale/evolution/harbor')
export const id=t=>t.i+'/'+t.seat
export const files=[import.meta.url,'mistvale-v138-ffa.mjs',...['harbor-front','outrider-wing','truce-frames',
  'truce-play','contact-field','crossfire-policy','beacon-orders','campaign-stats','known-forts','pivot-source',
  'sentry-atlas','maneuver-stage','relief-mask','rendezvous-play','council-games','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')]
const url=new URL(import.meta.url),revision=version(files),tag='harbor/'+revision
export function probe(M,src,intent,q,controller=convoy){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,controller(M,team,intent,q,e=>log.push(e)),e=>repairs.push(e))
  })
  return {data,log,repairs}
}
export function inspect(t,old,game,q){
  const {data,log}=game
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const extra=data.events.filter(e=>e.stage==='harbor')
  assert.deepEqual(extra.map(e=>e.action),log.map(e=>e.action))
  assert.ok(extra.every(t=>t.round>=q.start&&t.round<=q.fire+q.span))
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
export function task(M,fetch,intent,controller=convoy){
  return ({t,key,dir,verify,choice,arm})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t,{q}=choice
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm])
    const replay=()=>probe(M,src,intent,q,controller)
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
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits,counts:counts(game.log)}}}
  }
}
const counts=log=>Object.fromEntries([...Map.groupBy(log,e=>e.reason)].map(([k,v])=>[k,v.length]))
if(!isMainThread&&workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(url,tag,null,task(M,input(),frozen().model.x))
}
export const choices={
  forward:{start:1,fire:5,span:2,gate:10,size:3,axis:0},
  surge:{start:2,fire:6,span:2,gate:13,size:2,axis:1}
}
const names=Object.keys(choices)
export function setup(){
  const f=frames(),lookup=new Map(f.rows.map(t=>[id(t),t.frames[0].p]))
  const tasks=Array.from({length:10},(_,j)=>design(j+33)).flatMap(g=>g.tasks)
    .filter(t=>!lookup.get(id(t)).town)
  assert.equal(tasks.length,180)
  const jobs=tasks.flatMap(t=>names.map(arm=>({t,arm,choice:{q:choices[arm]}})))
  const plan={revision,engine:environment(),frames:f.key,locked:digest(jobs),intent:frozen().seal.key,
    split:'reused training, all seats in unlimited towns, fixed pair of live assault schedules'}
  const key=digest(plan),dir=join(home,'attack',key)
  return {key,plan,dir,jobs,lookup}
}
export function book(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.equal(summary.key,g.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),g.jobs.filter(t=>t.arm===names[0]).map(t=>id(t.t)))
  return {...g,summary,rows}
}
export async function run(verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,key,jobs,lookup}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const games=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const rows=[...Map.groupBy(games,id).values()].map(([a,b])=>{
      assert.deepEqual(a.results.base,b.results.base)
      return {...a,results:{...a.results,...b.results},wins:[...a.wins,...b.wins],
        trials:{...a.trials,...b.trials},fog:lookup.get(id(a)).fog}
    })
    const rate=xs=>report(xs,['base',...names])
    const summary={key,hash:digest(rows),repairs:games.reduce((s,t)=>s+Object.values(t.trials)[0].repairs,0),
      play:rate(rows),fog:rate(rows.filter(t=>t.fog)),clear:rate(rows.filter(t=>!t.fog))}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,verify)
    console.log(JSON.stringify({key,repairs:summary.repairs,all:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.HARBOR_WORKERS||3))
