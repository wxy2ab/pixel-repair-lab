// Freeze the policy and the whole assignment before dispatch. Workers
// receive only board assignments. Control logs are joined after direct play.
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
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {home as routing,readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {checkRotation} from './mistvale-evolution-horizon-eval.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const tag='decision-eval/'
const policies=['base','shared','decision']
const arms=['line','hire','hold','support','growth','reserve','escort']
function indices(index,count){
  assert.ok([index,count].every(Number.isSafeInteger)&&index>=7&&count>=1&&index+count<=16384,
    'Invalid development window')
  return Array.from({length:count},(_,j)=>index+j)
}
async function setup(index,count,worker=false){
  const groups=indices(index,count)
  const {frozen}=await import('./mistvale-evolution-decision-fit.mjs')
  const {direct}=await import('./mistvale-evolution-decision-policy.mjs')
  const revision=version([import.meta.url,...['decision-fit','decision-policy','decision-state','horizon-policy',
    'horizon-eval','horizon-position','horizon-spend','fork-formation','fork-hero','fork-play',
    'adaptive-driver','race-view','race-detail','race-economy','rank-boards','routing-boards','routing-games','campaign-stats',
    'observe-data','known-forts','rank-cache','runtime','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {dir:root,model,summary}=frozen()
  assert.ok(model.shared&&model.gate)
  assert.equal(model.gate.version,5)
  assert.ok(model.gate.arms.every(a=>arms.includes(a)))
  assert.equal(summary.terrains.length,72)
  const dir=join(root,'evaluation','dev-'+groups.join('-'))
  // Only public board generation is needed for search-2. Its trial results
  // and every development outcome are unavailable to the decision policy.
  const extra=trainingBoards(2,{worker})
  const panels=groups.map(j=>boards(j,{worker}))
  const tasks=panels.flatMap(p=>p.tasks)
  assert.equal(tasks.length,108*count)
  const plan={revision,model:digest(model),frozen:digest(summary),indices:groups,
    rival:'v1312',stream:0,primary:'decisionVsBase',exclude:extra.hash,
    panels:panels.map(p=>p.hash),tasks}
  function proof(task){
    const p=panels[Math.floor(task.i/36)-index].load(task)
    const {i,split,config,rival,seat}=p.row
    assert.deepEqual([i,seat,config.races.length],[task.i,task.seat,task.players])
    assert.deepEqual([split,rival],['dev',plan.rival])
    assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
    return p
  }
  if(!worker){
    const prior=extra.tasks.map(t=>({...t,id:'search-2-'+t.i,terrain:extra.load(t).row.terrain}))
    assert.equal(checkRotation(prior,summary.terrains),36)
    const excluded=[...summary.terrains,...new Set(prior.map(t=>t.terrain))]
    assert.equal(excluded.length,108)
    const rows=tasks.map(t=>({...t,id:'dev-'+t.i,terrain:proof(t).row.terrain}))
    assert.equal(checkRotation(rows,excluded),36*count)
  }
  const file=t=>join(dir,'games',t.i+'-'+t.seat+'.json.gz')
  return {dir,model,plan,key:digest(plan),file,proof,direct,panels}
}

function outcome(task,data){
  const {players,seat}=task,{trace,result:r}=data
  assert.ok([2,3,4].includes(players)&&Number.isSafeInteger(seat)&&seat>=0&&seat<players)
  assert.equal(r.commands.length,players)
  assert.equal(r.losses.length,players)
  assert.ok(r.losses.every(t=>Number.isSafeInteger(t)&&t>=0))
  assert.ok(Number.isSafeInteger(r.rounds)&&r.rounds>0&&r.reason&&r.reason!=='playing')
  assert.ok(r.winner===null||Number.isSafeInteger(r.winner)&&r.winner>=0&&r.winner<players)
  assert.ok(r.reason!=='timeout'||r.winner===null)
  assert.ok(trace.length)
  let last=1
  for(const [k,round,a] of trace){
    assert.ok(Number.isSafeInteger(k)&&k>=0&&k<players&&typeof a.kind==='string')
    assert.ok(Number.isSafeInteger(round)&&last<=round&&round<=r.rounds)
    last=round
  }
  const {winner,...stats}=terminal(data,seat)
  return stats
}

const tile=a=>[a.x,a.y,a.z??0]
function checkKind({arm,original:a,action:b,features},index){
  assert.ok(a?.kind&&b?.kind&&features&&typeof features==='object')
  assert.notDeepEqual(a,b,'Unchanged order')
  const kind=arm==='escort'?(index?'support':'line'):arm
  if(kind==='line'){
    assert.deepEqual([a.kind,b.kind],['recruit','recruit'])
    assert.deepEqual(tile(a),tile(b))
    assert.notEqual(a.type,b.type)
  }else if(kind==='hire'){
    assert.deepEqual([a.kind,b.kind],['recruit','hireHero'])
    assert.ok(b.hero)
  }else if(kind==='hold'||kind==='support'){
    assert.deepEqual([a.kind,b.kind],['move','move'])
    assert.equal(a.id,b.id)
    assert.notDeepEqual(tile(a),tile(b))
    assert.equal(features.style,kind)
  }else{
    assert.ok(a.kind==='recruit'||a.kind==='economy'&&['sell','buy','upgrade','build'].includes(a.op))
    assert.equal(b.kind,'economy')
    assert.equal(features.style,kind)
    assert.ok(['build','upgrade'].includes(b.op)||kind==='reserve'&&['sell','craft'].includes(b.op))
  }
}

export function inspect(task,data,base=null,gate=null){
  const {seat}=task,{trace,events}=data
  const decision=outcome(task,data)
  assert.ok(Array.isArray(events)&&events.length<=3,'Invalid edit count')
  const first=events[0],arm=first?.arm??null
  if(first)assert.ok(arms.includes(arm),'Unknown decision arm')
  if(first&&gate)assert.ok(gate.arms.includes(arm)&&first.value>gate.threshold,'Invalid decision score')
  for(const [j,e] of events.entries()){
    assert.equal(e.kind,'edit')
    assert.equal(e.arm,arm)
    assert.ok(Number.isFinite(e.value)&&e.value===first.value,'Changed decision score')
    assert.ok(Number.isSafeInteger(e.offset)&&e.offset>=0&&e.offset<trace.length)
    assert.ok(Number.isSafeInteger(e.round)&&e.round>=1&&e.round-first.round<5)
    if(j)assert.ok(e.round>events[j-1].round&&e.offset>events[j-1].offset,'Repeated edit turn')
    checkKind(e,j)
    assert.deepEqual(trace[e.offset],[seat,e.round,e.action])
  }
  if(base){
    assert.equal(data.combat,base.combat,'Wrong combat stream')
    assert.equal(data.terrain,base.terrain,'Wrong terrain')
    assert.equal(traceHash(base.trace),base.hash,'Changed control trace')
    if(first){
      const {offset,round,original}=first
      assert.deepEqual(base.trace[offset],[seat,round,original])
      assert.equal(traceHash(trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)),
        'Divergent control prefix')
      assert.notEqual(data.hash,base.hash)
    }else{
      assert.equal(data.hash,base.hash,'Unedited trajectory changed')
      assert.deepEqual(data.result,base.result,'Unedited result changed')
    }
  }
  return {decision,arm,first:first?.offset??null,value:first?.value??null,
    changes:events.map(({offset,round,original,action})=>({offset,round,original,action}))}
}

if(workerData?.startsWith?.(tag)){
  const [,index,count,key,mode]=workerData.split('/')
  const env=await setup(+index,+count,true)
  assert.equal(env.key,key)
  const M=runtime()
  installKnownForts(M)
  if(mode==='play')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const proof=env.proof(task),data=env.direct(M,proof,env.model.gate)
    assert.equal(data.terrain,proof.row.terrain)
    inspect(task,data,null,env.model.gate)
    const path=env.file(task),link=digest([key,task,data])
    if(mode==='replay')assert.equal(packed(path).link,link,'Direct replay changed')
    else{
      assert.equal(mode,'play')
      assert.ok(!existsSync(path),'Refusing to replace a played game')
      compress(path,{link,data})
    }
    return link
  })
}

async function ready(groups,follow){
  for(const j of groups){
    const path=join(routing,'dev','batch-'+j,'outcomes.json')
    if(existsSync(path))continue
    assert.ok(follow,'Missing control panel '+path)
    console.log(JSON.stringify({waiting:path}))
    while(!existsSync(path))await delay(10000)
  }
}
function compare(env){
  const {key,model,plan}=env,rows=[],sources=[]
  for(const [k,index] of plan.indices.entries()){
    const {env:control,book}=readPanel('dev',index)
    assert.equal(control.input.hash,plan.panels[k])
    assert.deepEqual(control.input.tasks,env.panels[k].tasks)
    assert.deepEqual(control.config.policy,model.shared)
    sources.push({index,key:book.key,hash:book.hash})
    for(const [j,task] of env.panels[k].tasks.entries()){
      const {row,data:{base,shared}}=load(control,task)
      assert.deepEqual(row,book.rows[j])
      assert.deepEqual(outcome(task,base),row.base)
      assert.deepEqual(outcome(task,shared??base),row.shared)
      const {data,link}=packed(env.file(task))
      assert.equal(link,digest([key,task,data]),'Changed direct archive')
      assert.equal(data.terrain,env.proof(task).row.terrain)
      const {decision,...details}=inspect(task,data,base,model.gate)
      rows.push({...task,id:'dev-'+task.i,terrain:data.terrain,control:row.link,link,...details,
        results:{base:row.base,shared:row.shared,decision}})
    }
  }
  assert.equal(rows.length,plan.tasks.length)
  const stats=report(rows,policies)
  assert.equal(stats.all.pairs.decisionVsBase.changed,rows.filter(r=>r.changes.length).length)
  const summary={key,revision:plan.revision,model:plan.model,frozen:plan.frozen,
    indices:plan.indices,sources,primary:plan.primary,hash:digest(rows),stats}
  return {rows,summary}
}

export async function evaluate({index=7,count=1,threads=4,follow=false,verify=false,replay=false}={}){
  const groups=indices(index,count)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16,'Invalid thread count')
  const readonly=verify||replay
  const env=await setup(index,count),{dir,plan,key}=env
  const release=readonly?()=>{}:lock(dir)
  try{
    const sealed=readonly||existsSync(join(dir,'decisions.json'))||existsSync(join(dir,'summary.json'))
    write(dir,'plan',plan,sealed)
    const missing=plan.tasks.filter(t=>!existsSync(env.file(t)))
    assert.ok(!sealed||!missing.length,'Missing direct game in sealed panel')
    const jobs=(replay?plan.tasks:missing).toSorted((a,b)=>b.players-a.players)
    console.log(JSON.stringify({dir,key,jobs:jobs.length,model:plan.model}))
    if(jobs.length){
      const id=tag+[index,count,key,replay?'replay':'play'].join('/')
      await batch(new URL(import.meta.url),id,jobs,null,threads)
    }
    await ready(groups,follow)
    const {rows,summary}=compare(env)
    write(dir,'decisions',rows,sealed)
    write(dir,'summary',summary,readonly)
    return {dir,summary,rows}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},count:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},follow:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['index','count','threads'])if(k in v)v[k]=Number(v[k])
  const {dir,summary}=await evaluate(v)
  console.log(JSON.stringify({dir,hash:summary.hash,stats:summary.stats}))
}
