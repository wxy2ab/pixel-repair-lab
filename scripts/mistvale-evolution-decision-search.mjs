// Exploratory follow-up on the same training panel, with no switching
// mid-game. Freeze the order before opening any candidate continuation.
// Share identical simulations, charging their entire cost to each order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {validate as multi} from './mistvale-evolution-horizon-games.mjs'
import {validate as single,terminal} from './mistvale-evolution-fork-play.mjs'
import {start} from './mistvale-evolution-race-engine.mjs'
import {dir as trials} from './mistvale-evolution-race-trial.mjs'
import {frozen as prior} from './mistvale-evolution-race-fit.mjs'
import {allocate,summary} from './mistvale-evolution-race-search.mjs'
import {collect} from './mistvale-evolution-decision-data.mjs'
import {frozen,reorder} from './mistvale-evolution-decision-fit.mjs'

const revision=version([import.meta.url,...['decision-fit','decision-data','race-engine','race-trial',
  'race-search','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/decision-search',revision)
const tag='decision-search/'+revision
const caps=[1,2,3,4]
function setup(){
  const db=source('search-2',{worker:true})
  const previous=read(join(trials,'summary.json')),base=read(join(trials,'plan.json'))
  assert.equal(previous.key,digest(base))
  assert.equal(db.key,base.source)
  const {dir:folder,summary:s}=frozen()
  const before=read(join(folder,'before-24.json'))
  assert.equal(digest(before),s.checkpoint)
  const {model,receipt}=prior()
  assert.equal(receipt.hash,base.model)
  const plan={revision,source:digest(previous),model:s.checkpoint,caps}
  return {plan,key:digest(plan),db,previous,rank:before.rank,model}
}
function run(M,env,j,locked){
  const task=env.db.tasks[j],{i,seat,players}=task
  const record=env.db.load(task),{proof,base}=record
  const {data,link}=packed(join(trials,'rows',i+'-'+seat+'.json.gz'))
  assert.equal(link,env.previous.links[j])
  assert.equal(link,digest([env.previous.key,task,data]))
  const {order,q,pts,obs,original}=data.description
  assert.deepEqual(original,terminal(base,seat))
  if(original.win)return null
  const states=collect(M,record,q.options)
  const paired=reorder(env.rank,env.model,{q,states},order)
  const plans={reference:order,paired},cache=new Map(),records={}
  // This is the deterministic simulator. Only allocate() may ask it
  // for a result, and only after fixing a branch and remaining limit.
  for(const steps of Object.values(data.records))for(const h of steps){
    if(!h.data)continue
    const k=h.request.arm
    if(cache.has(k))assert.equal(cache.get(k).hash,h.data.hash)
    cache.set(k,h.data)
  }
  const restore=installKnownForts(M)
  function runner(arm){
    const once=arm.startsWith('once/'),name=arm.slice(5)
    const point=once?pts.find(p=>p.options[name]):undefined
    return {dispose(){},advance(limit,until){
      assert.equal(until,Infinity)
      let result=cache.get(arm)
      if(!result){
        const input=digest([env.key,task,arm,base.hash,limit])
        const file=join(dir,'games',input+'.json.gz')
        if(!existsSync(file)){
          assert.ok(!locked,'Missing trial')
          const game=start(M,proof,{arm,point})
          try{
            const step=game.advance(limit)
            compress(file,{step,link:digest([input,step])})
          }finally{game.dispose()}
        }
        const {step,link}=packed(file)
        assert.equal(link,digest([input,step]))
        assert.equal(step.spent,step.offset)
        assert.ok(step.spent<=limit&&step.ended===!!step.data)
        if(!step.ended){assert.equal(step.spent,limit);return step}
        result=step.data
        cache.set(arm,result)
      }
      if(result.trace.length>limit)return {offset:limit,spent:limit,ended:false}
      const t=once?single(base,seat,point,name,result):multi(base,seat,arm,obs,result)
      records[arm]={win:t.win,hash:t.hash,rounds:t.rounds,losses:t.losses,actions:t.actions}
      return {offset:t.actions,spent:t.actions,ended:true,win:t.win,hash:t.hash}
    }}
  }
  try{
    const outcomes={}
    for(const [key,plan] of Object.entries(plans)){
      const full=allocate(q,plan,null,'reference',caps.at(-1)*original.actions,runner)
      // Smaller budgets are strict prefixes of this same search.
      for(const n of caps){
        const budget=n*original.actions
        let index=0
        const row=outcomes[n]??={}
        row[key]=allocate(q,plan,null,'reference',budget,arm=>({dispose(){},advance(limit){
          const t=full.log[index++]
          assert.equal(arm,t.arm)
          if(!t.ended||limit<t.spent)return {offset:limit,spent:limit,ended:false}
          return {offset:t.spent,spent:t.spent,ended:true,win:t.win,hash:t.hash}
        }}))
        if(n===caps.at(-1))assert.deepEqual(row[key],full)
      }
    }
    assert.deepEqual(outcomes[2].reference,data.methods.reference)
    return {i,seat,players,original,paired,records,outcomes}
  }finally{restore()}
}
if(workerData?.startsWith?.(tag+'/')){
  const env=setup(),M=runtime()
  assert.equal(workerData,tag+'/'+env.key)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({j,locked})=>run(M,env,j,locked))
}
export async function compare({threads=3,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const release=verify?()=>{}:lock(dir)
  try{
    const env=setup(),locked=verify||existsSync(join(dir,'summary.json'))
    write(dir,'plan',env.plan,locked)
    const jobs=env.db.tasks.map((t,j)=>({j,locked})).sort((a,b)=>
      env.db.tasks[b.j].players-env.db.tasks[a.j].players)
    const result=await batch(new URL(import.meta.url),tag+'/'+env.key,jobs,null,threads)
    const rows=result.filter(Boolean).sort((a,b)=>a.i-b.i||a.seat-b.seat)
    assert.equal(rows.length,env.previous.losses)
    write(dir,'seats',rows,locked)
    const curves=caps.map(n=>{
      const group=rows.map(t=>({methods:t.outcomes[n]}))
      return {n,reference:summary(group,'reference'),paired:summary(group,'paired')}
    })
    assert.deepEqual(curves[1].reference,env.previous.reference)
    const stats={key:env.key,hash:digest(rows),losses:rows.length,curves}
    write(dir,'summary',stats,locked)
    console.log(JSON.stringify({dir,...stats}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await compare(v)
}
