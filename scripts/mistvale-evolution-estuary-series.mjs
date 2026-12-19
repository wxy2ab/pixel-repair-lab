// Run a completely specified set of controller alternatives. One source
// of training data per block, with no opportunity to refit mid-block.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,environment,version,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'

import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
export const home=join(root,'training/mistvale/evolution/estuary')
export function game(M,mask,map,seat,driver){
  const g=open(map.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),observations=[]
    const players=map.seats.map(k=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      if(k!==seat)return mask.wrap(base)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=value=>observations.push({offset:trace.length,value})
      const turn=driver(M,ctx,base,record)
      return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain:map.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
  }finally{g.dispose()}
}
export function series(url,driver){
  const revision=version([...sources(url.pathname.split('/').at(-1))]),tag='estuary/'+revision
  if(!isMainThread&&workerData===tag){
    const M=native()
    installKnownForts(M)
    const mask=observer(M)
    let plan,model
    batch(url,tag,null,({key,dir,map,seat,arm,verify,rerun})=>{
      if(!plan){
        plan=get(dir,'plan')
        model=get(dir,'model')
        assert.deepEqual([digest(plan),plan.revision,plan.model],[key,revision,digest(model)])
      }
      assert.deepEqual(map,plan.maps.find(t=>t.i===map.i))
      const play=()=>game(M,mask,map,seat,(P,ctx,base,record)=>
        driver(P,ctx,base,record,model,plan.options[arm]))
      const file=path(dir,map,seat,arm),fresh=!existsSync(file)
      if(fresh){
        assert.ok(!verify,'Missing recorded trial')
        const request=digest([key,map.i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,link,receipt}=verified(dir,key,map,seat,arm)
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      if(rerun)assert.equal(digest(one),digest(play()))
      const commands=seat===null?[]:one.orders[seat]
      const d=one.data
      return {i:map.i,seat,arm,link,combat:d.combat,repairs:d.repairs.length,
        counts:Object.fromEntries(Object.entries(Object.groupBy(commands,t=>t.why??t.reason??t.stage)).map(([k,v])=>[k,v.length])),
        result:seat===null?map.seats.map(j=>terminal(d,j)):terminal(d,seat)}
    })
  }
  return async function run({maps,model,options,split,source,verify=false,rerun=false}){
    const arms=Object.keys(options),seeds=new Set(),terrains=new Set()
    assert.ok(!arms.includes('base')&&arms.length>0&&arms.every(k=>/^[a-z0-9]+$/.test(k)))
    assert.ok(maps.length&&['search','dev'].includes(split))
    for(const m of maps){
      assert.equal(m.players,m.config.sides)
      assert.deepEqual(m.seats,m.config.races.map((_,j)=>j))
      assert.ok(m.config.seed>0&&m.config.seed<0xc0000000)
      assert.equal(m.config.seed>=0x80000000,split==='dev')
      assert.ok(!seeds.has(m.config.seed)&&!terrains.has(m.terrain))
      seeds.add(m.config.seed);terrains.add(m.terrain)
    }
    const opponent=version(['pairs','growth','weights','policy'].map(k=>'../games/mistvale/v1312-'+k+'.js'))
    const plan={revision,engine:environment(),opponent,maps,options,source,model:digest(model),
      split,rule:'Full seat rotation vs V13.12; masked public view + native replay on every seat; timeout counts as non-win.'}
    const key=digest(plan),dir=join(home,'series',key)
    const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
    try{
      write(dir,'plan',plan,closed)
      write(dir,'model',model,closed)
      const tasks=maps.flatMap(map=>[{map,seat:null,arm:'base'},...map.seats.flatMap(seat=>arms.map(arm=>({map,seat,arm})))])
      const jobs=tasks.sort((a,b)=>b.map.players-a.map.players).map(t=>({...t,dir,key,verify:closed,rerun}))
      console.log(JSON.stringify({key,n:jobs.length,split,arms}))
      const games=await batch(url,tag,jobs,null,Number(process.env.ESTUARY_THREADS||5))
      const by=Map.groupBy(games,t=>t.i)
      const rows=maps.flatMap(({i,index,players,config,seats})=>{
        const [base,...others]=by.get(i)
        assert.equal(base.seat,null)
        return seats.map(seat=>{
          const matched=others.filter(t=>t.seat===seat)
          assert.deepEqual(matched.map(t=>t.arm),arms)
          const results={base:base.result[seat]},links={base:base.link}
          for(const t of matched){
            assert.equal(base.combat,t.combat)
            results[t.arm]=t.result
            links[t.arm]=t.link
          }
          return {i,index,players,seat,fog:config.fog,richness:config.richness,results,links}
        })
      })
      const names=['base',...arms],repairs=games.reduce((n,t)=>n+t.repairs,0)
      const summary={key,hash:digest(rows),links:digest(games),repairs,...report(rows,names)}
      for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
      console.log(JSON.stringify({key,repairs,all:summary.all.arms,group:Object.values(summary.byPlayers).map(t=>names.map(k=>t.arms[k].wins))}))
      return {key,dir,rows,summary}
    }finally{release()}
  }
}
