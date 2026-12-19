// Two paired development blocks. No seat is special during self-play:
// every physical seat has the same frozen policy and its own memory.
// One complete self-play trace per map yields N correlated seat outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {empty,schedule,M} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {disjoint,control,load} from './mistvale-evolution-guardrail-games.mjs'
import {portable} from './mistvale-evolution-campaign-shared.mjs'
import {match,inspect} from './mistvale-evolution-challenger-games.mjs'

export {match,inspect,control,load}
const url=new URL(import.meta.url),base=join(root,'training/mistvale/evolution')
export const home=join(base,'maneuver-arena'),indices=Object.freeze([33,34])
const revision=version([url.href,...['maneuver-policy','maneuver-intent-fit','maneuver-stage','maneuver-intent','march-field','contact-field','pressure-hold','guardrail-games','challenger-games','rank-boards','routing-boards','adaptive-driver',
  'campaign-gate','campaign-shared','reactive-format','fork-play','known-forts','rank-cache',
  'runtime','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='maneuver-arena/'+revision+'/'
const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'

export function setup(index,worker=false){
  assert.ok(indices.includes(index),'Outside intention development blocks')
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
    control:opponent,model:frozen().seal,tasks:input.tasks}
  const key=digest(config),folder=join(home,'dev-'+index,'shared')
  const jobs=input.tasks.map((task,j)=>({task,j,key:digest([key,task.i]),file:join(folder,'games',task.i+'.json.gz')}))
  const maps=jobs.filter(t=>!t.task.seat)
  assert.equal(maps.length,36)
  assert.equal(jobs.length,108)
  return {index,key,input,config,folder,jobs,maps,weights:{policy}}
}

// Freeze all source terrain hashes. No team choice uses a result.
function manifest(envs){
  const used=new Set(),sources=[]
  function register(group,rows,n){
    const keys=[...new Set(rows.map(t=>t.terrain))].sort()
    assert.equal(keys.length,n)
    for(const k of keys){assert.match(k,/^[0-9a-f]{64}$/);used.add(k)}
    sources.push({group,n,hash:digest(keys)})
  }
  for(const split of ['search','dev']){
    for(let i=split==='dev'?1:0;i<=(split==='dev'?25:8);i++){
      const folder=join(base,'routing',split,'batch-'+i)
      const c=read(join(folder,'config.json')),book=read(join(folder,'outcomes.json'))
      assert.deepEqual([c.split,c.index,book.key,book.hash],[split,i,digest(c),digest(book.rows)])
      register(split+'-'+i,book.rows,36)
    }
  }
  const zero=boards(0)
  register('dev-0',zero.tasks.filter(t=>!t.seat).map(t=>zero.load(t).row),36)
  const previous=read(join(base,'guardrail/manifest.json'))
  assert.equal(digest(previous),'274835ba1c752f9fceefaf5e6615bb52bf0883affd1095bc0ff8484624a40717')
  for(const i of [27,28])register('dev-'+i,previous.maps.filter(t=>t.index===i),36)
  const old=join(base,'challenger/dev-26/entry'),rows=read(join(old,'rows.json'))
  assert.equal(read(join(old,'summary.json')).hash,digest(rows))
  register('dev-26',rows,36)
  const last=read(join(base,'sentinel-arena/manifest.json'))
  assert.equal(digest(last),'53a71cbf367c49c09262a6fac67cf567035ff0b9b8dd31b06f4bfb46fda1d051')
  for(const i of [29,30])register('dev-'+i,last.maps.filter(t=>t.index===i),36)
  for(const i of [9,10]){
    const db=trainingBoards(i)
    register('search-'+i,db.tasks.filter(t=>!t.seat).map(t=>db.load(t).row),36)
  }
  const prior=read(join(base,'frontier-arena/manifest.json'))
  assert.equal(digest(prior),'41a08a5b2fcb37b0d36784358a5bf1f24e198e9b60416fec9406dbf36d73aba9')
  for(const i of [31,32])register('dev-'+i,prior.maps.filter(t=>t.index===i),36)
  for(let i=1;i<=25;i++){
    const rows=read(join(base,'river','stage-'+String(i).padStart(6,'0'),'maps.json'))
    register('river-'+i,rows,192)
  }
  // The current stage is in progress. Its fixed board generator can
  // identify terrain before the trainer writes the completed ledger.
  const cfg=read(join(base,'river','config.json'))
  const scheduled=['search','arena'].flatMap(split=>schedule(cfg,8192+26,split))
  register('river-26',scheduled.map(({config})=>{
    const game=open(config)
    try{return {terrain:digest(M.mapOf(game.view()).tiles)}}finally{game.dispose()}
  }),192)
  for(const t of previous.sources)assert.deepEqual(sources.find(s=>s.group===t.group),t)
  const maps=envs.flatMap(e=>e.maps.map(({task})=>{
    const {terrain,config:{seed}}=e.input.load(task).row
    return {index:e.index,i:task.i,terrain,seed}
  }))
  assert.equal(maps.length,72)
  for(const k of frozen().plan.terrains)assert.ok(used.has(k))
  disjoint(maps,used)
  return {keys:envs.map(e=>e.key),sources,excluded:used.size,maps,candidate:{name:'both',model:frozen().seal}}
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
export function jobs(envs){
  const out=[]
  for(const e of envs)for(const job of e.jobs){
    const {task,j}=job,{index}=e,base={index,j,i:task.i,seat:task.seat,players:task.players}
    if(!task.seat)out.push({...base,arm:'shared',file:job.file,key:job.key})
    out.push({...base,arm:'intent',file:join(home,'intent',task.i+'-'+task.seat+'.json.gz'),
      key:digest([job.key,'both',task.seat])})
  }
  return out
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),envs=indices.map(i=>setup(i,true)),repeat=workerData.endsWith('/repeat')
  const candidate=frozen().model.x
  assert.equal(workerData,tag+digest(envs.map(e=>e.key))+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const env=envs.find(e=>e.index===t.index),proof=env.input.load(env.jobs[t.j].task)
    const start=t.arm==='shared'?control:ctx=>staged(M,{fallback:control(ctx),notify:ctx.notify},candidate,'both')
    const data=match(M,proof,env.weights.policy,start)
    inspect(proof,data)
    const link=digest([t.key,proof,data])
    if(repeat)assert.equal(packed(t.file).link,link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
export function summarize(envs,all,verify){
  const rows=all.filter(t=>t.arm==='intent').map(t=>{
    const e=envs.find(a=>a.index===t.index),job=e.jobs[t.j]
    const {proof,data:base,row}=load(e,job)
    const {data,link}=packed(t.file)
    assert.equal(link,digest([t.key,proof,data]))
    const intent=inspect(proof,data)
    assert.deepEqual(check({proof,base},data),intent)
    const deploy=data.events.filter(r=>r.stage==='deploy').length
    return {...job.task,terrain:data.terrain,base:row.link,trace:link,deploy,local:data.events.length-deploy,
      rule:proof.row.config.victory,results:{shared:row.shared,intent}}
  })
  assert.equal(rows.length,216)
  for(const group of Map.groupBy(rows,r=>r.i).values()){
    assert.equal(group.length,group[0].players)
    assert.equal(new Set(group.map(r=>r.base)).size,1)
    assert.ok(group.filter(t=>t.results.shared.win).length<=1)
  }
  const score=list=>report(list,['shared','intent'])
  const flips=rows.filter(t=>t.results.shared.win!==t.results.intent.win).map(t=>t.i+'/'+t.seat)
  const summary={revision,hash:digest(rows),flips,full:score(rows),
    leaders:score(rows.filter(t=>t.rule==='leaders')),eliminate:score(rows.filter(t=>t.rule==='eliminate'))}
  write(home,'rows',rows,verify)
  write(home,'summary',summary,verify)
  return summary
}
export async function run({threads=4,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4,5].includes(threads))
  const sealed=verify||repeat||existsSync(join(home,'summary.json'))
  const release=sealed?()=>{}:lock(home)
  try{
    const envs=indices.map(i=>setup(i)),seal=freeze(envs,sealed),all=jobs(envs)
    const before=repeat?summarize(envs,all,true):null
    const todo=all.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!repeat)return !existsSync(t.file)
      return t.arm==='shared'?before.flips.some(k=>k.startsWith(t.i+'/')):before.flips.includes(t.i+'/'+t.seat)
    }).sort((a,b)=>b.players-a.players)
    console.log(JSON.stringify({seal,remaining:todo.length,repeat}))
    if(todo.length)await batch(url,tag+digest(envs.map(e=>e.key))+(repeat?'/repeat':'/run'),todo,null,threads)
    const result=summarize(envs,all,sealed)
    if(repeat)write(home,'verified',{seal,summary:digest(result),verified:todo.map(t=>packed(t.file).link)},
      existsSync(join(home,'verified.json')))
    console.log(JSON.stringify(result.full.all))
    return result
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
