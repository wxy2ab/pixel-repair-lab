import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'


import {home as previous,setup,runOne} from './mistvale-evolution-tideline-base.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {control,branches} from './mistvale-evolution-inlet-field.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/inlet')
export const ref='2e6426be38d38638be510fb8b79592b66cc7daba509f84da807d38dc59611c21'
const revision=version([...sources('mistvale-evolution-inlet-panel.mjs')]),tag='inlet-training/'+revision
export function sample(first,last){
  const old=join(previous,'base',ref),{maps}=get(old,'plan'),rows=get(old,'rows')
  assert.deepEqual([setup(maps,'search').key,digest(rows)],[ref,get(old,'summary').hash])
  const subset=maps.filter(m=>m.index>=first&&m.index<=last)
  assert.equal(subset.length,(last-first+1)*6)
  const tasks=subset.flatMap(m=>m.seats.map(seat=>{
    const r=rows.find(t=>t.i===m.i)
    return {i:m.i,seat,base:r.results[seat],combat:r.combat}
  }))
  const plan={revision,ref,engine:environment(),player:incumbent(),split:'search',maps:subset,tasks,first,last,branches}
  const key=digest(plan),dir=join(home,'panel',key)
  return {dir,key,plan}
}
export function play(M,mask,dir,key,map,seat,arm,player,select,verify=false,again=false){
  const driver=(P,ctx,base,record)=>control(P,ctx,base,record,player,select)
  const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
  const {data,orders,observations}=one
  for(const {action,offset,round} of orders[seat])assert.deepEqual(data.trace[offset],[seat,round,action])
  const decisions=observations.filter(t=>t.value.stage==='decision')
  assert.ok(decisions.length<=1)
  const decision=decisions[0]
  let gate=null
  if(decision){
    const {offset,value:{round,x,arm:choice}}=decision
    const [actor,time,action]=data.trace[offset-1]
    assert.deepEqual([actor,time,action.kind],[seat,round,'attack'])
    assert.equal(choice,select(x))
    gate={offset,round,x,prefix:digest(data.trace.slice(0,offset))}
  }
  return {link,gate,combat:data.combat,r:terminal(data,seat)}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision],[key,revision])
    }
    const {i,seat,base,combat}=plan.tasks[j],map=plan.maps.find(t=>t.i===i)
    const results={base},links={}
    let gate
    for(const arm of branches){
      // All paths are the same function until the event. If it never
      // happens, use one physical game and mark the non-trigger explicitly.
      if(gate===null){results[arm]=results.prior;continue}
      const trial=play(M,mask,dir,key,map,seat,arm,plan.player,()=>arm,verify,again)
      assert.equal(combat,trial.combat)
      if(arm==='prior')gate=trial.gate
      else assert.deepEqual(trial.gate,gate)
      results[arm]=trial.r
      links[arm]=trial.link
    }
    return {i,seat,index:map.index,players:map.players,gate,results,links}
  })
}
export async function panel(first,last,verify=false,again=false){
  const {key,dir,plan}=sample(first,last)
  const closed=verify||again||existsSync(join(dir,'summary.json')),done=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,j)=>({key,dir,j,verify:closed,again}))
    console.log(JSON.stringify({key,n:jobs.length,first,last}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||6))
    const summary={key,hash:digest(rows),active:rows.filter(t=>t.gate).length,
      games:rows.reduce((n,t)=>n+Object.keys(t.links).length,0),
      ...report(rows,['base',...branches])}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,active:summary.active,games:summary.games,all:summary.all.arms}))
    return {key,dir,rows,summary}
  }finally{done()}
}
if(import.meta.main&&isMainThread)
  await panel(+process.argv[2],+process.argv[3],process.argv.includes('--verify'),process.argv.includes('--rerun'))
