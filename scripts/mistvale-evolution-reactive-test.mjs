// Paired direct games only. Freeze all policies before opening any test
// stream. Reuse a simulated game only when every public decision is equal.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {plan,write} from './mistvale-evolution-reactive-fit.mjs'
import {controller} from './mistvale-evolution-reactive-policy.mjs'
import {follows} from './mistvale-evolution-reactive-grow.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {summarize} from './mistvale-evolution-reactive-stats.mjs'

const tag='reactive-test/',dir=join(location,'test')
const file=({task,stream})=>join(dir,'games',label(task)+'-'+stream+'.json.gz')
const names=['baseline','recipe','general','learned']
function freeze(worker){
  const fit=plan(worker),book=read(join(location,'fit','summary.json'))
  assert.equal(book.key,fit.key)
  assert.deepEqual(book.games.map(g=>g.id),fit.tasks.map(label))
  const streams=fit.config.test
  for(const s of streams)assert.ok(s>3&&!fit.config.streams.includes(s))
  const config={source:version(['test','stats'].map(n=>'mistvale-evolution-reactive-'+n+'.mjs')),
    frozen:digest(book),streams}
  const cache=new Map()
  function load(t){
    const id=label(t)
    if(!cache.has(id)){
      const {proof,record,data,hash}=fit.result(t)
      const frozen=book.games.find(g=>g.id===id)
      assert.equal(hash,frozen.hash)
      assert.equal(digest(record.policy),digest(frozen.policy))
      cache.set(id,{proof,policies:{recipe:{steps:data.steps,rules:[]},general:fit.seed(data),learned:record.policy}})
    }
    return cache.get(id)
  }
  const jobs=fit.order.flatMap(task=>streams.map(stream=>({task,stream})))
  return {jobs,config,key:digest(config),load}
}
function compare({proof,policies},stream){
  const saved={},games={}
  for(const name of names){
    const policy=policies[name]
    const same=policy&&Object.keys(games).find(k=>k!=='baseline'&&follows(policy,games[k].menus))
    if(same){saved[name]={reuse:same};continue}
    const game=playRules(proof,stream,policy?controller(policy):null)
    const {combat,terrain,trace,hash,win,result}=game
    games[name]=game
    saved[name]={combat,terrain,trace,hash,win,result}
  }
  return saved
}
function check({task,stream},proof,saved){
  let actions=0,runs=0
  const results={}
  for(const k of names){
    const s=saved[k]
    if(s.reuse){
      assert.ok(results[s.reuse]&&s.reuse!=='baseline')
      results[k]=results[s.reuse]
    }else{
      assert.equal(s.win,s.result.winner===proof.row.seat)
      assert.equal(s.hash,traceHash(s.trace))
      assert.equal(s.terrain,proof.row.terrain)
      results[k]={win:s.win,hash:s.hash,timeout:s.result.reason==='timeout',actions:s.trace.length}
      assert.equal(s.combat,saved.baseline.combat)
      runs++
      actions+=s.trace.length
    }
  }
  return {stage:task.stage,i:task.i,players:proof.row.config.sides,stream,combat:saved.baseline.combat,
    runs,actions,results}
}
if(workerData?.startsWith?.(tag)){
  const {load,key}=freeze(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const bundle=load(job.task)
    const saved=compare(bundle,job.stream)
    check(job,bundle.proof,saved)
    assert.ok(!existsSync(file(job)))
    compress(file(job),{saved,hash:digest([key,job,saved])})
    return job.stream
  })
}
export async function testPolicies({threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {jobs,config,key,load}=freeze(false)
  for(const {task} of jobs)load(task)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const pending=jobs.filter(j=>!existsSync(file(j)))
    if(pending.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,pending,null,threads)
    }
    const games=jobs.map(job=>{
      const {saved,hash}=packed(file(job))
      assert.equal(hash,digest([key,job,saved]))
      return {...check(job,load(job.task).proof,saved),hash}
    })
    for(const group of Map.groupBy(games,label).values())
      assert.equal(new Set(group.map(g=>g.combat)).size,config.streams.length)
    const report=(a,b,c)=>summarize(games.map(({stage,i,players,stream,results:r})=>({
      stage,i,players,stream,baseline:r[a].win,recipe:r[b].win,learned:r[c].win,changed:r[b].hash!==r[c].hash
    })))
    const total=k=>games.reduce((s,g)=>s+g[k],0)
    const main=report('baseline','recipe','learned'),ablation=report('recipe','general','learned')
    const timeouts=Object.fromEntries(names.map(k=>[k,games.filter(g=>g.results[k].timeout).length]))
    const summary={key,main,ablation,timeouts,actions:total('actions'),runs:total('runs')}
    write(dir,'summary',{...summary,games},verify)
    return {...summary,main:{...main,byPlayers:undefined},ablation:{...ablation,byPlayers:undefined}}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await testPolicies(v))
}
