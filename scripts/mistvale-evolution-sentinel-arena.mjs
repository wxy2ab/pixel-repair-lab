// Only the verifier sees the shared trace. Eligible seats and the fixed
// negative controls play from turn one with no hints about trigger timing.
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
import {home,setup,control,load,indices,match,inspect,run as controls} from './mistvale-evolution-sentinel-arena-control.mjs'
import {scan,route,pair,totals} from './mistvale-evolution-sentinel-arena-replay.mjs'
import {sentinel,proposal} from './mistvale-evolution-sentinel-policy.mjs'
import {frozen} from './mistvale-evolution-sentinel-fit.mjs'

const url=new URL(import.meta.url),tag='sentinel-live/'
const revision=version([url.href,...['sentinel-arena-control','sentinel-arena-replay','sentinel-fit',
  'sentinel-policy','sentinel-observe','pressure','vigil-intent-signal','contact-field','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const folder=join(home,'sentinel')
const directory=index=>join(home,'dev-'+index,'sentinel')

export function prepare(worker=false){
  const envs=indices.map(i=>setup(i,worker))
  const {key,model,plan:training}=frozen()
  assert.ok(Array.isArray(training.maps)&&training.maps.length)
  const used=new Set(training.maps)
  assert.equal(used.size,training.maps.length)
  for(const h of used)assert.match(h,/^[0-9a-f]{64}$/)
  const plan={revision,key,training:digest(training),model:digest(model),indices,
    controls:envs.map(t=>t.key),opponent:envs[0].config.opponent,stream:0,
    audit:'first eligible unmodified seat per block and player count in ascending (i,seat)'}
  const id=digest(plan)
  const jobs=envs.flatMap(e=>e.jobs.map(({task,j})=>{
    const file=join(directory(e.index),'games',task.i+'-'+task.seat+'.json.gz')
    return {index:e.index,task,j,file,key:digest([id,e.key,task])}
  }))
  assert.equal(new Set(jobs.map(t=>t.file)).size,216)
  assert.equal(new Set(jobs.map(t=>t.key)).size,216)
  if(!worker){
    const maps=envs.flatMap(e=>e.maps.map(t=>e.input.load(t.task).row.terrain))
    assert.equal(new Set(maps).size,72)
    assert.ok(maps.every(k=>!used.has(k)),'Training terrain in development')
  }
  return {envs,model,jobs,plan,id}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),db=prepare(true),M=runtime()
  assert.equal(workerData,tag+db.id+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,n=>{
    const {index,task,file,key}=db.jobs[n],env=db.envs.find(t=>t.index===index)
    const proof=env.input.load(task)
    const data=match(M,proof,env.weights.policy,ctx=>
      sentinel(M,{fallback:control(ctx),notify:ctx.notify},db.model))
    inspect(proof,data)
    const link=digest([key,proof,data])
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}

// Recompute every certificate on --verify. No learned gate or rollout
// can select an unrecorded counterfactual based on the shared outcome.
export function certificates(db,verify){
  const M=runtime(),restore=installKnownForts(M),maps=new Map()
  try{
    for(const env of db.envs)for(const t of env.maps){
      const {proof,data,row}=load(env,t)
      const seats=JSON.parse(JSON.stringify(scan(M,proof,data,v=>proposal(M,v,db.model))))
      const link=digest([db.id,row.link,seats])
      const file=join(directory(env.index),'scans',row.i+'.json.gz')
      if(!verify&&!existsSync(file))compress(file,{control:row.link,seats,link})
      assert.deepEqual(packed(file),{control:row.link,seats,link})
      maps.set(row.i,{link,seats})
    }
  }finally{restore()}
  assert.equal(maps.size,72)
  const items=db.jobs.map((t,n)=>{
    const {seats,link}=maps.get(t.task.i)
    return {...t,n,scan:link,observation:seats[t.task.seat]}
  })
  const modes=route(items)
  const assignments=items.map((t,n)=>({n,scan:t.scan,mode:modes[n]}))
  write(folder,'assignments',assignments,verify)
  return items.map((t,n)=>({...t,mode:modes[n]}))
}

export function unpack(db,item){
  const {index,j,file,key,mode,observation}=item
  const env=db.envs.find(e=>e.index===index)
  const {proof,row,data:base}=load(env,env.jobs[j])
  let link=null,data=null
  if(mode==='reused')assert.ok(!existsSync(file),'Unexpected game outside fixed assignment')
  else{
    const record=packed(file)
    data=record.data
    link=record.link
    assert.equal(link,digest([key,proof,data]))
  }
  const comparison=pair(proof,base,observation,mode,data)
  assert.deepEqual(comparison.results.shared,row.shared)
  return {proof,base,data,row:{index,j,...comparison,scan:item.scan,controlLink:row.link,link}}
}
function summarize(db,items,source,verify){
  const rows=items.map(t=>unpack(db,t).row)
  const groups=indices.map((index,j)=>{
    const block=rows.filter(t=>t.index===index)
    const summary={id:db.id,index,source:source.blocks[j].hash,...totals(block,[index])}
    write(directory(index),'rows',block,verify)
    write(directory(index),'summary',summary,verify)
    return summary.hash
  })
  const summary={id:db.id,source:digest(source),groups,...totals(rows)}
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return summary
}
export async function run({threads=2,key,verify=false,repeat=false,flips=false,seal=false}={}){
  repeat=repeat||flips
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.ok(!(repeat&&(verify||seal)))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=prepare(),{id,plan}=db
  if((!verify&&!repeat)||key!==undefined)assert.equal(key,plan.key,'Pass the frozen Sentinel --key')
  const source=await controls({verify:true})
  assert.deepEqual(source.blocks.map(t=>t.key),plan.controls)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',{id,...plan,source:digest(source)},locked)
    write(folder,'model',db.model,locked)
    if(seal)return {folder,id,key:plan.key}
    const items=certificates(db,locked)
    const recheck=flips?new Set((()=>{
      const {gained,lost}=summarize(db,items,source,true)
      return [...gained,...lost]
    })()):null
    const todo=items.filter(t=>{
      if(t.mode==='reused')return false
      if(locked)assert.ok(existsSync(t.file),'Incomplete live comparison')
      if(recheck)return recheck.has(t.task.i+'/'+t.task.seat)
      return repeat||!existsSync(t.file)
    }).sort((a,b)=>b.task.players-a.task.players)
    console.log(JSON.stringify({id,games:todo.length}))
    if(todo.length)await batch(url,tag+id+(repeat?'/repeat':'/run'),todo.map(t=>t.n),null,threads)
    const {result,...meta}=summarize(db,items,source,locked)
    return {folder,...meta,all:result.all}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},key:{type:'string'},verify:{type:'boolean'},
    repeat:{type:'boolean'},flips:{type:'boolean'},seal:{type:'boolean'}}})
  console.log(JSON.stringify(await run({...v,threads:Number(v.threads??2)})))
}
