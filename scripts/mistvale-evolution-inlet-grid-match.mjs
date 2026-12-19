// Frozen, all-seat development match. No retry or outcome-conditioned routing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {liveDriver} from './mistvale-evolution-inlet-grid-player.mjs'
import {home as bank,indices} from './mistvale-evolution-inlet-grid-bank.mjs'
import {home as packs,parameters} from './mistvale-evolution-inlet-grid-web.mjs'
import {parameters as previous} from './mistvale-evolution-inlet-ray.mjs'
import {assignment} from './mistvale-evolution-inlet-ray-match.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-grid-match.mjs')])
const tag='inlet-grid-match/'+revision
const bundle='452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b'
const ray='cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e'
const panel='8884451f4a48bf892939aa177f5bd0fee0d4cdf5bb1d6a21c3f42ac6a11d6ae9'
const names=['base','ray','grid']
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const data=get(bank,'manifest'),receipt=get(join(packs,bundle),'manifest'),weights=parameters()
  const old=get(join(bank,'../inlet-ray',ray),'manifest'),ref=previous(),engine=environment()
  assert.deepEqual([digest(data),data.engine,data.indices,data.split,data.rival],[panel,engine,indices,'dev','v1312'])
  assert.deepEqual([digest(receipt),receipt.hash,receipt.grid,receipt.promotion],[bundle,digest(weights),digest(weights.grid),false])
  assert.deepEqual([digest(old),old.hash,ref.player,ref.selector],[ray,digest(ref),weights.player,weights.selector])
  const config={revision,panel,engine,opponent,split:'dev',bundle,ray,weights,names,maps:data.maps,
    protocol:'Fixed Grid from 184-186 vs V13.12 by player count, Ray as a paired control. Every seat, one player changed. Same starting combat stream, all controllers protected. Timeouts are not wins. No training or search retries.'}
  const key=digest(config)
  return {key,config,dir:join(bank,'../inlet-grid-match',key)}
}
function execute(M,mask,config,job){
  const {j,dir,key,verify,again}=job,m=config.maps[j],g=domain(m.config)
  const {player,selector:model,grid}=config.weights
  const make=a=>actor(g,a,{player,model}),prior=assignment(g).ray
  const candidate=prior==='selector'?(...p)=>control(...p,player,x=>choose(model,x)):make(prior)
  const live=(P,ctx,base,record)=>liveDriver(P,ctx,base,record,g,grid,make)
  const run=(seat,arm,driver)=>runOne(M,mask,m,seat,arm,dir,key,driver,verify,again)
  const base=run(null,'base',null)
  return m.seats.map(seat=>{
    const ray=prior==='base'?base:run(seat,'ray',candidate)
    const trial=run(seat,'grid',live)
    const results={},links={},combat=base.one.data.combat
    for(const [k,{one,link}] of Object.entries({base,ray,grid:trial})){
      assert.equal(one.data.combat,combat)
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(one.data.trace[offset],[seat,round,action])
      results[k]=terminal(one.data,seat)
      links[k]=link
    }
    const route=trial.one.observations.filter(t=>t.value.stage==='routing')
      .map(t=>[t.value.window,t.value.round,t.value.arm])
    return {index:m.index,i:m.i,players:m.players,seat,group:g,combat,route,links,results}
  })
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let config
  batch(url,tag,null,job=>{
    if(!config){
      config=get(job.dir,'plan')
      assert.deepEqual([digest(config),config.revision,config.split],[job.key,revision,'dev'])
    }
    return execute(M,mask,config,job)
  })
}
export function compare(rows,maps){
  const expected=maps.flatMap(m=>m.seats.map(seat=>[m.index,m.i,m.players,seat,domain(m.config)]))
  assert.deepEqual(rows.map(t=>[t.index,t.i,t.players,t.seat,t.group]),expected)
  const paid=new Set()
  for(const group of Map.groupBy(rows,t=>t.i).values()){
    for(const t of group){
      assert.deepEqual([t.combat,t.links.base],[group[0].combat,group[0].links.base])
      const ordinary=assignment(t.group).ray==='base'
      if(ordinary)assert.deepEqual([t.links.ray,t.results.ray],[t.links.base,t.results.base])
      for(const k of names){
        if(k==='base'&&t.seat||k==='ray'&&ordinary)continue
        assert.ok(t.links[k]&&!paid.has(t.links[k]))
        paid.add(t.links[k])
      }
    }
  }
  return {hash:digest(rows),physicalGames:paid.size,...report(rows,names)}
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
          return m.players*m.players*(m.config.victory==='eliminate'?3:1)
        }
        jobs.sort((a,b)=>cost(b)-cost(a))
        const rows=(await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||2))).flat()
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
          [n,{seats:v.games,wins:names.map(a=>v.arms[a].wins),primary:v.pairs.gridVsBase}]))}))
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread)await evaluate(process.argv[2]?.replace(/^--/,'')??'run')
