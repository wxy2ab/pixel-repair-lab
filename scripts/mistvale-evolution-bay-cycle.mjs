// Coupled training. First lock the live policies, then finish the baseline
// and assign three executions of a strategy. The search sees no arm
// outcomes until the full assignment has been signed. Store all attempts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {setTimeout as wait} from 'node:timers/promises'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {home,setup as cached,original,rolling} from './mistvale-evolution-bay-complete.mjs'
import {home as harbor,id} from './mistvale-evolution-harbor-games.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
import {frames} from './mistvale-evolution-bay-data.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {execute,families} from './mistvale-evolution-harbor-family.mjs'
import {initial,assign,update,extend} from './mistvale-evolution-bay-feedback.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-complete','bay-data','bay-policy','bay-fit','bay-train',
 'bay-feedback','harbor-family','harbor-river-games','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-cycle/'+revision
const path=(dir,i,seat,arm)=>join(dir,'games',i+'-'+(seat??'all')+'-'+arm+'.json.gz')
function read(dir,key,map,seat,arm){
  const a=packed(path(dir,map.i,seat,arm))
  assert.equal(a.request,digest([key,map,seat,arm]))
  assert.equal(a.link,digest([a.request,a.one,a.receipt]))
  return a
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,map,seat,arm,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const stage=get(dir,'stage')
      assert.equal(digest(weights),stage.weights)
      assert.equal(key,arm==='base'?digest(stage):digest([stage,get(dir,'assignment')]))
    }
    const file=path(dir,map.i,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map,seat,arm])
      const one=game(M,weights,map,seat,seat===null?null:execute(arm))
      const receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const a=read(dir,key,map,seat,arm)
    if(verify)assert.deepEqual(check(M,map,a.one,seat),a.receipt)
    return a.link
  })
}
export function draw(i,seat){
  // Independent training assignment seed. It is not a game RNG or a
  // feature. No label, score or predicted strength affects this draw.
  return parseInt(digest(['bay-family-draw-v1',i,seat]).slice(0,12),16)/2**48
}
export function setup(){
  const model=book(63),state=initial(model.rows)
  const plan={revision,history:model.key,domain:model.plan.domain,weights:model.plan.weights,
    start:64,fromCacheThrough:75,initial:digest(state),families,
    split:'search',protocol:'One arm for live measurement. Three branches per strategy search. Fit only sampled strategies.'}
  const key=digest(plan),dir=join(home,'cycle',key)
  return {model,plan,dir,key,state}
}
const pool=jobs=>jobs.length?batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||2)):[]
export function liveReport(rows){
  const arms=['base','frozen','current']
  return report(rows.map(t=>({...t,results:{base:t.results.base,
    frozen:t.results[t.decision.frozen],current:t.results[t.decision.current]}})),arms)
}
export async function run(last=75,verify=false,pid=0){
  assert.ok(Number.isInteger(last)&&last>=64&&last<=100)
  const {model,plan,key,dir,state:prior}=setup()
  const release=verify?()=>{}:lock(dir)
  const M=native()
  installKnownForts(M)
  try{
    write(dir,'plan',plan,verify)
    let state=prior
    const first=update(state,64).policy
    const seen=new Set(model.rows.map(t=>t.terrain)),all=[]
    console.log(JSON.stringify({key,first:digest(first),last}))
    for(let index=64;index<=last;index++){
      const sub=join(dir,'batch-'+index)
      const historical=index<=plan.fromCacheThrough
      if(historical&&pid&&!verify){
        const ready=join(harbor,'rolling',rolling,'batch-'+index,'summary.json')
        while(!existsSync(ready)){process.kill(pid,0);await wait(10000)}
      }
      const closed=verify||existsSync(join(sub,'summary.json'))
      const db=design(index),maps=db.plan.maps.filter(t=>!t.config.townLimits?.actions).map(t=>({...t,index}))
      assert.deepEqual([db.plan.domain,db.plan.weights,maps.length],[plan.domain,plan.weights,6])
      for(const m of maps){assert.ok(!seen.has(m.terrain));seen.add(m.terrain)}
      const trained=update(state,index)
      const stage={key,index,source:db.key,weights:plan.weights,history:digest(state),trained:digest(trained),
        cache:historical?rolling:null}
      for(const [name,value] of Object.entries({stage,trained,weights:db.weights}))write(sub,name,value,closed)
      const cache=historical?cached(index):null
      if(cache)assert.deepEqual(cache.plan.maps,maps)
      const anchorKey=digest(stage)
      if(!cache)await pool(maps.map(map=>({map,key:anchorKey,dir:sub,arm:'base',seat:null,verify:closed})))
      const source=new Map(),assignment=[]
      for(const map of maps){
        const a=cache?original(cache,map):read(sub,anchorKey,map,null,'base')
        source.set(map.i,a.one.data.combat)
        const turns=frames(M,map,a.one)
        for(const [seat,observed] of turns.entries()){
          const base=terminal(a.one.data,seat)
          const t={i:map.i,index,players:map.config.sides,seat,one:observed[1].x,results:{base}}
          const decision=assign(state,trained,first,t,draw(map.i,seat))
          assignment.push({...t,decision,links:{base:a.link}})
        }
      }
      assert.equal(assignment.length,18)
      write(sub,'assignment',assignment,closed)
      const request=digest([stage,assignment]),jobs=[]
      const available=new Map(cache?.rows.map(t=>[id(t),t])??[])
      const byMap=new Map(maps.map(m=>[m.i,m]))
      for(const t of assignment)for(const arm of t.decision.arms){
        if(!available.get(id(t))?.links[arm])jobs.push({key:request,dir:sub,seat:t.seat,map:byMap.get(t.i),arm,verify:closed})
      }
      console.log(JSON.stringify({index,key:request,n:jobs.length,diagnosis:trained.status}))
      if(verify||!closed)await pool(jobs)
      const rows=assignment.map(t=>{
        const {i,seat}=t,map=byMap.get(i),old=available.get(id(t))
        const results={...t.results},links={...t.links},repairs={}
        if(old)assert.deepEqual([t.links.base,t.results.base],[old.links.base,old.results.base])
        for(const arm of t.decision.arms){
          const fromCache=old?.links[arm]
          const a=fromCache?original(cache,map,seat,arm):read(sub,request,map,seat,arm)
          const d=a.one.data
          assert.deepEqual([d.terrain,d.combat],[map.terrain,source.get(i)])
          links[arm]=a.link
          results[arm]=terminal(d,seat)
          repairs[arm]=d.repairs.filter(r=>r.seat===seat).length
          if(fromCache)assert.deepEqual([a.link,results[arm]],[fromCache,old.results[arm]])
        }
        return {...t,links,results,repairs}
      })
      const next=extend(state,rows,index)
      const following=update(next,index+1)
      all.push(...rows)
      const summary={key,index,request,hash:digest(rows),fresh:jobs.length,reused:rows.reduce((s,t)=>s+t.decision.arms.length,0)-jobs.length,
        results:next.rounds.at(-1),next:digest(next),model:digest(following),
        repairs:rows.reduce((s,t)=>s+Object.values(t.repairs).reduce((a,b)=>a+b,0),0),
        cumulative:liveReport(all)}
      for(const [name,v] of Object.entries({rows,following,summary}))write(sub,name,v,closed)
      state=next
      console.log(JSON.stringify({index,results:summary.results,live:summary.cumulative.all.arms}))
    }
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(Number(process.argv[2]??75),process.argv.includes('--verify'),Number(process.env.BAY_SOURCE_PID??0))
