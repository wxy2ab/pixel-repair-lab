// Recover an executable controller and the public opportunities on each
// certified winning trajectory. Exclude over-budget and repeated maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {withAdaptive} from './mistvale-evolution-adaptive-menu.mjs'
import {recorder,executeRecipe} from './mistvale-evolution-adaptive-recipe.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {reactiveInput} from './mistvale-evolution-reactive-input.mjs'

const M=runtime(),tag='reactive-source/'
export const location=join(root,'training/mistvale/evolution/reactive')
const dir=join(location,'source')
export const label=t=>t.stage+'-'+t.i
const file=t=>join(dir,'games',label(t)+'.json.gz')
export const fingerprint=()=>digest([simulation(),version(['known-forts','sortie','confirm','recruit-menu',
  'adaptive-town','adaptive-menu','adaptive-input','adaptive-tree','adaptive-planner','adaptive-recipe',
  'adaptive-driver','reactive-input','reactive-source'].map(n=>'mistvale-evolution-'+n+'.mjs'))])

function recover({row,pool,edits,outcome,arm}){
  const menus=[],r=recorder()
  const replay=withAdaptive(()=>{
    const controller=M.v1313Turn
    M.v1313Turn=(v,m,...args)=>{
      if(!m?.decide)return controller(v,m,...args)
      return controller(v,{...m,decide(kind,plans,natural){
        const choice=m.decide(kind,plans,natural)
        if(kind.startsWith('edit-')){
          r.record(kind,plans,natural,choice)
          menus.push({kind,plans,choice})
        }
        return choice
      }},...args)
    }
    return confirm(row,pool,edits,outcome)
  })
  return {arm,menus,steps:r.steps,trace:replay.trace}
}
export function sourceFor(task,input,key){
  const proof=input.load(task),{data,hash}=packed(file(task))
  assert.equal(digest([key,task,data]),hash)
  assert.equal(traceHash(data.trace),proof.outcome.hash)
  assert.equal(data.steps.length,proof.edits.length)
  assert.equal(data.arm,proof.arm)
  const policy=executeRecipe(data.steps)
  for(const {kind,plans,choice} of data.menus)assert.equal(policy.decide(kind,plans),choice)
  assert.equal(policy.used(),data.steps.length)
  return {proof,data,hash}
}
export function prepared(worker=false){
  const input=reactiveInput({worker})
  const config={source:fingerprint(),input:input.hash,tasks:input.tasks}
  return {input,config,key:digest(config)}
}
if(workerData?.startsWith?.(tag)){
  const {input,key}=prepared(true)
  assert.equal(key,workerData.slice(tag.length))
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const data=recover(input.load(task))
    assert.ok(!existsSync(file(task)))
    compress(file(task),{data,hash:digest([key,task,data])})
    return label(task)
  })
}
export async function sources({threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {input,config,key}=prepared()
  const unlock=verify?()=>{}:lock(dir)
  function write(name,value){
    const p=join(dir,name+'.json')
    if(verify||existsSync(p))assert.equal(digest(read(p)),digest(value))
    else save(p,value)
  }
  try{
    write('config',config)
    const missing=input.tasks.filter(t=>!existsSync(file(t)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=input.tasks.map(t=>{
      const {data,hash}=sourceFor(t,input,key)
      return {id:label(t),hash,steps:data.steps,menus:data.menus.length,actions:data.trace.length}
    })
    const sum=k=>games.reduce((s,t)=>s+t[k],0)
    const summary={key,maps:games.length,actions:sum('actions'),menus:sum('menus'),
      edits:games.reduce((s,t)=>s+t.steps.length,0)}
    write('summary',{...summary,games})
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await sources(v))
}
