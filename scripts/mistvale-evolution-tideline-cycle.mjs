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


import {home,runOne,setup} from './mistvale-evolution-tideline-base.mjs'
import {incumbent,extra} from './mistvale-evolution-tideline-race.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {fit,evaluate,state} from './mistvale-evolution-tideline-rank.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'

const samples=['840a5e37e4718523da584d7f48be27d84cd712a861eef090f177257e18197689',
  '2c720e80366ea27f9645a7d59ae2bcbd65b05fdc318d882928999a62eac7e7c2']
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-cycle.mjs')]),tag='tideline-cycle/'+revision

function stage(M,map,seat,d){
  const r=metrics(M,map,d,seat,'prior')
  assert.equal(d.hash,r.hash)
  return state(map.players,r)
}
export function trainingPanel(M,n,player){
  const key=samples[n],dir=join(home,'compare',key),p=get(dir,'plan')
  assert.deepEqual([digest(p),p.split,p.options,p.parameters],[key,'search',openings,player])
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([summary.key,summary.hash],[key,digest(rows)])
  return rows.map(t=>{
    const m=p.maps.find(x=>x.i===t.i)
    const {one,link}=verified(dir,key,m,t.seat,'prior')
    assert.equal(link,t.links.prior)
    const d=one.data
    assert.deepEqual(terminal(d,t.seat),t.results.prior)
    const why=stage(M,m,t.seat,d)
    if(why!=='killed')for(const a of ['wheel','chase'])assert.deepEqual(t.results[a],t.results.prior)
    return {...t,stage:why}
  })
}
function policy(model,row,play){
  const {prior}=row.results
  const learned=evaluate(model,row,play),fixed=evaluate(model,row,play,false)
  const pick=model.policy[row.players].pick,chosen=play(pick)
  return {...row,learned,fixed,pick,results:{...row.results,policy:chosen,prior}}
}
function summarize(rows){
  const sum=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  const score=k=>({improved:sum(t=>t[k].gain),recovered:sum(t=>t[k].gain&&!t.results.prior.win),
    unique:sum(t=>t[k].gain&&!t[k==='fixed'?'learned':'fixed'].gain),duplicates:sum(t=>t[k].duplicates)})
  return {n:rows.length,won:sum(t=>t.results.prior.win),chosen:sum(t=>t.results.policy.win),learned:score('learned'),fixed:score('fixed')}
}
function verifyOrder(train,test){
  assert.ok(Math.max(...train.map(t=>t.index))<Math.min(...test.map(t=>t.index)))
  const all=[...train,...test]
  assert.equal(new Set(all.map(t=>t.i+'/'+t.seat)).size,all.length)
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan,model
  batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan');model=get(dir,'model')
      assert.deepEqual([digest(plan),plan.revision,digest(model)],[key,revision,plan.model])
    }
    const {map,seat,base,combat}=plan.tasks[j]
    const {i,index,players,config:{fog}}=map
    const row={i,index,seat,players,fog,results:{base},links:{}}
    function play(arm){
      if(row.results[arm])return row.results[arm]
      const getTurn=(P,ctx,base,record)=>prepare(P,ctx,base,record,openings[arm],plan.player)
      const {link,one}=runOne(M,mask,map,seat,arm,dir,key,getTurn,verify,again)
      const d=one.data
      assert.equal(d.combat,combat)
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      if(arm==='prior')row.stage=stage(M,map,seat,d)
      row.links[arm]=link
      return row.results[arm]=terminal(d,seat)
    }
    play('prior')
    return policy(model,row,play)
  })
}
export async function train(verify=false,again=false){
  const player=incumbent(),M=native()
  const first=trainingPanel(M,0,player),start=fit(first)
  console.log(JSON.stringify({initial:start.pair,policy:start.policy}))
  const second=trainingPanel(M,1,player)
  verifyOrder(first,second)
  const hold=second.map(row=>policy(start,row,a=>row.results[a]))
  const all=[...first,...second],model=fit(all)
  const source=join(home,'base',extra),reference=get(source,'rows'),bank=get(source,'plan')
  assert.deepEqual([setup(bank.maps,'search').key,get(source,'summary').hash],[extra,digest(reference)])
  const tasks=bank.maps.filter(m=>m.index>=145).flatMap(map=>{
    const r=reference.find(t=>t.i===map.i)
    return map.seats.map(seat=>({map,seat,base:r.results[seat],combat:r.combat}))
  })
  assert.equal(tasks.length,108)
  verifyOrder(all,tasks.map(t=>({...t.map,seat:t.seat})))
  const plan={revision,engine:environment(),samples,extra,split:'search',tasks,player,model:digest(model),initial:digest(start),
    validation:digest(hold),budget:'prior + two dynamic vs prior + two fixed; shared identical calls, paid duplicates counted'}
  const key=digest(plan),dir=join(home,'cycle',key)
  const closed=verify||again||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,x] of Object.entries({plan,model,initial:start,validation:hold}))write(dir,k,x,closed)
    console.log(JSON.stringify({key,hold:summarize(hold),pair:model.pair,policy:model.policy}))
    const jobs=tasks.map((_,j)=>({dir,key,j,verify:closed,again}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||4))
    const stats=summarize(rows),detail=Object.fromEntries([...Map.groupBy(rows,t=>t.stage)].map(([k,xs])=>[k,summarize(xs)]))
    const trace=[['batch','map','seat','stage','priorWon','first','second','improved','fixed1','fixed2','fixedImproved','policy','policyWon']]
    for(const t of rows)trace.push([t.index,t.i,t.seat,t.stage,+t.results.prior.win,...t.learned.tried.map(x=>x.arm),+t.learned.gain,
      ...t.fixed.tried.map(x=>x.arm),+t.fixed.gain,t.pick,+t.results.policy.win])
    const summary={key,hash:digest(rows),validation:summarize(hold),stats,detail,
      trials:rows.reduce((n,t)=>n+Object.keys(t.links).length,0),csv:table(dir,'choices',trace,closed),...report(rows,['base','prior','policy'])}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,stats,detail,all:summary.all.arms}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await train(process.argv.includes('--verify'),process.argv.includes('--rerun'))
