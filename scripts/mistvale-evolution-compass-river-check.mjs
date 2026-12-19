// Prequential, training-only confirmation. Read the prior sealed proposal
// and next search receipts, never the next phase's decisions. No promotion.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,unpack} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {runtime,identity} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {assignments,environmentKey} from './mistvale-evolution-quota-source.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {home,panel,evidence,detached,compare} from './mistvale-evolution-compass-river.mjs'

const revision=version([import.meta.url,'mistvale-v13-auto-gate.mjs',
  ...['compass-river','quota-source','quota-labels','rank-repair-cohort','reactive-fit'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const modes=['submitted','experiment','program','none']
// Use the parent seen during fitting. A newly promoted player may be the
// following stage's control and opponent, never the parent of its own fit.
export function components({parent,fit,summary,previous,champion,addon='submitted'}){
  assert.ok(modes.includes(addon))
  assert.equal(fit.model.stage,summary.stage)
  const learned=detached(parent,fit)
  const proposal=summary.experiment?.patch
  const scheduled=summary.programAccepted?'program':summary.experiment?.selected?'experiment':'none'
  assert.ok(!summary.programAccepted||!summary.experiment?.selected)
  const attach=kind=>{
    if(kind==='program'){assert.ok(fit.program);return {program:fit.program}}
    if(kind==='experiment'){
      assert.ok(proposal&&Object.keys(proposal).length)
      assert.ok(!['stage','heads','schema','program'].some(k=>Object.hasOwn(proposal,k)))
      return proposal
    }
    return {}
  }
  const accepted=attach(scheduled)
  const proposed=scheduled==='experiment'?{...parent,...accepted,stage:summary.stage}:{...learned,...accepted}
  assert.deepEqual(previous,proposed,'Detached fit does not reconstruct submitted model')
  const kind=addon==='submitted'?scheduled:addon,patch=attach(kind)
  const weights={base:champion,parent,learned,program:{...parent,...patch},joint:{...learned,...patch},submitted:previous}
  for(const w of Object.values(weights))identity(w)
  return {kind,scheduled,weights}
}
// Only fold a known, immutable top-level split. Unknown context, attack
// options or future commands are never inspected to decide what to run.
export function allocate(weights,sides){
  const seen=new Map(),aliases={},arms=[]
  assert.ok([2,3,4].includes(sides))
  for(const [key,w]of Object.entries(weights)){
    const policy=identity(w)
    while(policy.program?.split==='sides'){
      const p=policy.program
      policy.program=sides<=p.cut?p.left:p.right
    }
    if(!policy.program)delete policy.program
    const id=digest(policy)
    if(seen.has(id))aliases[key]=seen.get(id)
    else{seen.set(id,key);arms.push(key)}
  }
  assert.equal(arms.shift(),'base')
  return {arms,aliases}
}
export function assess(rows,kind){
  assert.ok(rows.length)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,rows.length)
  assert.equal(new Set(rows.map(t=>t.seed)).size,rows.length)
  const paired=(trial,base='base')=>{
    const pairs=rows.map(({seed,seat,outcomes})=>({seed,seat,base:outcomes[base],candidate:outcomes[trial]}))
    const gate=evaluate(pairs)
    return {...compare(rows,trial,base),extraTimeouts:gate.candidate.timeouts-gate.base.timeouts,
      gate:{reason:gate.reason,screen:gate.promote,deltaCI:gate.deltaCI,scoreCI:gate.scoreCI,
        tempo:[gate.base.attacksPerTurn,gate.candidate.attacksPerTurn]}}
  }
  const learned=paired('learned'),program=paired('program'),joint=paired('joint'),submitted=paired('submitted')
  const addHead=paired('joint','program'),addProgram=paired('joint','learned')
  const aloneHead=paired('learned','parent'),aloneProgram=paired('program','parent')
  const stack=kind!=='none'&&[joint,addHead,addProgram].every(t=>t.net>0&&t.gate.screen)
  return {learned,program,joint,submitted,aloneHead,aloneProgram,addHead,addProgram,
    interaction:addHead.net-aloneHead.net,
    disposition:kind==='none'?'no-addition':stack?'replicate-together':'keep-separate',
    trainingOnly:true}
}
// Other training directories require an explicit worker source and their
// own config. This permits a new trainer without rewriting a frozen River.
export function prepare({stage,dir=river,source,addon='submitted'}={}){
  assert.ok(Number.isSafeInteger(stage)&&stage>=3&&stage<6000)
  assert.ok(modes.includes(addon))
  const env=dir===river?environmentKey():{source,config:read(join(dir,'config.json'))}
  assert.match(env.source??'',/^[a-f0-9]{64}$/)
  if(source)assert.equal(env.source,source)
  const {config}=env,base=stagePath(dir,stage)
  const readAt=(k,key)=>read(join(stagePath(dir,k),key+'.json'))
  const summary=readAt(stage-1,'summary'),earlier=readAt(stage-2,'summary')
  assert.equal(summary.stage,stage-1)
  assert.equal(earlier.stage,stage-2)
  assert.equal(summary.hashes.prev,digest(earlier))
  const artifact=(k,name,hash=name)=>{
    assert.ok(Number.isSafeInteger(k)&&k>=1&&k<stage)
    const obj=readAt(k,name)
    assert.equal(readAt(k,'summary').hashes[hash],digest(obj))
    return obj
  }
  const player=k=>k===0?config.baseline:artifact(k,'model')
  const champion=player(summary.champion),parent=player(earlier.champion)
  const previous=player(stage-1),fit=artifact(stage-1,'fit')
  const {kind,scheduled,weights}=components({parent,champion,previous,summary,fit,addon})
  const jobs=assignments(config,stage)
  const searchFile=i=>join(base,'search',i+'.json.gz')
  const ready=jobs.filter(t=>existsSync(searchFile(t.i))).length
  const included=jobs.filter(t=>t.rival==='champion')
  assert.ok(included.length&&included.every(t=>t.config.seed>0&&t.config.seed<0x80000000))
  const slots=included.map(job=>({job,...allocate(weights,job.config.sides)}))
  const status={stage,kind,scheduled,addon,ready,total:jobs.length,boards:included.length,
    distinct:slots.reduce((s,t)=>s+t.arms.length,0),pending:ready!==jobs.length}
  if(status.pending)return {status}
  const planner=artifact(summary.planner.active,'planner','proposal'),challenger=readAt(stage,'planner')
  const pool={champion,previous},search=digest({source:env.source,pool:{...pool,planner,challenger}})
  const engine=simulation()
  const plan={revision,engine,source:env.source,search,stage,prior:digest(summary),budget:config.budget,
    kind,scheduled,addon,weights,slots}
  // An earlier instrumented experiment played these exact 33 boards.
  // Require both policies and all assignments to agree, then recheck
  // each root, menu and command checksum before accepting a reused arm.
  let reused
  if(dir===river&&stage===27&&addon==='submitted'){
    reused=panel()
    assert.equal(reused.plan.search,search)
    assert.deepEqual(reused.plan.assignments,included)
    for(const [k,w] of Object.entries(reused.plan.weights))assert.deepEqual(weights[k],w)
    plan.reused=reused.key
  }
  const key=digest(plan),folder=join(home,'forward',key)
  const tasks=reused?[]:slots.flatMap(({job:{probe,...job},arms})=>arms.map(arm=>({
    type:'play',job,weights:weights[arm],file:join(folder,'games',job.i+'-'+arm+'.json.gz')})))
  return {plan,key,folder,tasks,reused,searchFile,pool,
    status:{...status,key,required:tasks.length,completed:tasks.filter(t=>existsSync(t.file)).length}}
}
function inputs(db){
  const {plan,searchFile}=db
  return plan.slots.map(({job})=>{
    const key=digest([plan.search,'search',job,undefined,plan.budget])
    const r=unpack({key,job,file:searchFile(job.i)})
    checkRow(r,job,plan.budget)
    assert.equal(traceHash(r.trace),r.root.hash)
    return {terrain:r.terrain,root:r.root,source:digest(r)}
  })
}
export function verifyGame(row,job,terrain){
  assert.equal(terrain,row.terrain)
  assert.equal(job.config.seed,row.seed)
  for(const k of ['i','seat','rival','config'])assert.deepEqual(row[k],job[k])
  assert.equal(traceHash(row.trace),row.outcome.hash)
  assert.equal(row.result.commands.reduce((n,v)=>n+v,0),row.trace.length)
  assert.equal(row.result.winner,row.outcome.winner)
  assert.equal(row.outcome.win,row.result.winner===job.seat)
  assert.equal(row.outcome.timeout,row.result.reason==='timeout')
  return row.outcome
}
export async function run({threads=1,verify=false,paused=()=>false,progress=()=>{},...args}={}){
  assert.ok([1,2].includes(threads))
  const db=prepare(args)
  if(db.status.pending){
    assert.ok(!verify,'Training search not complete')
    return db.status
  }
  const {folder,plan,key,reused,tasks,pool}=db
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const roots=inputs(db),M=runtime()
    const games=await extendedBatch({tasks,pool,source:key,threads,verify:done,progress,paused})
    if(!games)return {...db.status,paused:true}
    let offset=0
    const rows=plan.slots.map(({job,arms,aliases},i)=>{
      const {root,terrain,source}=roots[i],outcomes={base:root},hashes={}
      if(reused){
        const row=evidence(M,reused,reused.tasks[i])
        assert.equal(row.source,source)
        assert.deepEqual(root,row.outcomes.base)
        hashes.reused=row.hash
        for(const arm of arms)outcomes[arm]=row.outcomes[arm]
      }else for(const arm of arms){
        const row=games[offset++]
        outcomes[arm]=verifyGame(row,job,terrain)
        hashes[arm]=digest(row)
      }
      for(const [k,v] of Object.entries(aliases)){
        assert.ok(outcomes[v])
        outcomes[k]=outcomes[v]
      }
      return {i:job.i,seed:job.config.seed,sides:job.config.sides,seat:job.seat,terrain,source,hashes,outcomes}
    })
    assert.equal(offset,games.length)
    const result={key,hash:digest(rows),stage:plan.stage,kind:plan.kind,scheduled:plan.scheduled,
      measured:games.length,reused:reused?.key??null,all:assess(rows,plan.kind),
      panels:Object.fromEntries([...Map.groupBy(rows,t=>t.sides)].map(([k,a])=>[k,assess(a,plan.kind)]))}
    write(folder,'rows',rows,done)
    write(folder,'summary',result,done)
    return {...db.status,pending:false,completed:games.length,folder,summary:result,rows}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},threads:{type:'string'},addon:{type:'string'},
    run:{type:'boolean'},verify:{type:'boolean'}}})
  const args={stage:Number(v.stage),threads:Number(v.threads??1),addon:v.addon}
  assert.ok(!v.run||!v.verify)
  if(v.run||v.verify){
    const {summary,rows,...status}=await run({...args,verify:v.verify,
      progress:(n,total)=>{if(n%8===0||n===total)console.error(n+'/'+total)}})
    console.log(JSON.stringify({...status,all:summary?.all}))
  }else console.log(JSON.stringify(prepare(args).status))
}
