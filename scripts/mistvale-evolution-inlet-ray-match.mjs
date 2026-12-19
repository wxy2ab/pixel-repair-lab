// A single, pre-registered allocation. No dev result goes back into either
// search or a player. Run the complete rotation of every non-identical arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {sweep} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {home as bank,indices} from './mistvale-evolution-inlet-ray-bank.mjs'
import {home as packs,parameters} from './mistvale-evolution-inlet-ray.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-ray-match.mjs')])
const tag='inlet-ray-match/'+revision
const bundle='cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e'
const panel='1f4469836bbe062853b664412d97337b7d26a2a1bb13c72deed203c968f1ec88'
const names=['base','ray','expanded','alternate']
export function assignment(group){
  const ray=group.startsWith('leaders/open/')?'selector':group==='eliminate/open/4'?'raid':'base'
  const expanded=group==='eliminate/limited/2'?'caravan':group==='eliminate/limited/4'?'foundry':ray
  const alternate=expanded==='caravan'?'foundry':expanded==='foundry'?'caravan':ray==='raid'?'needle':
    ray==='selector'&&group!=='leaders/open/2'?'prior':ray
  return {base:'base',ray,expanded,alternate}
}
function driver(group,arm,w){
  if(arm==='selector')return (...p)=>control(...p,w.player,x=>choose(w.selector,x))
  if(arm==='raid')return (...p)=>sweep(...p,w.raid)
  return controller(group,arm,{player:w.player,model:w.selector})
}
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const data=get(bank,'manifest'),receipt=get(join(packs,bundle),'manifest'),weights=parameters()
  const engine=environment()
  assert.deepEqual([digest(data),data.engine,data.indices,data.split],[panel,engine,indices,'dev'])
  assert.deepEqual([digest(receipt),receipt.hash],[bundle,digest(weights)])
  const maps=data.maps.map(m=>({...m,group:domain(m.config),arms:assignment(domain(m.config))}))
  const config={revision,panel,bundle,opponent,engine,weights,split:'dev',names,maps,
    protocol:'All seats protectedView with independent V13.12 opponents. One shared baseline per map. Fixed assignments, no outcome selection. Primary Ray vs base by player count. Other contrasts exploratory.'}
  const key=digest(config)
  return {key,config,dir:join(bank,'../inlet-ray-match',key)}
}
function execute(M,mask,m,dir,key,w,verify,again){
  const {index,i,players,group,arms}=m
  const baseline=runOne(M,mask,m,null,'base',dir,key,null,verify,again)
  const combat=baseline.one.data.combat
  return m.seats.map(seat=>{
    const results={},links={},orders={}
    for(const arm of new Set(Object.values(arms))){
      const {one,link}=arm==='base'?baseline:runOne(M,mask,m,seat,arm,dir,key,driver(group,arm,w),verify,again)
      assert.equal(one.data.combat,combat)
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(one.data.trace[offset],[seat,round,action])
      results[arm]=terminal(one.data,seat)
      links[arm]=link
      orders[arm]=one.orders[seat].length
    }
    return {index,i,players,seat,group,arms,combat,orders,links,results}
  })
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let config
  batch(url,tag,null,({dir,key,j,verify,again})=>{
    if(!config){
      config=get(dir,'plan')
      assert.deepEqual([digest(config),config.revision,config.split],[key,revision,'dev'])
    }
    return execute(M,mask,config.maps[j],dir,key,config.weights,verify,again)
  })
}
export function compare(rows,maps){
  const expected=maps.flatMap(m=>m.seats.map(seat=>[m.index,m.i,m.players,seat,m.group,assignment(m.group)]))
  assert.deepEqual(rows.map(t=>[t.index,t.i,t.players,t.seat,t.group,t.arms]),expected)
  const paid=new Set()
  for(const group of Map.groupBy(rows,r=>r.i).values()){
    for(const t of group){
      assert.deepEqual([t.combat,t.links.base],[group[0].combat,group[0].links.base])
      const arms=[...new Set(Object.values(t.arms))]
      for(const set of [t.results,t.links,t.orders])assert.deepEqual(Object.keys(set),arms)
      for(const arm of arms){
        if(t.seat&&arm==='base')continue
        assert.ok(t.links[arm]&&!paid.has(t.links[arm]))
        paid.add(t.links[arm])
      }
    }
  }
  const fixed=rows.map(({i,players,seat,group,arms,results})=>({i,players,seat,group,
    results:Object.fromEntries(names.map(n=>[n,results[arms[n]]]))}))
  const summary=report(fixed,names)
  const groups=Object.fromEntries([...Map.groupBy(fixed,t=>t.group)].map(([g,ts])=>
    [g,{arms:assignment(g),...report(ts,names).all}]))
  return {hash:digest(rows),physicalGames:paid.size,...summary,groups}
}
export async function evaluate(mode){
  const status=mode==='status',again=mode==='rerun',verify=again||mode==='verify'
  assert.ok(status||verify||mode==='run')
  const {dir,key,config}=setup()
  const done=mode==='run'?lock(dir):()=>{}
  try{
    write(dir,'plan',config,verify||status)
    console.log(JSON.stringify({mode,key,panel,bundle}))
    const all=[]
    for(const index of indices){
      const name='batch-'+index,closed=existsSync(join(dir,name+'.json'))
      if(!closed&&status)break
      const maps=config.maps.filter(m=>m.index===index)
      let saved
      if(closed&&!verify){
        saved=get(dir,name)
        assert.deepEqual([saved.key,saved.index,digest(saved.rows)],[key,index,saved.summary.hash])
        if(!status)assert.deepEqual(saved.summary,compare(saved.rows,maps))
      }else{
        const jobs=maps.map(m=>({dir,key,j:config.maps.indexOf(m),verify:verify||closed,again}))
        const cost=({j})=>{
          const m=config.maps[j]
          return (1+m.players*(new Set(Object.values(m.arms)).size-1))*(m.players+m.config.size)
        }
        jobs.sort((a,b)=>cost(b)-cost(a))
        const rows=(await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||4))).flat()
        rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
        saved={key,index,rows,summary:compare(rows,maps)}
        write(dir,name,saved,verify||closed)
      }
      all.push(...saved.rows)
      console.log(JSON.stringify({index,paid:saved.summary.physicalGames,seats:saved.rows.length,hash:saved.summary.hash}))
    }
    if(all.length){
      const summary=compare(all,config.maps.slice(0,36*(all.length/108)))
      const complete=all.length===indices.length*108
      if(!status&&complete)write(dir,'summary',{key,...summary},verify)
      console.log(JSON.stringify({complete,physicalGames:summary.physicalGames,
        byPlayers:Object.fromEntries(Object.entries(summary.byPlayers).map(([n,v])=>
          [n,{seats:v.games,wins:names.map(a=>v.arms[a].wins),primary:v.pairs.rayVsBase}]))}))
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread)await evaluate(process.argv[2]?.replace(/^--/,'')??'run')
