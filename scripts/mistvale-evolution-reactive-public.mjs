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
import {resolve,shared} from './mistvale-evolution-reactive-format.mjs'
import {bank} from './mistvale-evolution-reactive-bank.mjs'
import {winningMenus} from './mistvale-evolution-reactive-league.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'
import {mergeDir,mergeVersion} from './mistvale-evolution-reactive-merge.mjs'

const dir=join(location,'public'),tag='reactive-public/'
const file=j=>join(dir,'games',label(j.task)+'-'+j.stream+'.json.gz')
export const publicVersion=()=>digest([mergeVersion(),version(['format','public'].map(
  n=>'mistvale-evolution-reactive-'+n+'.mjs'))])
if(workerData?.startsWith?.(tag)){
  const config=read(join(dir,'config.json')),key=digest(config)
  assert.equal(config.source,publicVersion())
  assert.equal(workerData,tag+key)
  const fit=plan(true),hard=hardBank({worker:true})
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const proof=fit.tasks.some(t=>label(t)===label(job.task))?fit.load(job.task).proof:hard.load(job.task)
    const g=playRules(proof,job.stream,shared(config.policy))
    assert.ok(g.win)
    assert.equal(g.hash,job.hash)
    const trace=g.trace
    assert.ok(!existsSync(file(job)))
    compress(file(job),{trace,hash:digest([key,job,trace])})
    return trace.length
  })
}
export async function repair({threads=10,verify=false}={}){
  const {paths,key:base}=await bank({verify:true})
  const parent=read(join(mergeDir(8),'config.json'))
  assert.equal(parent.source,mergeVersion())
  assert.equal(parent.training,base)
  assert.equal(digest(parent),read(join(mergeDir(8),'summary.json')).key)
  assert.equal(parent.league,digest(read(join(location,'league','until-8.json'))))
  for(const {task,menus,trace} of winningMenus(8))paths.push({task,menus,stream:0,hash:traceHash(trace)})
  const jobs=paths.map(({task,stream,hash})=>({task,stream,hash}))
  assert.deepEqual(jobs.map(j=>j.hash).sort(),parent.accepted.concat(parent.skipped).map(j=>j.hash).sort())
  const policy=resolve(paths.map(p=>p.menus))
  assert.ok(policy)
  const config={source:publicVersion(),parent:digest(parent),policy,accepted:jobs}
  const key=digest(config)
  console.log('Public fields',policy.split)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    write(dir,'policy',policy,verify)
    for(const p of paths){
      const choose=shared(policy)
      for(const m of p.menus)assert.equal(choose(m.kind,m.plans),m.choice)
    }
    const missing=jobs.filter(t=>!existsSync(file(t)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=jobs.map(job=>{
      const {hash,trace}=packed(file(job))
      assert.equal(hash,digest([key,job,trace]))
      assert.equal(job.hash,traceHash(trace))
      return {id:label(job.task)+'-'+job.stream,hash,actions:trace.length}
    })
    const summary={key,accepted:jobs.length,maps:new Set(jobs.map(j=>label(j.task))).size,
      actions:games.reduce((n,g)=>n+g.actions,0),bytes:Buffer.byteLength(JSON.stringify(policy))}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await repair(v))
}
