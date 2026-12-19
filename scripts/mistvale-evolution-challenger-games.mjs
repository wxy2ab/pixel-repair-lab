// A new paired development block. Only map generation is borrowed from
// rank-boards. Every opponent actually plays the frozen shared classifier.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {portable} from './mistvale-evolution-campaign-shared.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {frozen as forecast} from './mistvale-evolution-rendezvous-learn.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel,revision as joint} from './mistvale-evolution-joint-games.mjs'
import {entry,entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {exportTrial} from './mistvale-evolution-entry-export.mjs'

const url=new URL(import.meta.url),batchId=26,tag='challenger-entry-26/'
export const home=join(root,'training/mistvale/evolution/challenger/dev-26')
const revision=version([url.href,...['entry-policy','entry-fit','entry-export','joint-brain',
  'campaign-shared','campaign-gate','reactive-format','rank-boards','adaptive-driver',
  'known-forts','fork-play','rank-cache','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const sharedKey='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const entryKey='3d12891a41a79a760e1956cb25a77494e0c96eeba0b7bebecf0a8a545b08a734'

export function setup(worker=false){
  const {shared:policy,source}=core()
  const {gate,key:control,plan}=frozen(),{model,seal}=loadModel()
  const {brain,key:student,plan:training}=trained()
  assert.equal(control,entryKey)
  assert.equal(digest(policy),sharedKey)
  const used=new Set([...training.terrains,...plan.maps,...forecast().plan.terrains])
  const raw=boards(batchId,{worker})
  const input={tasks:raw.tasks,load(task){
    const proof=raw.load(task)
    assert.equal(proof.row.split,'dev')
    assert.equal(proof.row.rival,'v1312')
    assert.deepEqual(proof.pool.champion,empty())
    assert.ok(!used.has(proof.row.terrain),'Training terrain in development block')
    proof.row.rival='shared'
    return proof
  }}
  const weights={policy,gate,model,brain}
  const config={revision,joint,source,split:'dev',index:batchId,stream:0,boards:raw.hash,
    opponent:sharedKey,control,student,seal,weights:digest(weights),tasks:input.tasks}
  const folder=join(home,'entry'),key=digest(config)
  const jobs=input.tasks.map((task,j)=>({task,j,key:digest([key,j,task]),file:join(folder,'games',j+'.json.gz')}))
  if(!worker){
    const maps=new Set(jobs.map(t=>input.load(t.task).row.terrain))
    assert.equal(maps.size,36)
    assert.equal(jobs.length,108)
  }
  return {input,jobs,config,key,folder,weights}
}

// Rebuild both portable players in memory and compare their existing
// receipts. No browser artifact can be changed from this runner.
function freeze(env,verify){
  const {weights:w,config,folder}=env
  const opponent=portable({verify:true})
  assert.equal(opponent.model,digest({shared:w.policy,gate:true}))
  const player=exportTrial({gate:w.gate,key:entryKey,verify:true})
  const {march,...front}=w.model
  for(const [k,x] of Object.entries({shared:w.policy,front,march,brain:w.brain,gate:w.gate}))
    assert.equal(player[k],digest(x))
  write(folder,'plan',config,verify)
  write(folder,'players',w,verify)
  write(folder,'portable',{opponent,player},verify)
}

export function match(M,{row,pool},policy,start){
  assert.equal(row.split,'dev')
  assert.equal(row.rival,'shared')
  assert.equal(digest(policy),sharedKey)
  assert.deepEqual(pool.champion,empty())
  const {config,seat}=row,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:empty()},primary=shared(policy)
      const select=k===seat?primary:selectPolicy({gate:true},primary)
      const fallback=(v,decide=select)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      if(k!==seat)return v=>fallback(v)
      return start({fallback,memory,select,notify:e=>events.push({...e,offset:trace.length})})
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{g.dispose()}
}
export function inspect(proof,data){
  const {seat,config,terrain,rival,split}=proof.row
  assert.deepEqual([split,rival,data.terrain],['dev','shared',terrain])
  assert.equal(data.combat,data.combat>>>0)
  assert.equal(data.result.commands.length,config.races.length)
  let previous=-1
  for(const {offset,round,action} of data.events){
    assert.ok(Number.isSafeInteger(offset)&&offset>previous)
    assert.deepEqual(data.trace[offset],[seat,round,action])
    previous=offset
  }
  return terminal(data,seat)
}
function runEntry(M,proof,{policy,model,brain,gate}){
  return match(M,proof,policy,ctx=>entry(M,ctx,model,brain,x=>entryChoice(x,gate)))
}
export function load(env,job){
  const {task,j,file,key}=job
  assert.deepEqual(job,env.jobs[j])
  const proof=env.input.load(task),{data,link}=packed(file)
  assert.equal(link,digest([key,proof,data]))
  const outcome=inspect(proof,data)
  assert.equal(data.events.filter(e=>e.opening).length,Number(data.events.length>0))
  if(data.events.length)assert.ok(data.events[0].opening)
  const row={...task,j,terrain:data.terrain,combat:data.combat,link,entry:outcome}
  return {proof,data,row}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),env=setup(true),M=runtime()
  assert.equal(workerData,tag+env.key+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,j=>{
    const {task,key,file}=env.jobs[j],proof=env.input.load(task)
    const data=runEntry(M,proof,env.weights)
    inspect(proof,data)
    const link=digest([key,proof,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{data,link})}
    return link
  })
}
function finalize(env,verify){
  const rows=env.jobs.map(t=>load(env,t).row)
  for(const group of Map.groupBy(rows,r=>r.i).values()){
    assert.equal(group.length,group[0].players)
    assert.equal(new Set(group.map(t=>t.combat)).size,1)
  }
  const summary={key:env.key,hash:digest(rows),count:rows.length}
  write(env.folder,'rows',rows,verify)
  write(env.folder,'summary',summary,verify)
  return {env,rows,summary}
}
export function readControl(){
  const env=setup()
  freeze(env,true)
  return finalize(env,true)
}
export async function run({threads=2,seal=false,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.ok(!(repeat&&(verify||seal)))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const env=setup(),{jobs,key,folder}=env
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    freeze(env,locked)
    if(seal)return {key,folder,count:jobs.length}
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file),'Incomplete development block')
      return repeat||!existsSync(t.file)
    }).sort((a,b)=>b.task.players-a.task.players)
    if(todo.length)await batch(url,tag+key+(repeat?'/repeat':'/run'),todo.map(t=>t.j),null,threads)
    return finalize(env,locked).summary
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},seal:{type:'boolean'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  console.log(JSON.stringify(await run({...v,threads:Number(v.threads??2)})))
}
