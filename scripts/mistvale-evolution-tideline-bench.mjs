import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,compress,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'

import {home,mode,setup,runOne} from './mistvale-evolution-tideline-base.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

export function comparison(url,drive){
  const revision=version([...sources(url.pathname.split('/').at(-1))])
  const tag='tideline-compare/'+revision
  if(!isMainThread&&workerData===tag){
    const M=native()
    installKnownForts(M)
    const mask=observer(M)
    let plan
    batch(url,tag,null,({key,dir,i,seat,arm,verify,again})=>{
      if(!plan){
        plan=get(dir,'plan')
        assert.deepEqual([digest(plan),plan.revision],[key,revision])
      }
      const map=plan.maps.find(t=>t.i===i)
      const driver=(P,ctx,base,record)=>drive(P,ctx,base,record,plan.options[arm],plan.parameters)
      const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
      const {data:d,orders}=one
      for(const {offset,round,action} of orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      return {i,seat,arm,link,combat:d.combat,result:terminal(d,seat),interventions:orders[seat].length}
    })
  }
  return async ({ref,maps,options,parameters={},verify=false,again=false,threads})=>{
    const source=join(home,'base',ref),control=get(source,'plan')
    const {split}=control
    assert.equal(setup(control.maps,split).key,ref)
    const summary=get(source,'summary'),rows=get(source,'rows')
    assert.deepEqual([summary.key,summary.hash],[ref,digest(rows)])
    const names=Object.keys(options)
    assert.ok(names.length&&names.every(k=>/^[a-z][a-z0-9]+$/.test(k)&&k!=='base'))
    setup(maps,split)
    const byId=new Map(rows.map(r=>[r.i,r]))
    for(const m of maps){
      assert.deepEqual(m,control.maps.find(t=>t.i===m.i))
      const {link,one:{data}}=verified(source,ref,m,null,'base')
      const row=byId.get(m.i)
      assert.deepEqual([link,data.combat,m.seats.map(k=>terminal(data,k))],[row.link,row.combat,row.results])
    }
    const plan={revision,engine:environment(),opponent:control.opponent,ref,split,maps,options,parameters}
    const key=digest(plan),dir=join(home,'compare',key)
    const closed=verify||again||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
    try{
      write(dir,'plan',plan,closed)
      const jobs=maps.flatMap(({i,seats})=>seats.flatMap(seat=>names.map(arm=>({dir,key,i,seat,arm,verify:closed,again}))))
      console.log(JSON.stringify({key,jobs:jobs.length,names,split}))
      const games=await batch(url,tag,jobs,null,Number(threads||process.env.TIDELINE_THREADS||6))
      let n=0
      const paired=maps.flatMap(m=>m.seats.map(seat=>{
        const {i,index,players,config:{fog,richness}}=m,r=byId.get(i)
        const results={base:r.results[seat]},links={base:r.link}
        for(const arm of names){
          const g=games[n++]
          assert.deepEqual([g.i,g.seat,g.arm,g.combat],[i,seat,arm,r.combat])
          links[arm]=g.link
          results[arm]=g.result
          assert.ok(g.interventions||g.result.hash===results.base.hash,'Undeclared divergence')
        }
        return {i,index,players,seat,fog,richness,mode:mode(m),links,results}
      }))
      assert.equal(n,games.length)
      const arms=['base',...names]
      const info={key,hash:digest(paired),links:digest(games),...report(paired,arms)}
      for(const [k,value] of Object.entries({games,rows:paired,summary:info}))write(dir,k,value,closed)
      console.log(JSON.stringify({key,all:info.all.arms,counts:Object.values(info.byPlayers).map(t=>arms.map(k=>t.arms[k].wins))}))
      return {key,dir,rows:paired,summary:info}
    }finally{release()}
  }
}
export const training='8c3cb11a1c822c54cf141f36936b34decc29a3fb45cf6eedb85731d9d971d076'
export function blocks(ref,group,first,last){
  const {maps}=get(join(home,'base',ref),'plan')
  const groups=Map.groupBy(maps.filter(m=>group.includes(mode(m))),m=>[m.index,m.players,mode(m)].join('/'))
  return [...groups.values()].flatMap(t=>t.slice(first,last))
}
