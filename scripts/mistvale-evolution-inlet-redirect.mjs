import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {setup} from './mistvale-evolution-inlet-loop.mjs'
import {audit} from './mistvale-evolution-inlet-progress.mjs'
import {indices} from './mistvale-evolution-inlet-training.mjs'
import {branches} from './mistvale-evolution-inlet-field.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
const revision=version([...sources('mistvale-evolution-inlet-redirect.mjs')])
const url=new URL(import.meta.url),tag='inlet-redirect/'+revision
const alternatives=['early','stores','reserve']
const count=(xs,f)=>xs.filter(f).length
// Given a completed prior with no decision, every post-kill-only
// continuation of that prior is necessarily identical. Do not spend
// a suggestion on a branch that cannot run. Keep non-gated trials.
export function replace(trials,hasDecision,active,ranking){
  if(hasDecision||active!=='prior')return trials.slice()
  const free=ranking.filter(a=>!trials.includes(a))
  return trials.map(a=>branches.includes(a)||a==='selector'?(free.shift()??a):a)
}
export function learn(history,players,won){
  const scores={}
  for(const arm of alternatives){
    const paid=history.filter(t=>t.players===players&&t.prior.win===won&&t.extra[arm])
    const hits=count(paid,t=>improves(t.prior,t.extra[arm]))
    const duplicates=count(paid,t=>t.prior.hash===t.extra[arm].hash)
    scores[arm]=(1+hits-.3*duplicates)/(4+paid.length)+.3/Math.sqrt(1+paid.length)
  }
  return alternatives.slice().sort((a,b)=>scores[b]-scores[a])
}
function tasksFor(plan,dir,key,rows,history){
  const tasks=[]
  for(const t of rows){
    if(t.active!=='prior'||t.players<3)continue
    const {i,seat,trials,players}=t,map=plan.maps.find(m=>m.i===i)
    const {one,link}=verified(dir,key,map,seat,'prior')
    const prior=terminal(one.data,seat)
    assert.deepEqual([link,prior],[t.links.prior,t.results.prior])
    const gate=one.observations.some(e=>e.value.stage==='decision')
    const ranking=learn(history,players,prior.win)
    const routes=replace(trials,gate,t.active,ranking)
    const added=routes.filter(a=>!trials.includes(a))
    if(!added.length)continue
    for(const a of trials)if(!routes.includes(a))assert.deepEqual(t.results[a],prior)
    assert.equal(routes.length,new Set(routes).size)
    tasks.push({i,seat,players,prior,map,combat:one.data.combat,added,routes,trials,ranking,results:t.results})
  }
  return tasks
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({key,dir,j,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split],[key,revision,'search'])
    }
    const {i,seat,players,prior,map,combat,added,routes,trials,results}=plan.tasks[j]
    const extra={},links={}
    for(const arm of added){
      const driver=(P,ctx,base,note)=>prepare(P,ctx,base,note,openings[arm],plan.player)
      const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
      assert.equal(one.data.combat,combat)
      for(const {round,offset,action} of one.orders[seat])
        assert.deepEqual(one.data.trace[offset],[seat,round,action])
      extra[arm]=terminal(one.data,seat)
      links[arm]=link
    }
    const gain=xs=>xs.some(a=>improves(prior,extra[a]??results[a]))
    const distinct=xs=>new Set([prior.hash,...xs.map(a=>(extra[a]??results[a]).hash)]).size-1
    return {i,seat,players,prior,extra,links,routes,trials,before:gain(trials),after:gain(routes),
      distinct:distinct(routes),previousDistinct:distinct(trials)}
  })
}
export async function follow(through,verify=false,wait=false){
  assert.ok(indices.includes(through)&&!(verify&&wait))
  const {key:series,dir:input,config}=setup()
  const manifest={series,revision,split:'search'}
  const bank=digest(manifest),root=join(home,'redirect',bank),done=verify?()=>{}:lock(root)
  const history=[]
  let previous=bank
  try{
    console.log(JSON.stringify({bank,through,wait}))
    write(root,'manifest',manifest,verify)
    for(const index of indices){
      if(index>through)break
      const file=join(input,'batch-'+index+'.json')
      while(wait&&!existsSync(file)&&existsSync(join(input,'trainer.pid')))await sleep(30000)
      if(!existsSync(file)&&!verify)break
      const stamp=get(input,'batch-'+index),from=join(input,String(index),stamp.key)
      const p=get(from,'plan'),s=get(from,'summary'),data=get(from,'rows')
      assert.deepEqual([digest(p),p.series,p.index,digest(s),digest(data)],[stamp.key,series,index,stamp.previous,s.hash])
      audit(data,p)
      const tasks=tasksFor(p,from,stamp.key,data,history)
      const plan={revision,player:config.player,split:'search',index,series,previous,stamp,tasks}
      const key=digest(plan),dir=join(root,String(index),key)
      const closed=verify||existsSync(join(dir,'summary.json'))
      write(dir,'plan',plan,closed)
      const jobs=tasks.map((_,j)=>({key,dir,j,verify:closed}))
      const rows=closed&&!verify?get(dir,'rows'):await batch(url,tag,jobs,null,2)
      assert.ok(rows.every(t=>!t.before||t.after))
      const summary={index,key,hash:digest(rows),n:rows.length,games:rows.flatMap(t=>Object.keys(t.extra)).length,
        before:count(rows,t=>t.before),after:count(rows,t=>t.after),rescued:count(rows,t=>!t.prior.win&&!t.before&&t.after),
        winBetter:count(rows,t=>t.prior.win&&!t.before&&t.after),newTraces:rows.reduce((n,t)=>n+t.distinct-t.previousDistinct,0)}
      write(dir,'rows',rows,closed)
      write(dir,'summary',summary,closed)
      history.push(...rows)
      previous=digest(summary)
      write(root,'batch-'+index,summary,verify)
      console.log(JSON.stringify(summary))
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread)await follow(Number(process.argv[2]??210),process.argv.includes('--verify'),process.argv.includes('--follow'))
