import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {prepared,sourceFor,label,location} from './mistvale-evolution-reactive-source.mjs'
import {generalize} from './mistvale-evolution-reactive-generalize.mjs'
import {fit,inspect} from './mistvale-evolution-reactive-search.mjs'

const tag='reactive-fit/',dir=join(location,'fit')
const file=t=>join(dir,'games',label(t)+'.json.gz')
export function write(dir,name,value,verify=false){
  const path=join(dir,name+'.json')
  if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Archive changed '+name)
  else save(path,value)
}
export function plan(worker=false){
  const base=prepared(worker)
  const source=version(['policy','grow','search','play','fit','generalize'].map(n=>
    'mistvale-evolution-reactive-'+n+'.mjs').concat('mistvale-evolution-kernel.mjs'))
  const panel=read(join(location,'source','summary.json'))
  assert.equal(panel.key,base.key)
  assert.deepEqual(panel.games.map(t=>t.id),base.input.tasks.map(label))
  const config={source,panel:digest(panel),streams:[4,5],count:4,test:[6,7,8]}
  const seed=data=>({steps:generalize(data),rules:[]})
  const tasks=base.input.tasks,key=digest(config)
  const order=tasks.toSorted((a,b)=>size(b)-size(a))
  function size(t){return panel.games.find(g=>g.id===label(t)).actions}
  function load(t){
    const bundle=sourceFor(t,base.input,base.key)
    assert.equal(panel.games.find(g=>g.id===label(t)).hash,bundle.hash)
    return bundle
  }
  function result(t){
    const {proof,data,hash:parent}=load(t),{record,hash}=packed(file(t))
    assert.equal(hash,digest([key,t,parent,record]))
    const stats=inspect(record,data,proof.row.seat,config.streams,config.count,seed(data))
    return {proof,data,parent,record,stats,hash}
  }
  return {tasks,order,config,key,seed,load,result}
}
if(workerData?.startsWith?.(tag)){
  const {load,config,key,seed}=plan(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,t=>{
    const {data,proof,hash:parent}=load(t)
    const record=fit(proof,data,config.streams,config.count,seed(data))
    const stats=inspect(record,data,proof.row.seat,config.streams,config.count,seed(data))
    assert.ok(!existsSync(file(t)))
    compress(file(t),{record,hash:digest([key,t,parent,record])})
    console.log(label(t),stats.kept,'+',stats.gained,'trials',stats.trials,'actions',stats.actions)
    return label(t)
  })
}
export async function learn({verify=false,threads=10}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const {order,tasks,config,key,result}=plan()
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const missing=order.filter(t=>!existsSync(file(t)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=tasks.map(t=>{
      const {record,stats,hash}=result(t)
      return {id:label(t),hash,stats,policy:record.policy}
    })
    const sum=field=>games.reduce((s,g)=>s+g.stats[field],0)
    const summary={key,maps:games.length,episodes:games.length*config.streams.length,
      improved:games.filter(g=>g.stats.gained>0).length,
      ...Object.fromEntries(Object.keys(games[0].stats).map(k=>[k,sum(k)]))}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await learn(v))
}
