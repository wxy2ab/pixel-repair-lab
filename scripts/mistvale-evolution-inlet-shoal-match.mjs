// Frozen, all-seat development match. No retry or outcome-conditioned routing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {queue} from './mistvale-evolution-inlet-shoal-panel.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {purse,pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-shoal-match.mjs')])
const tag='inlet-shoal-match/'+revision
const panel='0a8f527560654ef47209479912f8e001dae261a445e4c9ed7332f20472e29b16'
const release='99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba'
const names=['base','purse','shoal']
const eq=assert.deepEqual
export function assign(weights,map){
  return map.seats.map(seat=>{
    const c=scene(map.config,seat)
    return {base:'base',purse:purse(weights,c),shoal:pick(weights,c)}
  })
}
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key:id,maps}=queue(),weights=parameters()
  eq([id,digest(weights),maps.length],[panel,release,360])
  validate(maps,'dev')
  const routes=maps.map(m=>assign(weights,m))
  const config={revision,panel,release,engine:environment(),opponent,split:'dev',names,maps,routes,weights,
    primary:'Shoal vs V13.12 and Purse, full pooled panel with all physical seats. Timeout counts as no win.',
    other:'By player count, town restrictions, and victory condition. No retry, no early result, no training.'}
  const key=digest(config)
  return {dir:join(home,'shoal-match',key),key,config}
}
function play(M,mask,config,job){
  const {dir,key,j,verify,again}=job,map=config.maps[j],g=domain(map.config),w=config.weights
  eq(config.routes[j],assign(w,map))
  const base=runOne(M,mask,map,null,'base',dir,key,null,verify,again)
  const rows=map.seats.map(seat=>{
    const routes=config.routes[j][seat],results={},links={},data=new Map([['base',base]])
    for(const a of new Set(Object.values(routes))){
      if(a==='base')continue
      const driver=actor(g,a,{player:w.player,model:w.selector})
      data.set(a,runOne(M,mask,map,seat,a,dir,key,driver,verify,again))
    }
    const combat=base.one.data.combat
    for(const k of names){
      const {one,link}=data.get(routes[k])
      eq(one.data.combat,combat)
      for(const {offset,round,action} of one.orders[seat])eq(one.data.trace[offset],[seat,round,action])
      links[k]=link
      results[k]=terminal(one.data,seat)
    }
    return {i:map.i,index:map.index,seat,group:g,players:map.players,combat,routes,links,results}
  })
  save(dir,'done-'+j,{key,j,hash:digest(rows)},verify)
  return rows
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let config
  batch(url,tag,null,job=>{
    if(!config){
      config=get(job.dir,'plan')
      eq([digest(config),config.revision,config.split,digest(config.weights)],[job.key,revision,'dev',release])
    }
    return play(M,mask,config,job)
  })
}
export function summarize(all,config){
  const paid=new Set(),rows=all.flat()
  eq(all.length,config.maps.length)
  for(const [j,rs] of all.entries()){
    const m=config.maps[j]
    eq(rs.map(t=>[t.i,t.players,t.seat,t.group,t.routes]),
      m.seats.map(s=>[m.i,m.players,s,domain(m.config),config.routes[j][s]]))
    for(const t of rs){
      eq([t.combat,t.links.base],[rs[0].combat,rs[0].links.base])
      const seen=new Map()
      for(const k of names){
        const arm=t.routes[k],link=t.links[k]
        if(seen.has(arm))eq(seen.get(arm),[link,t.results[k]])
        else if(arm!=='base'||!t.seat){
          assert.ok(link&&!paid.has(link));paid.add(link)
        }
        seen.set(arm,[link,t.results[k]])
      }
    }
  }
  const by=j=>Object.fromEntries([...Map.groupBy(rows,t=>t.group.split('/')[j])].map(([k,v])=>[k,report(v,names)]))
  return {hash:digest(rows),physicalGames:paid.size,...report(rows,names),town:by(1),goal:by(0)}
}
export async function evaluate(mode){
  const {dir,key,config}=setup(),again=mode==='rerun',verify=again||mode==='verify'
  assert.ok(verify||['run','status'].includes(mode))
  const completed=config.maps.filter((_,j)=>existsSync(join(dir,'done-'+j+'.json'))).length
  console.log(JSON.stringify({key,completed,maps:config.maps.length}))
  if(mode==='status'){
    save(dir,'plan',config,true)
    if(existsSync(join(dir,'summary.json'))){
      const s=get(dir,'summary')
      eq([s.key,s.hash],[key,digest(get(dir,'rows'))])
      console.log(JSON.stringify({all:s.all,byPlayers:s.byPlayers}))
    }
    return
  }
  const releaseLock=lock(dir)
  try{
    save(dir,'plan',config,verify)
    const jobs=config.maps.map((m,j)=>({dir,key,j,verify,again}))
    // Preserve map order in the report. Each worker checks precommitted assignments.
    const all=await batch(url,tag,jobs,null,Number(process.env.SHOAL_THREADS||3))
    const summary={key,...summarize(all,config)}
    save(dir,'rows',all.flat(),verify);save(dir,'summary',summary,verify)
    console.log(JSON.stringify({physical:summary.physicalGames,all:summary.all,byPlayers:summary.byPlayers}))
  }finally{releaseLock()}
}
if(import.meta.main&&isMainThread)await evaluate(process.argv[2]?.replace(/^--/,'')??'run')
