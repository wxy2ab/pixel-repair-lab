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
import {queue} from './mistvale-evolution-inlet-harbor-pair-panel.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {first as board} from './mistvale-evolution-inlet-shoal-board.mjs'
import {first as field} from './mistvale-evolution-inlet-harbor-field.mjs'
import {root as flow} from './mistvale-evolution-inlet-harbor-pair-flow.mjs'
import {locked} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
import {segment} from './mistvale-evolution-inlet-harbor-pair-loop.mjs'
import {chance,select} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {neutral} from './mistvale-evolution-inlet-harbor-pair-train.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-harbor-pair-fresh.mjs')])
const tag='inlet-harbor-pair-fresh/'+revision
const panel='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const release='99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba'
const names=['base','shoal','rolling','auto']
const eq=assert.deepEqual
const ticketHash='d1908801c87cef9038260a8d75450715750678f75cf99d0e9a7d13fc04b8eb15'
function stripped({names,baseline,groups}){
  return {names,baseline,groups:Object.fromEntries(Object.entries(groups).map(([f,{live,arms}])=>[f,{live,arms}]))}
}
export function freeze(){
  const ticket=get(flow,'ticket-8'),dir=join(flow,'block-8'),state=get(dir,'state'),tag=get(dir,'tag')
  eq(tag,{phase:'forward',ticket:ticketHash})
  eq([digest(ticket),ticket.model,ticket.b,ticket.last,ticket.records],[ticketHash,digest(state),8,6,3564])
  eq(state.gates,ticket.gates)
  const gates=Object.fromEntries(Object.entries(state.gates).map(([k,v])=>[k,v.player]))
  const bundle=locked()
  eq(digest(bundle),get(flow,'plan').model)
  const model={gates,rules:stripped(bundle.models.rules.value),rolling:stripped(state.model)}
  assert.doesNotMatch(JSON.stringify(model),/"(?:search|results|trace|reference|seed|winner)":/)
  return model
}
// Only these four experts were actually selected by the committed ticket.
export function assign(weights,model,c,x,m){
  const shoal=pick(weights,c)
  if(!x||!m){
    eq([x,m],[null,null])
    // There is no pre-command view for a side eliminated before acting.
    return {base:'base',shoal:'base',rolling:'base',auto:'base'}
  }
  const pred=chance(model.rolling,c,x,m),rolling=select(pred,shoal,neutral)
  const expert=model.gates[segment(c)]
  assert.ok(['shoal','rolling','veto','rules'].includes(expert))
  const auto=expert==='rules'?select(chance(model.rules,c,x,m),shoal,neutral):
    expert==='veto'?select(pred,shoal,{mode:'veto',margin:.025,risk:0,cost:.5}):
    expert==='rolling'?rolling:shoal
  return {base:'base',shoal,rolling,auto}
}
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const model=freeze(),weights=parameters(),{key:id,maps}=queue()
  eq([id,digest(weights),maps.length],[panel,release,360])
  validate(maps,'dev')
  const config={revision,panel,release,engine:environment(),opponent,split:'dev',names,maps,weights,model,ticketHash,neutral,
    primary:'Rolling vs Shoal. All physical seats on 360 new maps. Timeout counts as no win. Map-cluster bootstrap.',
    other:'Rolling vs V13.12, segmented auto, player count, town, objective. No retry, no early results, no training.'}
  const key=digest(config)
  return {dir:join(home,'harbor-pair-fresh',key),key,config}
}
function play(M,mask,config,job){
  const {dir,key,j,verify,again}=job,map=config.maps[j],g=domain(map.config),w=config.weights
  if(!verify&&existsSync(join(dir,'STOP')))return null
  const base=runOne(M,mask,map,null,'base',dir,key,null,verify,again)
  const a=board(M,mask,map,base.one.data),b=field(M,mask,map,base.one.data)
  const selection=map.seats.map(seat=>{
    const left=a.get(seat),right=b.get(seat),offset=left?.offset??null,prefix=left?.prefix??null
    eq([offset,prefix],[right?.offset??null,right?.prefix??null])
    const x=left?.x??null,m=right?.x??null
    const routes=assign(w,config.model,scene(map.config,seat),x,m)
    return {seat,routes,offset,prefix,view:digest([x,m])}
  })
  save(dir,'choice-'+j,{key,j,selection},verify)
  const rows=selection.map(({seat,routes,offset,prefix,view})=>{
    const results={},links={},data=new Map([['base',base]])
    for(const a of new Set(Object.values(routes))){
      if(a==='base')continue
      const driver=actor(g,a,{player:w.player,model:w.selector})
      data.set(a,runOne(M,mask,map,seat,a,dir,key,driver,verify,again))
    }
    const combat=base.one.data.combat
    for(const k of names){
      const {one,link}=data.get(routes[k])
      eq(one.data.combat,combat)
      if(offset===null)eq(routes[k],'base')
      else eq(digest(one.data.trace.slice(0,offset)),prefix)
      for(const {offset,round,action} of one.orders[seat])eq(one.data.trace[offset],[seat,round,action])
      links[k]=link
      results[k]=terminal(one.data,seat)
    }
    return {i:map.i,index:map.index,seat,group:g,players:map.players,combat,routes,links,results,offset,prefix,view}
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
    eq(rs.map(t=>[t.i,t.players,t.seat,t.group,Object.keys(t.routes)]),
      m.seats.map(s=>[m.i,m.players,s,domain(m.config),names]))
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
    const all=await batch(url,tag,jobs,null,Number(process.env.HARBOR_THREADS||2))
    if(all.includes(null))return
    eq(all.flat().length,1080)
    const summary={key,...summarize(all,config)}
    save(dir,'rows',all.flat(),verify);save(dir,'summary',summary,verify)
    console.log(JSON.stringify({physical:summary.physicalGames,all:summary.all,byPlayers:summary.byPlayers}))
  }finally{releaseLock()}
}
if(import.meta.main&&isMainThread)await evaluate(process.argv[2]?.replace(/^--/,'')??'run')
