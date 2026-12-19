// Isolated train-only ablation of the FFA config alias in enemy forecasts.
// Native staged + finish, fresh rival turns, no change to the order engine.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

export const home=join(root,'training/mistvale/evolution/wardpair/enemy')
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs',
  '../games/mistvale/v9-command.js',...['detach-cycle','detach-policy','detach-lanes','pivot-source',
  'relief-mask','contact-field','maneuver-stage','maneuver-intent','maneuver-policy','rendezvous-play',
  'beacon-orders','sentry-atlas','campaign-stats','council-games','known-forts','runtime','fork-play']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='wardpair-enemy/'+revision,url=new URL(import.meta.url)

// v9-command calls its closed-over M.moves. Intercept it only for this
// synchronous policy call, never while applying an order or planning a rival.
export function project(M,live,work,observe=()=>{}){
  if(live.side!==0||live.fog||live.config?.fog!=='off'||!live.ffaId)throw Error('Requires a clear active FFA view')
  const moves=M.moves
  M.moves=function(s,id,...args){
    if(s.side>0&&!s.fog&&s.ffaId===live.ffaId&&s.config===live.config){
      const unit=s.units.find(u=>u.id===id)
      if(unit?.side===s.side){
        const config=Object.defineProperties({},Object.getOwnPropertyDescriptors(s.config))
        const view=Object.create(s,{config:{value:config,enumerable:true}})
        const cells=moves.call(this,view,id,...args)
        observe({round:live.round,side:s.side,id,mp:unit.mp,reachable:cells.length})
        return cells
      }
    }
    return moves.call(this,s,id,...args)
  }
  try{return work()}finally{M.moves=moves}
}
function simulate(M,{proof,env},intent){
  const log=[],salvo=[],repairs=[],forecasts=[]
  let own=0
  const note=e=>forecasts.push({own,...e})
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=staged(masked(M),team,intent,'both')
    const play=checked(M,team,finish(M,team,start,t=>salvo.push(t)),t=>repairs.push(t))
    return v=>{
      const driver=project(M,v,()=>play(v),note)
      return {next(s=v){
        const a=project(M,s,()=>driver.next(s),note)
        own++
        return a
      }}
    }
  })
  return {data,log,salvo,repairs,forecasts}
}
export function difference(base,test,seat,forecasts){
  assert.equal(test.terrain,base.terrain)
  assert.equal(test.combat,base.combat)
  if(test.hash===base.hash){
    assert.deepEqual(test.trace,base.trace)
    assert.deepEqual(test.result,base.result)
    return null
  }
  const offset=test.trace.findIndex((a,i)=>JSON.stringify(a)!==JSON.stringify(base.trace[i]))
  assert.ok(offset>=0&&base.trace[offset])
  const [k,round,action]=test.trace[offset]
  assert.equal(k,seat)
  assert.deepEqual(base.trace[offset].slice(0,2),[seat,round])
  const before=test.trace.slice(0,offset)
  assert.deepEqual(before,base.trace.slice(0,offset))
  const own=before.filter(([s])=>s===seat).length
  assert.ok(forecasts.length&&forecasts[0].own<=own,'Different before any forecast')
  return {offset,own,round,prefix:digest(before),original:base.trace[offset][2],action}
}
export function setup(){
  const get=input(),sources=[33,34].map(n=>design(n,'staged'))
  const tasks=sources.flatMap(src=>src.tasks.filter(t=>{
    const {row}=get(t).proof
    assert.deepEqual([row.split,row.rival,row.config.victory,row.terrain],['search','v1312','leaders',t.terrain])
    return row.config.fog==='off'
  }))
  for(const index of [33,34])assert.equal(tasks.filter(t=>t.index===index).length,18)
  assert.equal(new Set(tasks.map(t=>t.terrain)).size,12)
  assert.equal(new Set(tasks.map(t=>t.i)).size,12)
  for(const group of Map.groupBy(tasks,t=>t.terrain).values()){
    assert.ok(group.every(t=>t.i===group[0].i&&t.players===group[0].players))
    assert.deepEqual(group.map(t=>t.seat).sort(),Array.from({length:group[0].players},(_,i)=>i))
  }
  const plan={revision,engine:environment(),intent:frozen().seal.key,sources:sources.map(t=>t.key),
    filter:'search / 33,34 / leaders / fog off / all seats',tasks}
  const key=digest(plan)
  return {plan,key,tasks,dir:join(home,key)}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),get=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({key,dir,t,verify,repeat})=>{
    const src=get(t),{proof,env}=src,{i,index,seat,players,terrain}=t
    assert.equal(proof.row.config.fog,'off')
    const old=baseline(t,src).data
    const request=digest([key,t,proof,env.config.policy])
    const file=join(dir,'games',i+'-'+seat+'.json.gz')
    const play=()=>simulate(M,src,intent)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([q,game]))
    const {data,forecasts,repairs}=game,score=terminal(data,seat)
    const change=difference(old,data,seat,forecasts)
    if(repeat)assert.deepEqual(play(),game)
    const win=score.win?evidence(t,proof,'wardpair-enemy',file,link,data,score):null
    return {index,i,players,seat,terrain,link,original:t.link,results:{staged:t.source,enemy:score},
      forecasts:forecasts.length,reachable:forecasts.filter(t=>t.reachable>0).length,
      repairs:repairs.length,change,win}
  })
}
function stats(rows){
  const play=report(rows,['staged','enemy'])
  const ids=fn=>rows.filter(t=>fn(t.results.staged.win,t.results.enemy.win)).map(t=>t.i+'/'+t.seat)
  return {play,queried:rows.filter(t=>t.forecasts).length,
    reachable:rows.filter(t=>t.reachable).length,repairs:rows.reduce((n,t)=>n+t.repairs,0),
    gained:ids((a,b)=>!a&&b),lost:ids((a,b)=>a&&!b)}
}
export async function run({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan,tasks}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,dir,threads,seats:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({key,dir,t,verify,repeat})),null,threads)
    const summary={key,hash:digest(rows),...stats(rows),byBatch:Object.fromEntries([33,34].map(n=>
      [n,stats(rows.filter(t=>t.index===n))]))}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({hash:summary.hash,...summary.play.all,gained:summary.gained,lost:summary.lost,
      queried:summary.queried,reachable:summary.reachable,repairs:summary.repairs}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run({threads:Number(process.env.ENEMY_WORKERS??3),
  verify:process.argv.includes('--verify')||process.argv.includes('--repeat'),repeat:process.argv.includes('--repeat')})
