// A training-only bank of original witnesses and certified fitted wins.
// No held-out stream is opened. Each recovered menu stays in game order.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {plan,write} from './mistvale-evolution-reactive-fit.mjs'
import {controller} from './mistvale-evolution-reactive-policy.mjs'
import {follows} from './mistvale-evolution-reactive-grow.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'

const dir=join(location,'bank'),tag='reactive-bank/'
const file=({task,stream})=>join(dir,'games',label(task)+'-'+stream+'.json.gz')
function input(worker){
  const fit=plan(worker),book=read(join(location,'fit','summary.json'))
  assert.equal(book.key,fit.key)
  assert.deepEqual(book.games.map(g=>g.id),fit.tasks.map(label))
  const config={source:version([import.meta.url,'mistvale-evolution-rank-cache.mjs']),
    fit:digest(book),streams:fit.config.streams}
  function load(task){
    const item=fit.result(task),id=label(task)
    assert.deepEqual(book.games.find(g=>g.id===id),{id,hash:item.hash,stats:item.stats,policy:item.record.policy})
    return item
  }
  return {fit,config,key:digest(config),load}
}
function store(job,key,game){
  assert.ok(!existsSync(file(job)))
  compress(file(job),{game,hash:digest([key,job,game])})
}
function check(job,game,seat){
  assert.equal(game.result.winner,seat)
  assert.equal(game.hash,job.hash)
  assert.equal(traceHash(game.trace),job.hash)
  for(const {kind,plans,choice,offset,round} of game.menus){
    assert.ok(Number.isInteger(choice)&&plans[choice]&&kind.startsWith('edit-'))
    const [k,r,action]=game.trace[offset]
    assert.equal(k,seat)
    assert.equal(r,round)
    if(kind!=='edit-axis')assert.equal(digest(plans[choice].plan.actions),digest([action]))
  }
}
if(workerData?.startsWith?.(tag)){
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  const {load,config,key}=input(true)
  assert.equal(workerData,tag+key)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {proof,record}=load(job.task)
    const target=record.final[config.streams.indexOf(job.stream)]
    assert.ok(target?.win&&target.hash===job.hash)
    const game=playRules(proof,job.stream,controller(record.policy))
    assert.ok(game.win&&game.terrain===proof.row.terrain)
    check(job,game,proof.row.seat)
    store(job,key,game)
    return game.hash
  })
}

export async function bank({verify=false,threads=6}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  const {fit,config,key,load}=input(false)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const sources=[],wins=[],metadata=new Map()
    for(const task of fit.tasks){
      const {proof,data,record}=load(task)
      const job={task,stream:0,hash:proof.outcome.hash}
      sources.push(job)
      metadata.set(label(task),{seat:proof.row.seat,policy:record.policy,original:digest(data.menus)})
      if(!verify&&!existsSync(file(job)))store(job,key,{menus:data.menus})
      for(const [i,stream] of config.streams.entries()){
        const final=record.final[i]
        if(final.win)wins.push({task,stream,hash:final.hash})
      }
    }
    assert.equal(sources.length,26)
    assert.equal(wins.length,29)
    const pending=fit.order.flatMap(t=>wins.filter(j=>j.task===t&&!existsSync(file(j))))
    if(pending.length){
      assert.ok(!verify,'Missing training replays')
      await batch(new URL(import.meta.url),tag+key,pending,null,threads)
    }
    const paths=[],games=[]
    for(const job of [...sources,...wins]){
      const {task,stream}=job,{game,hash}=packed(file(job)),id=label(task)
      const {seat,policy,original}=metadata.get(id)
      assert.equal(hash,digest([key,job,game]))
      if(stream)check(job,game,seat)
      else assert.equal(digest(game.menus),original)
      assert.ok(follows(policy,game.menus))
      paths.push({...job,menus:game.menus})
      games.push({id,stream,hash,trace:job.hash,menus:game.menus.length,
        edits:game.menus.filter(m=>m.choice).length})
    }
    const sum=k=>games.reduce((n,g)=>n+g[k],0)
    const summary={key,original:sources.length,replayed:wins.length,menus:sum('menus'),edits:sum('edits'),games}
    write(dir,'summary',summary,verify)
    return {paths,key:digest(summary)}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  const {paths,key}=await bank(v)
  console.log({paths:paths.length,key,menus:paths.reduce((n,p)=>n+p.menus.length,0)})
}
