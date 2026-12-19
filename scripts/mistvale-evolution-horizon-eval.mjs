// Fix one model and the entire assignment before the first direct game.
// The workers have no control trajectories. Join both rotations only once
// all direct jobs and both independent control books are complete.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {home as routing,readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {disjoint} from './mistvale-evolution-observe-data.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {direct,revision as playerRevision} from './mistvale-evolution-horizon-games.mjs'
import {route} from './mistvale-evolution-horizon-policy.mjs'
import {folder,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'

const tag='horizon-eval/'
const policies=['base','shared','horizon']
export const revision=version([import.meta.url,...['horizon-fit','rank-boards','routing-games',
  'campaign-stats','observe-data','reactive-play','runtime','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function indices(n,index,count){
  assert.ok([n,index,count].every(Number.isSafeInteger)&&n>=0&&n<=24&&index>=1&&
    count>=1&&index+count<=16384,'Invalid development window')
  return Array.from({length:count},(_,k)=>index+k)
}
export function directory(n=12,index=5,count=2){
  return join(folder(n),'evaluation','dev-'+indices(n,index,count).join('-'))
}

// Check disjoint terrain and every physical seat before dispatching jobs.
export function checkRotation(rows,training){
  const seen=new Set(training)
  assert.equal(seen.size,training.length,'Repeated training terrain')
  const maps=disjoint(rows)
  for(const group of Map.groupBy(rows,t=>t.id).values()){
    assert.ok(!seen.has(group[0].terrain),'Training terrain in development')
    assert.ok(group.every(t=>t.players===group.length&&t.seat>=0&&t.seat<t.players),
      'Incomplete rotation')
  }
  return maps
}
function setup(n,index,count,worker=false){
  const groups=indices(n,index,count),dir=directory(n,index,count)
  const {summary,model}=loadFrozen(n)
  assert.equal(summary.training.length,n)
  assert.equal(summary.seats,9*n)
  assert.equal(summary.terrains.length,3*n)
  const panels=groups.map(j=>boards(j,{worker}))
  const tasks=panels.flatMap(p=>p.tasks)
  assert.equal(tasks.length,108*count)
  const plan={revision,playerRevision,model:summary.model,frozen:digest(summary),n,indices:groups,
    rival:'v1312',stream:0,panels:panels.map(p=>p.hash),tasks}
  function proof(task){
    const p=panels[Math.floor(task.i/36)-index].load(task)
    assert.equal(p.row.split,'dev')
    assert.equal(p.row.rival,plan.rival)
    assert.ok(p.row.config.seed>=0x80000000&&p.row.config.seed<0xc0000000)
    return p
  }
  const file=t=>join(dir,'games',t.i+'-'+t.seat+'.json.gz')
  if(!worker){
    const rows=tasks.map(t=>({...t,id:'dev-'+t.i,terrain:proof(t).row.terrain}))
    assert.equal(checkRotation(rows,summary.terrains),36*count)
  }
  return {dir,file,key:digest(plan),plan,model,panels,proof}
}

function outcome(data,task){
  const {players,seat}=task,{result:r}=data
  assert.ok([2,3,4].includes(players)&&Number.isSafeInteger(seat)&&seat>=0&&seat<players)
  assert.equal(r.commands.length,players)
  assert.equal(r.losses.length,players)
  assert.ok(r.winner===null||Number.isSafeInteger(r.winner)&&r.winner>=0&&r.winner<players)
  assert.ok(Number.isSafeInteger(r.rounds)&&r.rounds>0&&r.reason&&r.reason!=='playing')
  assert.ok(r.losses.every(t=>Number.isSafeInteger(t)&&t>=0)&&data.trace.length>0)
  const {winner,...summary}=terminal(data,seat)
  return summary
}

// The original decision and the first edit can occur on the same command.
// Later edits refer to the new trajectory, never to the control suffix.
export function inspect(gate,task,data,base=null){
  const {seat}=task,{trace,events}=data
  assert.equal(gate.version,4)
  const horizon=outcome(data,task)
  const [plan,...edits]=events
  const arm=plan?.arm??null
  if(plan){
    assert.equal(plan.kind,'plan')
    assert.equal(route(gate.tree,plan.x),arm,'Frozen policy decision changed')
    assert.ok(Number.isSafeInteger(plan.offset)&&plan.offset>=0&&plan.offset<trace.length)
    assert.ok(Number.isSafeInteger(plan.round)&&plan.round>=1&&plan.round<=horizon.rounds)
    if(plan.offset!==edits[0]?.offset)
      assert.deepEqual(trace[plan.offset],[seat,plan.round,plan.original])
    else assert.deepEqual([plan.round,plan.original],[edits[0].round,edits[0].original])
  }
  assert.ok(edits.length<=3&&(!edits.length||arm!=='keep'),'Invalid edit count')
  for(const [j,t] of edits.entries()){
    assert.ok(t.kind==='edit'&&t.arm===arm&&Number.isSafeInteger(t.offset)&&
      Number.isSafeInteger(t.round)&&t.round<=horizon.rounds&&t.original?.kind&&t.action?.kind&&
      t.offset>=plan.offset&&t.round>=plan.round&&t.round-edits[0].round<5,'Invalid horizon edit')
    if(j)assert.ok(t.offset>edits[j-1].offset&&t.round>edits[j-1].round,'Repeated edit turn')
    assert.notDeepEqual(t.action,t.original)
    assert.deepEqual(trace[t.offset],[seat,t.round,t.action])
  }
  if(base){
    assert.equal(traceHash(base.trace),base.hash,'Changed control trace')
    assert.equal(data.terrain,base.terrain,'Wrong terrain')
    assert.equal(data.combat,base.combat,'Wrong combat stream')
    if(plan)assert.deepEqual(base.trace[plan.offset],[seat,plan.round,plan.original])
    if(edits.length){
      const {offset,round,original}=edits[0]
      assert.deepEqual(base.trace[offset],[seat,round,original])
      assert.equal(traceHash(trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)),
        'Divergent control prefix')
    }else{
      assert.equal(data.hash,base.hash,'Unedited trajectory changed')
      assert.deepEqual(data.result,base.result,'Unedited result changed')
    }
  }
  return {arm,first:plan?.offset??null,changes:edits.map(({offset,round,original,action})=>
    ({offset,round,original,action})),horizon}
}
if(workerData?.startsWith?.(tag)){
  const [,n,index,count,key,mode]=workerData.split('/')
  const env=setup(+n,+index,+count,true)
  assert.equal(env.key,key)
  const M=runtime()
  installKnownForts(M)
  if(mode==='play')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const data=direct(M,env.proof(task),env.model.gate)
    inspect(env.model.gate,task,data)
    const link=digest([key,task,data]),path=env.file(task)
    if(mode==='replay')assert.equal(link,packed(path).link,'Replay changed')
    else{
      assert.equal(mode,'play')
      assert.ok(!existsSync(path),'Refusing to replace a direct game')
      compress(path,{data,link})
    }
    return link
  })
}

async function ready(paths,follow){
  const missing=()=>paths.find(p=>!existsSync(p))
  if(!missing())return
  assert.ok(follow,'Missing '+missing())
  console.log(JSON.stringify({waiting:missing()}))
  while(missing())await delay(10000)
}
function compare(env){
  const {plan,key,model}=env,rows=[],sources=[]
  for(const [k,index] of plan.indices.entries()){
    const {env:control,book}=readPanel('dev',index)
    assert.equal(control.input.hash,plan.panels[k])
    assert.deepEqual(control.input.tasks,env.panels[k].tasks)
    assert.deepEqual(control.config.policy,model.shared)
    sources.push({index,key:book.key,hash:book.hash})
    for(const [j,task] of env.panels[k].tasks.entries()){
      const {row,data:{base,shared}}=load(control,task)
      assert.deepEqual(row,book.rows[j])
      assert.deepEqual(outcome(base,task),row.base)
      assert.deepEqual(outcome(shared??base,task),row.shared)
      const {data,link}=packed(env.file(task))
      assert.equal(link,digest([key,task,data]),'Changed direct archive')
      assert.equal(data.terrain,env.proof(task).row.terrain)
      const {horizon,...events}=inspect(model.gate,task,data,base)
      rows.push({...task,id:'dev-'+task.i,terrain:data.terrain,control:row.link,link,...events,
        results:{base:row.base,shared:row.shared,horizon}})
    }
  }
  assert.equal(rows.length,plan.tasks.length)
  const stats=report(rows,policies)
  const summary={key,revision,model:plan.model,frozen:plan.frozen,indices:plan.indices,sources,
    primary:'horizonVsBase',hash:digest(rows),stats}
  return {rows,summary}
}

export async function evaluate({n=12,index=5,count=2,threads=4,follow=false,verify=false,replay=false}={}){
  const groups=indices(n,index,count)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16,'Invalid thread count')
  const readonly=verify||replay
  await ready([join(folder(n),'summary.json')],follow&&!readonly)
  const env=setup(n,index,count),{dir,key,plan}=env
  const release=readonly?()=>{}:lock(dir)
  try{
    const sealed=readonly||existsSync(join(dir,'summary.json'))||existsSync(join(dir,'decisions.json'))
    write(dir,'plan',plan,sealed)
    const missing=plan.tasks.filter(t=>!existsSync(env.file(t)))
    assert.ok(!sealed||!missing.length,'Missing game in sealed panel')
    const jobs=(replay?plan.tasks:missing).toSorted((a,b)=>b.players-a.players)
    console.log(JSON.stringify({dir,key,jobs:jobs.length,model:plan.model}))
    if(jobs.length){
      const mode=replay?'replay':'play'
      const id=tag+[n,index,count,key,mode].join('/')
      await batch(new URL(import.meta.url),id,jobs,null,threads)
    }
    await ready(groups.map(j=>join(routing,'dev','batch-'+j,'outcomes.json')),follow&&!readonly)
    const {rows,summary}=compare(env)
    write(dir,'decisions',rows,sealed)
    write(dir,'summary',summary,readonly)
    return {dir,summary,rows}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{n:{type:'string'},index:{type:'string'},count:{type:'string'},
    threads:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['n','index','count','threads'])if(k in v)v[k]=Number(v[k])
  const {dir,summary}=await evaluate(v)
  console.log(JSON.stringify({dir,hash:summary.hash,stats:summary.stats}))
}
