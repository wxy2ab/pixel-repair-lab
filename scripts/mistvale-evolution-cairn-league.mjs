// External opponent benchmark with identical public-information boundaries.
// One V13.12 reference per terrain and a fresh game for every rotated seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {native,check,control,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {pinned,home,get,parent,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {sealed} from './mistvale-evolution-cairn-league-maps.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {blend,recipes} from './mistvale-evolution-cairn-blend.mjs'

export function leagueGame(M,mask,weights,m,map,seat,q){
  const g=open(map.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),observations=[]
    const players=map.seats.map(k=>{
      if(k!==seat){
        const rival={...M.v1312Model,memory:{}}
        return mask.wrap(v=>M.v1312Turn(v,rival))
      }
      const model={memory:{},weights:empty()},select=shared(weights.shared)
      const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const spec={intent:structuredClone(weights.intent)},base=control(M,ctx,spec)
      const record=value=>observations.push({offset:trace.length,value})
      const turn=blend(M,ctx,spec,record,base,m,q)
      return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain:map.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
  }finally{g.dispose()}
}
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-league.mjs')])
const tag='league/'+revision
const origin='5c51651bea50db16aec24e6880a7530630acefbc18d9ddd12f361d0dee69ec8a'
export function setup(){
  const bank=sealed(),risk=model(63)
  const maps=bank.maps.filter(t=>t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  assert.equal(maps.length,144)
  assert.ok(maps.every(t=>t.index>=14837&&t.index<=14860&&t.config.seed>=0x80000000&&t.config.seed<0xc0000000))
  const prior=get(join(home,'public',origin),'plan')
  assert.equal(digest(prior),origin)
  assert.deepEqual([prior.model,prior.weights,prior.engine,prior.options.shield],
    [digest(risk.m),pinned,environment(),{...recipes.watch,...recipes.brace}])
  const opponent=version(['pairs','growth','weights','policy'].map(k=>'../games/mistvale/v1312-'+k+'.js'))
  const plan={revision,origin,opponent,baseline:'V13.12',split:'dev',maps,bank:bank.key,recipe:prior.options.shield,primary:'shieldVsBase',risk:risk.key,
    view:prior.view,weights:pinned,engine:prior.engine}
  const key=digest(plan),dir=join(home,'league',key)
  return {plan,key,dir,m:risk.m}
}
if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent(),{plan,key,dir,m}=setup()
  installKnownForts(M)
  const mask=observer(M)
  batch(url,tag,null,({i,seat,verify,rerun})=>{
    const map=plan.maps.find(t=>t.i===i),arm=seat===null?'base':'shield',file=path(dir,map,seat,arm)
    const play=()=>leagueGame(M,mask,weights,m,map,seat,plan.recipe)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(play()))
    const d=one.data
    return {i,seat,arm,link,combat:d.combat,result:seat===null?map.seats.map(j=>terminal(d,j)):terminal(d,seat)}
  })
}
export async function league(verify=false,rerun=false){
  const {plan,key,dir}=setup()
  const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.maps.flatMap(({i,seats})=>[null,...seats].map(seat=>({i,seat,verify:closed,rerun})))
    assert.equal(jobs.length,576)
    console.log(JSON.stringify({key,n:jobs.length}))
    const games=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||5))
    const rows=plan.maps.flatMap(({i,index,players,config,seats})=>{
      const [base,...others]=games.filter(g=>g.i===i)
      assert.ok(base.seat===null&&others.every(o=>o.combat===base.combat))
      assert.deepEqual(others.map(t=>t.seat),seats)
      return seats.map(seat=>({i,index,seat,players,fog:config.fog,richness:config.richness,
        links:{base:base.link,shield:others[seat].link},results:{base:base.result[seat],shield:others[seat].result}}))
    })
    const summary={key,hash:digest(rows),links:digest(games),...report(rows,['base','shield'])}
    for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,all:summary.all,group:Object.values(summary.byPlayers).map(t=>t.pairs.shieldVsBase.net)}))
    return {dir,key,rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main)await league(process.argv.includes('--verify'),process.argv.includes('--rerun'))
