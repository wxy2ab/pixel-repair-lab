// Exactly one fresh Vanguard game per seat. Worker inputs never contain
// the Entry finish, its commands, or votes from another seat.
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
import {home,setup,load,match,inspect,readControl} from './mistvale-evolution-challenger-games.mjs'
import {pair,aggregate} from './mistvale-evolution-challenger-pairs.mjs'
import {frozen} from './mistvale-evolution-vanguard-fit.mjs'
import {lineage,start} from './mistvale-evolution-vanguard-live.mjs'
import {approval} from './mistvale-evolution-vanguard.mjs'
import {weights,exportTrial} from './mistvale-evolution-vanguard-export.mjs'

const url=new URL(import.meta.url),tag='challenger-vanguard-26/'
const revision=version([url.href,...['challenger-games','challenger-pairs','vanguard-fit',
  'vanguard-live','vanguard','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function prepare(env){
  const {key,model,plan:training}=frozen(),w=weights(model)
  assert.equal(w.entry,env.config.control)
  assert.deepEqual(lineage,{routes:env.config.seal,brain:env.config.student,entry:env.config.control})
  assert.deepEqual({model:w.forecast,gate:w.gate,brain:w.brain,policy:w.spec.shared},env.weights)
  const plan={revision,control:env.key,key,player:digest(model),campaign:digest(w.campaign),
    opponent:env.config.opponent,training:digest(training)}
  const id=digest(plan),folder=join(home,'vanguard')
  const jobs=env.jobs.map(({j,task,key})=>({j,task,key:digest([id,key]),file:join(folder,'games',j+'.json.gz')}))
  return {env,plan,id,folder,jobs,model}
}

function check(proof,data,model){
  inspect(proof,data)
  for(const e of data.events)if(e.stage==='vanguard'){
    assert.ok(e.x.length===73&&e.x.every(Number.isFinite)&&approval(model,e.x))
    assert.deepEqual([e.before.type,e.after.type],[e.original.type,e.action.type])
    assert.ok(e.after.left>=0&&e.x[6]-e.after.cost===e.after.left)
  }
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  const {env,model,id,jobs}=prepare(setup(true))
  assert.equal(workerData,tag+id+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,j=>{
    const {task,key,file}=jobs[j],proof=env.input.load(task)
    const data=match(M,proof,env.weights.policy,ctx=>start(M,ctx,model))
    check(proof,data,model)
    const link=digest([key,proof,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{data,link})}
    return link
  })
}

export function unpack(db,j){
  const {env,jobs,model}=db,{key,file}=jobs[j]
  const {proof,data:control,row}=load(env,env.jobs[j])
  const {data,link}=packed(file)
  assert.equal(link,digest([key,proof,data]))
  check(proof,data,model)
  const result=pair(proof,control,data)
  assert.deepEqual(result.results.entry,row.entry)
  return {proof,control,data,row:{j,...result,entryLink:row.link,link}}
}
function persist(db,source,verify){
  const {folder,jobs,id}=db
  const rows=jobs.map(t=>unpack(db,t.j).row)
  const summary={...aggregate(rows,id),source}
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return {summary,rows}
}
export async function run({key,threads=2,verify=false,repeat=false,seal=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  if(repeat){
    assert.ok(!verify&&!seal)
    assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  }
  const control=seal?{env:setup()}:readControl()
  const db=prepare(control.env),{folder,id,plan,jobs,model}=db
  if(!verify&&!repeat||key!==undefined)assert.equal(key,plan.key,'Pass the frozen Vanguard --key')
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    write(folder,'model',model,locked)
    if(verify){
      const receipt=exportTrial({model,key:plan.key,verify:true})
      assert.equal(receipt.campaign,plan.campaign)
      assert.equal(receipt.vanguard,plan.player)
      assert.equal(receipt.shared,plan.opponent)
      assert.equal(receipt.entry,control.env.config.control)
    }
    if(seal)return {folder,id,key:plan.key}
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file),'Incomplete Vanguard development block')
      return repeat||!existsSync(t.file)
    }).sort((a,b)=>b.task.players-a.task.players)
    if(todo.length)await batch(url,tag+id+(repeat?'/repeat':'/run'),todo.map(t=>t.j),null,threads)
    const {summary}=persist(db,control.summary.hash,locked)
    const {result,...meta}=summary
    return {folder,...meta,all:result.all}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},key:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},seal:{type:'boolean'}}})
  console.log(JSON.stringify(await run({...v,threads:Number(v.threads??2)})))
}
