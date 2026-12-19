// Two paired development blocks. No seat is special during self-play:
// every physical seat has the same frozen policy and its own memory.
// One complete self-play trace per map yields N correlated seat outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty,schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {campaignPanel} from './mistvale-evolution-campaign-panel.mjs'
import {schedule as oldPanel} from './mistvale-evolution-arena.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {disjoint,control,load} from './mistvale-evolution-guardrail-games.mjs'
import {portable} from './mistvale-evolution-campaign-shared.mjs'
import {match,inspect} from './mistvale-evolution-challenger-games.mjs'

export {match,inspect,control,load}
const url=new URL(import.meta.url),base=join(root,'training/mistvale/evolution')
export const home=join(base,'circuit-arena'),indices=Object.freeze([37,38])
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...['campaign-panel','arena','guardrail-games','challenger-games','rank-boards','routing-boards','adaptive-driver',
  'campaign-gate','campaign-shared','reactive-format','fork-play','known-forts','rank-cache',
  'runtime','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='circuit-control/'+revision+'/'
const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'

export function setup(index,worker=false){
  assert.ok(indices.includes(index),'Outside circuit development blocks')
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

// Only the exclusion hashes of older episodes are needed. Regenerate the
// original maps, never consult past winners or any final panel. The prior
// manifest is also checked group by group, including stages still in flight
// when it was sealed. The circuit candidate is intentionally unspecified.
const parent='72cc42ff5f81a6d07312f4f57604a970499c866c3dce6121bc54e27c31e5ae1a'
function manifest(envs){
  const previous=read(join(base,'council-arena','manifest.json'))
  assert.equal(digest(previous),parent)
  const used=new Set(),sources=[]
  function register(group,rows,n){
    const keys=[...new Set(rows.map(t=>t.terrain))].sort()
    assert.equal(keys.length,n,group)
    for(const k of keys){assert.match(k,/^[0-9a-f]{64}$/);used.add(k)}
    sources.push({group,n,hash:digest(keys)})
  }
  function generated(group,panel,n=36){
    const rows=panel.tasks.filter(t=>!t.seat).map(t=>panel.load(t).row)
    register(group,rows,n)
    return rows
  }
  function terrain({config}){
    const game=open(config)
    try{return {terrain:digest(M.mapOf(game.view()).tiles)}}finally{game.dispose()}
  }
  for(let i=0;i<=10;i++)generated('search-'+i,trainingBoards(i))
  for(let i=0;i<=36;i++){
    const rows=generated('dev-'+i,boards(i))
    if(i>=35)assert.deepEqual(rows.map(({i:j,terrain,config:{seed}})=>({index:i,i:j,terrain,seed})),
      previous.maps.filter(t=>t.index===i))
  }
  for(let i=1;i<=26;i++)register('river-'+i,
    read(join(base,'river','stage-'+String(i).padStart(6,'0'),'maps.json')),192)
  function scheduled(cfg,stage){
    return ['search','arena'].flatMap(split=>schedule(cfg,stage,split)).map(terrain)
  }
  const original=read(join(base,'../q-v13-auto/main/config.json'))
  for(let i=1;i<=5;i++)register('auto-main-'+i,scheduled(original,i),192)
  generated('campaign-dev',campaignPanel(),24)
  // refit4-once and refit4-dev share the same panel (seed 1).
  for(const [seed,maps] of [[1,12],[2,12],[3,24],[101,12]]){
    const jobs=oldPanel({seed,maps,streams:1,split:'dev'}).filter(t=>t.seat===0)
    register('legacy-dev-'+seed,jobs.map(terrain),3*maps)
  }
  for(const t of previous.sources)assert.deepEqual(sources.find(s=>s.group===t.group),t)
  assert.equal(used.size,previous.excluded+72)
  // Freeze in-flight and upcoming training blocks before any match:
  // search-10 is already covered above. Use the scheduled original board
  // inputs even if a training stage later produces its own map ledger.
  for(let i=11;i<=16;i++)generated('search-'+i,trainingBoards(i))
  const cfg=read(join(base,'river','config.json'))
  for(let i=27;i<=30;i++)register('river-'+i,scheduled(cfg,8192+i),192)
  assert.equal(sources.length,new Set(sources.map(t=>t.group)).size)
  const maps=envs.flatMap(e=>e.maps.map(({task})=>{
    const {terrain,config:{seed}}=e.input.load(task).row
    return {index:e.index,i:task.i,terrain,seed}
  }))
  assert.equal(maps.length,72)
  disjoint(maps,used)
  return {keys:envs.map(e=>e.key),sources,excluded:used.size,maps,parent}
}
function freeze(envs,verify){
  const receipt=portable({verify:true}),model={shared:envs[0].weights.policy,gate:true}
  assert.equal(receipt.model,digest(model))
  const plan=manifest(envs)
  write(home,'manifest',plan,verify)
  write(home,'model',model,verify)
  write(home,'portable',receipt,verify)
  for(const e of envs)write(e.folder,'plan',e.config,verify)
  assert.equal(digest(read(join(home,'manifest.json'))),digest(plan))
  return digest(plan)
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

function finalize(env,verify){
  const rows=env.jobs.map(job=>load(env,job).row)
  assert.equal(rows.length,108)
  for(const group of Map.groupBy(rows,t=>t.i).values()){
    const {players}=group[0]
    assert.deepEqual(group.map(t=>t.seat),Array.from({length:players},(_,k)=>k))
    assert.equal(new Set(group.map(t=>t.link)).size,1)
    assert.equal(new Set(group.map(t=>t.combat)).size,1)
  }
  const summary={key:env.key,hash:digest(rows),games:env.maps.length,seats:rows.length}
  write(env.folder,'rows',rows,verify)
  write(env.folder,'summary',summary,verify)
  return {env,rows,summary}
}
export function readControl(index){
  const env=setup(index)
  const manifest=read(join(home,'manifest.json')),summary=read(join(home,'summary.json'))
  const i=indices.indexOf(index)
  assert.equal(summary.manifest,digest(manifest))
  assert.equal(manifest.parent,parent)
  assert.equal(manifest.keys[i],env.key)
  write(env.folder,'plan',env.config,true)
  write(home,'model',{shared:env.weights.policy,gate:true},true)
  const maps=env.maps.map(({task})=>{
    const {terrain,config:{seed}}=env.input.load(task).row
    return {index,i:task.i,terrain,seed}
  })
  assert.deepEqual(manifest.maps.filter(t=>t.index===index),maps)
  const result=finalize(env,true)
  assert.deepEqual(result.summary,summary.blocks[i])
  return result
}
export async function run({threads=2,verify=false,seal=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  const locked=verify||existsSync(join(home,'summary.json'))
  const release=locked?()=>{}:lock(home)
  try{
    const envs=indices.map(i=>setup(i)),manifest=freeze(envs,locked)
    if(seal)return {home,manifest,keys:envs.map(t=>t.key)}
    console.log(JSON.stringify({manifest,threads,verify:locked,excluded:read(join(home,'manifest.json')).excluded}))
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
