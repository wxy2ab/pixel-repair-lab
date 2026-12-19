// Public-board paired test. Mask every seat's entire controller, including
// its original fallback. Leave the rules, legal menus and replay untouched.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {native,control,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {pinned,home,get,parent,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {blend,recipes} from './mistvale-evolution-cairn-blend.mjs'
import {sealed} from './mistvale-evolution-cairn-maps.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-public.mjs')])
const tag='public/'+revision
const options={watch:recipes.watch,shield:{...recipes.watch,...recipes.brace}}
export function observer(M){
  const host=installDelta(M),original=M.mapOf
  M.mapOf=function(s){
    const map=original.call(this,s)
    return s.fog&&!map.treasure?{...map,treasure:{x:-1,y:-1,z:0}}:map
  }
  return {wrap:host.wrap,close(){M.mapOf=original;host.close()}}
}
export function fight(M,mask,weights,m,map,seat,q){
  const g=open(map.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),observations=[]
    const players=map.seats.map(k=>{
      const model={memory:{},weights:empty()},select=shared(weights.shared)
      const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const spec={intent:structuredClone(weights.intent)},base=control(M,ctx,spec)
      const record=value=>observations.push({offset:trace.length,value})
      const turn=seat===k?blend(M,ctx,spec,record,base,m,q):base
      return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain:map.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
  }finally{g.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),weights=parent(),risk=model(63)
  let plan
  batch(url,tag,null,({dir,key,map,seat,arm,verify,rerun})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.source,plan.weights,plan.options,plan.model],
        [key,revision,risk.key,pinned,options,digest(risk.m)])
    }
    assert.deepEqual(map,plan.maps.find(t=>t.i===map.i))
    const play=()=>fight(M,mask,weights,risk.m,map,seat,options[arm])
    const file=path(dir,map,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map.i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(play()))
    const d=one.data
    return {i:map.i,arm,seat,link,combat:d.combat,result:seat===null?map.seats.map(j=>terminal(d,j)):terminal(d,seat)}
  })
}
export async function panel(verify=false,rerun=false){
  const bank=sealed(),risk=model(63)
  const maps=bank.maps.filter(t=>t.index>=14813&&t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  assert.equal(maps.length,72)
  assert.equal(maps.reduce((n,t)=>n+t.seats.length,0),216)
  assert.ok(maps.every(t=>t.config.seed>=0x80000000&&t.config.seed<0xc0000000))
  const plan={revision,engine:environment(),weights:pinned,split:'dev',bank:bank.key,maps,options,
    model:digest(risk.m),source:risk.key,primary:'watchVsBase',view:'public terrain and forts on every seat, legal menus, no seed'}
  const key=digest(plan),dir=join(home,'public',key),closed=verify||rerun||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const arms=Object.keys(options)
    const tasks=maps.flatMap(map=>[{map,seat:null,arm:'base'},...map.seats.flatMap(seat=>arms.map(arm=>({map,seat,arm})))])
    console.log(JSON.stringify({key,n:tasks.length}))
    const jobs=tasks.map(t=>({...t,dir,key,verify:closed,rerun}))
    const games=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||4))
    const rows=maps.flatMap(({i,index,players,config,seats})=>{
      const [base,...others]=games.filter(g=>g.i===i)
      assert.ok(base.seat===null&&others.every(o=>o.combat===base.combat))
      return seats.map(seat=>{
        const results={base:base.result[seat]},links={base:base.link}
        for(const {arm,result,link} of others.filter(t=>t.seat===seat)){
          results[arm]=result;links[arm]=link
        }
        return {i,index,players,seat,fog:config.fog,richness:config.richness,results,links}
      })
    })
    const summary={key,hash:digest(rows),links:digest(games),repairs:0,...report(rows,['base',...arms])}
    for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,all:summary.all}))
    return {key,dir,rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main)await panel(process.argv.includes('--verify'),process.argv.includes('--rerun'))
