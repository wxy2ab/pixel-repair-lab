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
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {fingerprint,prepared} from './mistvale-evolution-reactive-source.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'
import {transferInput} from './mistvale-evolution-reactive-transfer-input.mjs'

const tag='reactive-control/',dir=join(location,'control')
const file=t=>join(dir,'games',label(t)+'.json.gz')
export function controls(worker=false){
  const input=transferInput({worker})
  const source=version(['control','play','transfer-input','hard','fit'].map(n=>'mistvale-evolution-reactive-'+n+'.mjs'))
  const config={engine:fingerprint(),source,input:input.hash,tasks:input.tasks}
  const key=digest(config)
  function load(task){
    const proof=input.load(task),{game,hash}=packed(file(task))
    assert.equal(hash,digest([key,task,game]))
    assert.equal(game.hash,traceHash(game.trace))
    assert.ok(game.menus.every(m=>m.choice===0))
    assert.equal(game.terrain,proof.row.terrain)
    assert.equal(game.win,game.result.winner===proof.row.seat)
    return {proof,game,hash}
  }
  return {input,key,config,load}
}
if(workerData?.startsWith?.(tag)){
  const {input,key}=controls(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const game=playRules(input.load(task),0,()=>0)
    assert.ok(!existsSync(file(task)))
    compress(file(task),{game,hash:digest([key,task,game])})
    return label(task)
  })
}
export async function controlPanel({threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {key,config,load,input}=controls(),previous=prepared(true),hard=hardBank({worker:true})
  const terrains=new Set(),seeds=new Set()
  for(const source of [previous.input,hard])for(const t of source.tasks){
    const {row}=source.load(t)
    terrains.add(row.terrain)
    seeds.add(row.config.seed)
  }
  const sizes=new Map()
  for(const t of input.tasks){
    const {row}=input.load(t)
    assert.ok(!terrains.has(row.terrain)&&!seeds.has(row.config.seed),'Transfer overlap')
    sizes.set(t,row.trace.length)
  }
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const missing=input.tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>sizes.get(b)-sizes.get(a))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=input.tasks.map(t=>{
      const {hash,game,proof}=load(t)
      return {id:label(t),hash,actions:game.trace.length,same:proof.row.root.hash===game.hash}
    })
    const summary={key,checked:terrains.size,games}
    write(dir,'summary',summary,verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  const {games,key,checked}=await controlPanel(v)
  console.log({key,checked,maps:games.length,same:games.filter(t=>t.same).length})
}
