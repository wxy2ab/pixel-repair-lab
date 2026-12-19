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
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {plan,write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {synthesize,dispatch} from './mistvale-evolution-reactive-union.mjs'
import {bank} from './mistvale-evolution-reactive-bank.mjs'
import {league,winningMenus} from './mistvale-evolution-reactive-league.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'

const tag='reactive-merge/'
export const mergeDir=k=>join(location,'merge',String(k))
const id=p=>label(p.task)+'-'+p.stream
const file=(dir,p)=>join(dir,'games',id(p)+'.json.gz')
export const mergeVersion=()=>version(['merge','union','bank','league','hard','play','fit','source']
  .map(n=>'mistvale-evolution-reactive-'+n+'.mjs'))
export function compile(paths){
  const list=paths.map(p=>p.menus)
  const take=p=>({task:p.task,stream:p.stream,hash:p.hash})
  const accepted=[],skipped=[]
  let policy=synthesize(list)
  if(policy)accepted.push(...paths.map(take))
  else{
    const retained=[]
    for(const [i,p] of paths.entries()){
      const next=synthesize([...retained,list[i]])
      if(!next){skipped.push(take(p));continue}
      policy=next
      retained.push(list[i])
      accepted.push(take(p))
    }
  }
  assert.ok(policy&&accepted.length)
  return {policy,accepted,skipped}
}
function loadProof(){
  const p=plan(true),hard=hardBank({worker:true})
  const known=new Set(p.tasks.map(label))
  return task=>known.has(label(task))?p.load(task).proof:hard.load(task)
}
if(workerData?.startsWith?.(tag)){
  const [,k,key]=workerData.split('/'),dir=mergeDir(k)
  const config=read(join(dir,'config.json'))
  assert.equal(config.source,mergeVersion())
  assert.equal(digest(config),key)
  const load=loadProof(),M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const proof=load(job.task)
    const game=playRules(proof,job.stream,dispatch(config.policy))
    assert.ok(game.win)
    assert.equal(game.hash,job.hash)
    const result={terrain:game.terrain,trace:game.trace,winner:game.result.winner,seat:proof.row.seat}
    assert.ok(!existsSync(file(dir,job)))
    compress(file(dir,job),{result,hash:digest([key,job,result])})
    return job.hash
  })
}

// A witness incompatible with the current observations stays archived.
// Grow in acquisition order. No map index is passed to the dispatcher.
export async function merge({until=8,threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {paths,key:training}=await bank({verify:true})
  await league({until,verify:true})
  const extra=winningMenus(until)
  const byMap=new Map(extra.map(p=>[label(p.task),p]))
  const book=read(join(location,'league','until-'+until+'.json'))
  for(const game of book.games.filter(g=>byMap.has(g.id)).sort((a,b)=>a.history.length-b.history.length)){
    const {task,menus,trace}=byMap.get(game.id)
    paths.push({task,stream:0,hash:traceHash(trace),menus})
  }
  const built=compile(paths),dir=mergeDir(until)
  const config={source:mergeVersion(),training,league:digest(book),...built}
  const key=digest(config),jobs=built.accepted
  assert.equal(new Set(paths.map(id)).size,paths.length)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    write(dir,'policy',config.policy,verify)
    const missing=jobs.filter(job=>!existsSync(file(dir,job)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+until+'/'+key,missing,null,threads)
    }
    const load=loadProof()
    const games=jobs.map(job=>{
      const {result,hash}=packed(file(dir,job))
      assert.equal(digest([key,job,result]),hash)
      const {row}=load(job.task)
      assert.equal(result.seat,row.seat)
      assert.equal(result.winner,row.seat)
      assert.equal(result.terrain,row.terrain)
      assert.equal(traceHash(result.trace),job.hash)
      return {id:id(job),hash,actions:result.trace.length}
    })
    const summary={key,until,accepted:jobs.length,maps:new Set(jobs.map(j=>label(j.task))).size,
      skipped:built.skipped.map(id),actions:games.reduce((s,g)=>s+g.actions,0),
      bytes:Buffer.byteLength(JSON.stringify(config.policy))}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  console.log(await merge(v))
}
