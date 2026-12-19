// Two paired development blocks. No seat is special during self-play:
// every physical seat has the same frozen policy and its own memory.
// One complete self-play trace per map yields N correlated seat outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {portable} from './mistvale-evolution-campaign-shared.mjs'
import {match,inspect} from './mistvale-evolution-challenger-games.mjs'

export {match,inspect}
const url=new URL(import.meta.url),base=join(root,'training/mistvale/evolution')
export const home=join(base,'guardrail'),indices=Object.freeze([27,28])
const revision=version([url.href,...['challenger-games','rank-boards','routing-boards','adaptive-driver',
  'campaign-gate','campaign-shared','reactive-format','fork-play','known-forts','rank-cache',
  'runtime','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='guardrail-control/'+revision+'/'
const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'

export function setup(index,worker=false){
  assert.ok(indices.includes(index),'Outside guardrail development blocks')
  const raw=boards(index,{worker}),{shared:policy,source}=core()
  assert.equal(digest(policy),opponent)
  const input={tasks:raw.tasks,load(task){
    const proof=raw.load(task),{row,pool}=proof
    assert.equal(row.split,'dev')
    assert.equal(row.rival,'v1312')
    assert.deepEqual(pool.champion,empty())
    assert.ok(row.config.seed>=0x80000000&&row.config.seed<0xc0000000)
    row.rival='shared'
    return proof
  }}
  const config={revision,index,split:'dev',stream:0,source,boards:raw.hash,opponent,
    control:opponent,tasks:input.tasks}
  const key=digest(config),folder=join(home,'dev-'+index,'shared')
  const jobs=input.tasks.map((task,j)=>({task,j,key:digest([key,task.i]),file:join(folder,'games',task.i+'.json.gz')}))
  const maps=jobs.filter(t=>!t.task.seat)
  assert.equal(maps.length,36)
  assert.equal(jobs.length,108)
  return {index,key,input,config,folder,jobs,maps,weights:{policy}}
}

export function disjoint(boards,prior){
  const seen=new Set(),seeds=new Set()
  for(const {terrain,seed} of boards){
    assert.match(terrain,/^[0-9a-f]{64}$/)
    assert.ok(Number.isSafeInteger(seed)&&seed>=0x80000000&&seed<0xc0000000)
    assert.ok(!prior.has(terrain)&&!seen.has(terrain)&&!seeds.has(seed),'Repeated guardrail board')
    seen.add(terrain)
    seeds.add(seed)
  }
}
// Freeze an explicit exclusion set, including the unfinished search-7
// maps from their generator. New historical batches cannot change this seal.
function manifest(envs){
  const used=new Set(),sources=[]
  function register(group,rows,n){
    const keys=[...new Set(rows.map(t=>t.terrain))].sort()
    assert.equal(keys.length,n)
    for(const k of keys){assert.match(k,/^[0-9a-f]{64}$/);used.add(k)}
    sources.push({group,n,hash:digest(keys)})
  }
  for(const split of ['search','dev']){
    for(let i=split==='dev'?1:0;i<=(split==='dev'?25:6);i++){
      const folder=join(base,'routing',split,'batch-'+i)
      const c=read(join(folder,'config.json')),book=read(join(folder,'outcomes.json'))
      assert.deepEqual([c.split,c.index,book.key,book.hash],[split,i,digest(c),digest(book.rows)])
      register(split+'-'+i,book.rows,36)
    }
  }
  for(const [name,input] of [['search-7',trainingBoards(7)],['dev-0',boards(0)]]){
    register(name,input.tasks.filter(t=>!t.seat).map(t=>input.load(t).row),36)
  }
  const old=join(base,'challenger/dev-26/entry'),rows=read(join(old,'rows.json'))
  assert.equal(read(join(old,'summary.json')).hash,digest(rows))
  register('dev-26',rows,36)
  for(let i=1;i<=23;i++){
    const rows=read(join(base,'river','stage-'+String(i).padStart(6,'0'),'maps.json'))
    register('river-'+i,rows,192)
  }
  const maps=envs.flatMap(e=>e.maps.map(({task})=>{
    const {terrain,config:{seed}}=e.input.load(task).row
    return {index:e.index,i:task.i,terrain,seed}
  }))
  assert.equal(maps.length,72)
  disjoint(maps,used)
  return {keys:envs.map(e=>e.key),sources,excluded:used.size,maps}
}
function freeze(envs,verify){
  const receipt=portable({verify:true}),model={shared:envs[0].weights.policy,gate:true}
  assert.equal(receipt.model,digest(model))
  const plan=manifest(envs)
  write(home,'manifest',plan,verify)
  write(home,'model',model,verify)
  write(home,'portable',receipt,verify)
  for(const e of envs)write(e.folder,'plan',e.config,verify)
  return digest(plan)
}
export function control(ctx){
  const choose=selectPolicy({gate:true},ctx.select)
  return v=>ctx.fallback(v,choose)
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),envs=indices.map(i=>setup(i,true))
  assert.equal(workerData,tag+digest(envs.map(e=>e.key)))
  installKnownForts(M)
  installRankCache(M)
  await batch(url,workerData,null,({index,j})=>{
    const env=envs.find(e=>e.index===index),{task,key,file}=env.jobs[j]
    assert.equal(task.seat,0)
    const proof=env.input.load(task),data=match(M,proof,env.weights.policy,control)
    inspect(proof,data)
    assert.equal(data.events.length,0)
    const link=digest([key,proof,data])
    assert.ok(!existsSync(file))
    compress(file,{data,link})
    return link
  })
}

export function load(env,job){
  const {task,j,key,file}=job
  assert.deepEqual(job,env.jobs[j])
  const proof=env.input.load(task),{data,link}=packed(file)
  const anchor=env.input.load({...task,seat:0})
  assert.deepEqual(anchor,{...proof,row:{...proof.row,seat:0}})
  assert.equal(link,digest([key,anchor,data]))
  assert.deepEqual(data.events,[])
  const shared=inspect(proof,data)
  return {proof,data,row:{...task,j,terrain:data.terrain,combat:data.combat,link,shared}}
}
function finalize(env,verify){
  const rows=env.jobs.map(job=>load(env,job).row)
  for(const group of Map.groupBy(rows,t=>t.i).values()){
    const {players}=group[0]
    assert.deepEqual(group.map(t=>t.seat),Array.from({length:players},(_,k)=>k))
    assert.equal(new Set(group.map(t=>t.link)).size,1)
    assert.ok(group.filter(t=>t.shared.win).length<=1)
  }
  const summary={key:env.key,hash:digest(rows),games:env.maps.length,seats:rows.length}
  write(env.folder,'rows',rows,verify)
  write(env.folder,'summary',summary,verify)
  return {env,rows,summary}
}
export function readControl(index){
  const env=setup(index)
  const manifest=read(join(home,'manifest.json'))
  assert.equal(manifest.keys[indices.indexOf(index)],env.key)
  write(env.folder,'plan',env.config,true)
  write(home,'model',{shared:env.weights.policy,gate:true},true)
  return finalize(env,true)
}
export async function run({threads=2,verify=false,seal=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  const locked=verify||existsSync(join(home,'summary.json'))
  const release=locked?()=>{}:lock(home)
  try{
    const envs=indices.map(i=>setup(i)),manifest=freeze(envs,locked)
    if(seal)return {home,manifest,keys:envs.map(t=>t.key)}
    const todo=envs.flatMap(e=>e.maps.filter(t=>{
      if(locked||existsSync(join(e.folder,'summary.json')))assert.ok(existsSync(t.file))
      return !existsSync(t.file)
    }).map(t=>({index:e.index,j:t.j,players:t.task.players}))).sort((a,b)=>b.players-a.players)
    if(todo.length)await batch(url,tag+digest(envs.map(e=>e.key)),todo,null,threads)
    const summary={manifest,blocks:envs.map(e=>finalize(e,locked).summary)}
    write(home,'summary',summary,locked)
    return summary
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{threads:{type:'string'},seal:{type:'boolean'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(await run({...o,threads:Number(o.threads??2)})))
}
