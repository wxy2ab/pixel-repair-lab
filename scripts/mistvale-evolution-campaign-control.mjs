// Paired development controls. Commit each seat independently, without
// publishing outcomes or aggregate performance during candidate selection.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {shared as dispatch} from './mistvale-evolution-reactive-format.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'
import {campaignPanel} from './mistvale-evolution-campaign-panel.mjs'

const dir=join(home,'control'),tag='campaign-control/'
const file=t=>join(dir,'games',t.i+'-'+t.seat+'.json.gz')
const keep=()=>0

function checkGame(proof,game,pick){
  assert.equal(game.terrain,proof.row.terrain)
  assert.ok(game.win===(game.result.winner===proof.row.seat),'Inconsistent result')
  assert.equal(traceHash(game.trace),game.hash)
  let previous=-1
  for(const m of game.menus){
    const {offset,round,kind,plans,choice}=m
    assert.ok(Number.isSafeInteger(offset)&&offset>=previous&&offset<game.trace.length)
    previous=offset
    const [seat,r,order]=game.trace[offset]
    assert.equal(seat,proof.row.seat)
    assert.equal(r,round)
    assert.ok(kind.startsWith('edit-')&&plans.length>1&&plans[0].name==='keep')
    assert.ok(Number.isInteger(choice)&&plans[choice])
    assert.equal(choice,pick(kind,plans,0))
    if(kind!=='edit-axis')assert.equal(digest(plans[choice].plan.actions),digest([order]))
  }
}

function firstEdit(policy,menus){
  const pick=dispatch(policy)
  return menus.findIndex(m=>pick(m.kind,m.plans,0)!==0)
}
function checkPair(proof,policy,{base,shared,at}){
  checkGame(proof,base,keep)
  checkGame(proof,shared,dispatch(policy))
  assert.equal(base.combat,shared.combat)
  assert.equal(at,firstEdit(policy,base.menus))
  if(at<0){
    assert.equal(digest(base),digest(shared))
    return
  }
  assert.equal(shared.menus.findIndex(m=>m.choice!==0),at)
  const {offset}=base.menus[at]
  assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(shared.trace.slice(0,offset)))
  for(let i=0;i<=at;i++){
    assert.equal(digest({...shared.menus[i],choice:0}),digest(base.menus[i]))
  }
}

function prepare(worker){
  const panel=campaignPanel({worker}),{shared:policy,source}=core()
  const config={input:panel.hash,source,policy:digest(policy),tasks:panel.tasks,
    scripts:version([import.meta.url,'mistvale-evolution-campaign-panel.mjs',
      'mistvale-evolution-reactive-format.mjs','mistvale-evolution-rank-cache.mjs'])}
  const key=digest(config)
  function load(task){
    const proof=panel.load(task),{data,hash}=packed(file(task))
    assert.equal(hash,digest([key,task,data]))
    checkPair(proof,policy,data)
    return {base:data.base,shared:data.shared,proof,hash}
  }
  return {panel,config,policy,api:{key,tasks:panel.tasks,load}}
}
export function controls({worker=false}={}){
  return prepare(worker).api
}
if(workerData?.startsWith?.(tag)){
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  const {panel,policy,api:{key}}=prepare(true)
  assert.equal(workerData,tag+key)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const proof=panel.load(task)
    const base=playRules(proof,0,keep)
    const at=firstEdit(policy,base.menus)
    // Only a complete sequence of natural choices certifies equivalence.
    const shared=at<0?base:playRules(proof,0,dispatch(policy))
    const data={base,shared,at}
    checkPair(proof,policy,data)
    assert.ok(!existsSync(file(task)))
    compress(file(task),{data,hash:digest([key,task,data])})
    return true
  })
}
export async function run({threads=5,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {config,api:{tasks,key,load}}=prepare(false)
  assert.equal(tasks.length,72)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const missing=tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    if(missing.length){
      assert.ok(!verify,'Incomplete development controls')
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=tasks.map(task=>({task,hash:load(task).hash}))
    write(dir,'summary',{key,games},verify)
    return {key,seats:games.length}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  console.log(await run(v))
}
