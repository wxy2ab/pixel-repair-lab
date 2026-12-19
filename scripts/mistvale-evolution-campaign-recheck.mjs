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
import {campaignInput} from './mistvale-evolution-campaign-input.mjs'
import {campaign,matchesPath} from './mistvale-evolution-campaign-policy.mjs'
import {evolve} from './mistvale-evolution-campaign-search.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'

// Test the shortest switches of a winning controller under common random
// numbers. All trials here are direct games, with no optimization hooks.
const tag='campaign-recheck/',dirFor=k=>join(home,'recheck',String(k))
const file=(dir,j)=>join(dir,'games',label(j.task)+'-'+j.stream+'-'+j.arm+'.json.gz')
function variations(row){
  const winner=row.at(-1),p=winner.program
  const result={ordinary:{base:'keep'},shared:row[0].program,parent:row[winner.parent].program,whole:p}
  for(const field of Object.keys(p)){
    const ablation={...p}
    if(field==='base')ablation.base='keep'
    else delete ablation[field]
    result['drop-'+field]=ablation
  }
  return result
}
function setup(){
  const {source,shared}=core()
  const input=campaignInput({worker:true})
  const key=digest([source,shared,input.hash,version([import.meta.url])])
  return {key,shared,input}
}
if(workerData?.startsWith?.(tag)){
  const [,k,stamp]=workerData.split('/'),dir=dirFor(k),{key,input,shared}=setup()
  assert.equal(stamp,key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const proof=input.load(job.task),events=[]
    const pick=campaign(shared,job.program,events)
    const {win,result,trace,hash,terrain}=playRules(proof,job.stream,pick)
    const data={win,result,trace,hash,terrain,events}
    assert.ok(!existsSync(file(dir,job)))
    compress(file(dir,job),{data,hash:digest([key,job,data])})
    return hash
  })
}
export async function confirm({until=6,verify=false,threads=8}={}){
  const {rows,study,hash}=await evolve({until,verify:true})
  const {key}=setup(),dir=dirFor(until)
  const jobs=[]
  for(const [i,row] of rows.entries())if(row.at(-1).win){
    const task=study.tasks[i]
    for(const stream of [0,1,2,3,4])for(const [arm,program] of Object.entries(variations(row))){
      jobs.push({task,stream,arm,program})
    }
  }
  const unlock=verify?()=>{}:lock(dir)
  try{
    const config={key,search:hash,jobs}
    write(dir,'config',config,verify)
    const missing=jobs.filter(j=>!existsSync(file(dir,j)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+until+'/'+key,missing,null,threads)
    }
    const games=jobs.map(j=>{
      const {data,hash}=packed(file(dir,j))
      assert.equal(hash,digest([key,j,data]))
      assert.equal(data.hash,traceHash(data.trace))
      const i=study.tasks.findIndex(t=>label(t)===label(j.task)),row=rows[i]
      const proof=study.proofs[i]
      assert.equal(data.terrain,proof.row.terrain)
      assert.equal(data.win,data.result.winner===proof.row.seat)
      assert.ok(matchesPath(j.program,data.events))
      if(!j.stream){
        const last=row.at(-1)
        const prior={ordinary:proof.row.root,shared:row[0],parent:row[last.parent],whole:last}[j.arm]
        if(prior)assert.equal(data.hash,prior.hash)
        if(j.arm==='whole')assert.ok(data.win)
      }
      return {id:label(j.task),stream:j.stream,arm:j.arm,win:data.win,timeout:data.result.reason==='timeout',
        actions:data.trace.length,trace:data.hash,changes:data.events.filter(e=>e.choice).length,hash}
    })
    const results={}
    for(const [id,instances] of Map.groupBy(games,g=>g.id)){
      const whole=instances.filter(t=>t.arm==='whole')
      results[id]=Object.fromEntries([...Map.groupBy(instances,t=>t.arm)].map(([arm,list])=>[arm,{
        original:list[0].win,fresh:list.slice(1).filter(t=>t.win).length,
        changes:list.filter((t,k)=>t.trace!==whole[k].trace).length
      }]))
    }
    const summary={key:digest(config),actions:games.reduce((s,t)=>s+t.actions,0),results}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  console.log(JSON.stringify(await confirm(v)))
}
