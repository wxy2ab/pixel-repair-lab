// Fresh, single-shot paired games. Workers load public rules and the two
// frozen policies only. No Entry, control trajectory or replay label.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {home,setup,indices,control,match,inspect,load,run as controls} from './mistvale-evolution-guardrail-games.mjs'
import {pair,audit} from './mistvale-evolution-guardrail-pairs.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {pilot} from './mistvale-evolution-pressure-policy.mjs'

const url=new URL(import.meta.url),tag='guardrail-pressure/'
const revision=version([url.href,...['guardrail-games','guardrail-pairs','pressure-fit','pressure-policy',
  'pressure','contact-field','vigil-intent-signal','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const folder=join(home,'pressure')

export function prepare(worker=false){
  const {key,plan:training,model}=frozen(),used=new Set(training.maps)
  assert.equal(used.size,108)
  const envs=indices.map(i=>setup(i,worker))
  const plan={revision,key,training:digest(training),model:digest(model),indices,
    controls:envs.map(e=>e.key),opponent:envs[0].config.opponent,stream:0}
  const id=digest(plan)
  const jobs=envs.flatMap(e=>e.jobs.map(({task,j})=>{
    const file=join(home,'dev-'+e.index,'pressure','games',task.i+'-'+task.seat+'.json.gz')
    return {task,j,index:e.index,key:digest([id,e.key,task]),file}
  }))
  assert.equal(new Set(jobs.map(t=>t.key)).size,216)
  assert.equal(new Set(jobs.map(t=>t.file)).size,216)
  if(!worker){
    const maps=envs.flatMap(e=>e.maps.map(t=>e.input.load(t.task).row.terrain))
    assert.equal(new Set(maps).size,72)
    assert.ok(maps.every(k=>!used.has(k)),'Training or calibration terrain in development')
  }
  return {id,model,plan,envs,jobs}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),db=prepare(true)
  assert.equal(workerData,tag+db.id+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,n=>{
    const {task,index,file,key}=db.jobs[n],env=db.envs.find(e=>e.index===index)
    const proof=env.input.load(task)
    const data=match(M,proof,env.weights.policy,ctx=>
      pilot(M,{fallback:control(ctx),notify:ctx.notify},db.model))
    inspect(proof,data)
    const link=digest([key,proof,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}

export function unpack(db,job){
  const {index,j,key,file}=job,env=db.envs.find(t=>t.index===index)
  const {proof,data:base,row}=load(env,env.jobs[j])
  const {data,link}=packed(file)
  assert.equal(link,digest([key,proof,data]))
  const results=pair(proof,base,data)
  assert.deepEqual(results.results.shared,row.shared)
  if(results.change){
    const {x,before,after,gain}=data.events[0]
    assert.ok(x.length&&x.every(Number.isFinite))
    Object.assign(results.change,{before,after,gain,features:digest(x)})
  }
  return {proof,base,data,row:{index,j,...results,controlLink:row.link,link}}
}
function finalize(db,source,verify){
  const rows=db.jobs.map(t=>unpack(db,t).row)
  const groups=indices.map((index,j)=>{
    const block=rows.filter(t=>t.index===index)
    const summary={id:db.id,index,source:source.blocks[j].hash,...audit(block,[index])}
    const dir=join(home,'dev-'+index,'pressure')
    write(dir,'rows',block,verify)
    write(dir,'summary',summary,verify)
    return summary.hash
  })
  const summary={id:db.id,source:digest(source),groups,...audit(rows)}
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return {summary,rows}
}
export async function run({key,threads=2,verify=false,repeat=false,seal=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.ok(!(repeat&&(verify||seal)))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=prepare(),{plan,jobs,id}=db
  if((!verify&&!repeat)||key!==undefined)assert.equal(key,plan.key,'Pass the frozen Pressure --key')
  const source=await controls({verify:true})
  assert.deepEqual(source.blocks.map(b=>b.key),plan.controls)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',{id,...plan,source:digest(source)},locked)
    write(folder,'model',db.model,locked)
    if(seal)return {folder,id,key:plan.key}
    const todo=jobs.map((t,n)=>({t,n})).filter(({t})=>{
      if(locked)assert.ok(existsSync(t.file),'Incomplete pressure panel')
      if(repeat)return !!unpack(db,t).row.change
      return !existsSync(t.file)
    }).sort((a,b)=>b.t.task.players-a.t.task.players)
    if(todo.length)await batch(url,tag+id+(repeat?'/repeat':'/run'),todo.map(t=>t.n),null,threads)
    const {summary}=finalize(db,source,locked)
    const {result,...meta}=summary
    return {folder,...meta,all:result.all}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{threads:{type:'string'},key:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},seal:{type:'boolean'}}})
  console.log(JSON.stringify(await run({...o,threads:Number(o.threads??2)})))
}
