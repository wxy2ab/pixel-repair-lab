// A matched 2x2 test on River search assignments. Never materialize
// evaluation assignments. The model and the added program come from the
// preceding stage. Reuse only arms with identical decisions throughout.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {score} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime,validatePlayer} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {localRow,load} from './mistvale-evolution-rank-repair-cohort.mjs'
import {environmentKey,assignments} from './mistvale-evolution-quota-source.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...['jobs','runtime','rank-cache','rescue','rank-repair-cohort','quota-source','quota-labels'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='compass-river/'+revision
export const home=join(root,'training/mistvale/evolution/compass-river')
const count=(rows,f)=>rows.filter(f).length
export const arms=['base','learned','program','joint']
export function detached(base,fit){
  const {program,...body}=fit.model
  if(program!==undefined)assert.ok([base.program,fit.program].some(t=>t!==undefined&&digest(t)===digest(program)))
  return Object.hasOwn(base,'program')?{...body,program:structuredClone(base.program)}:body
}
export function decompose(base,fit,joint){
  assert.ok(fit.program)
  const learned=detached(base,fit)
  assert.deepEqual(joint,{...learned,program:fit.program})
  const weights={base,learned,program:{...base,program:fit.program},joint}
  for(const t of Object.values(weights))validatePlayer(t)
  return weights
}
export function training(k,env){
  const prev=load(k-1,'summary'),commit=load(k,'summary')
  assert.equal(prev.champion,0)
  const active=prev.planner.active
  const champion=env.config.baseline,previous=load(k-1,'model')
  const planner=load(active,'planner'),challenger=load(k,'planner')
  assert.equal(digest(previous),prev.hashes.model)
  assert.equal(digest(planner),load(active,'summary').hashes.proposal)
  assert.equal(digest(challenger),commit.hashes.proposal)
  const pool={champion,previous}
  const key=p=>digest({source:env.source,pool:p})
  return {pool,search:key({...pool,planner,challenger}),play:key(pool),jobs:assignments(env.config,k)}
}
export function panel(k=27){
  assert.equal(k,27)
  const env=environmentKey(),last=load(k-1,'summary'),commit=load(k,'summary')
  const {pool,search,jobs}=training(k,env)
  assert.equal(last.champion,0)
  assert.equal(commit.source,env.source)
  assert.equal(commit.hashes.prev,digest(last))
  const fit=load(k-1,'fit')
  assert.equal(last.hashes.fit,digest(fit))
  const weights=decompose(pool.champion,fit,pool.previous)
  const included=jobs.filter(t=>t.rival==='champion')
  const plan={revision,source:env.source,stage:k,weights,search,previous:digest(last),
    assignments:included,training:commit.hashes.search,primary:'joint vs base'}
  const initial=read(join(home,capture,'plan.json'))
  assert.equal(capture,digest(initial))
  assert.deepEqual(initial,{...plan,revision:initial.revision,weights:{...weights,learned:weights.joint}})
  plan.capture=capture
  const key=digest(plan),dir=join(home,key)
  const tasks=included.map(job=>({job,key:digest([key,job]),file:join(dir,'games',job.i+'.json.gz')}))
  return {plan,key,dir,tasks}
}
export function simulate(M,job,base,weights){
  const {seat,config}=job
  assert.equal(job.rival,'champion')
  const game=open(config)
  try{
    const map=M.mapOf(game.view()),combat=game.s.rng>>>0,terrain=digest(JSON.stringify(map.tiles))
    const trace=[],menus=[]
    let turns=0,attacks=0
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1313Turn(v,{memory,weights:base})
      return v=>M.v1313Turn(v,{memory,weights,decide(kind,plans,pick){
        assert.ok(plans[pick])
        menus.push({round:v.round,offset:trace.length,kind,pick,plans:plans.map(p=>({name:p.name,x:p.x}))})
        return pick
      }})
    })
    const result=play(game,players,(_,k)=>{if(k===seat)turns++},(v,k,a)=>{
      trace.push([k,v.round,a])
      if(k===seat&&M.v1311Strike(a))attacks++
    })
    const outcome={win:result.winner===seat,timeout:result.reason==='timeout',score:score(result,seat,map.limit),
      turns,attacks,rounds:result.rounds,winner:result.winner,reason:result.reason,hp:result.hp,
      losses:result.losses,hash:traceHash(trace)}
    return {trace,menus,terrain,combat,result,outcome}
  }finally{game.dispose()}
}
export function validate(M,game,weights,job){
  assert.equal(game.outcome.hash,traceHash(game.trace))
  assert.equal(game.outcome.win,game.result.winner===job.seat)
  assert.equal(game.result.commands.reduce((s,n)=>s+n,0),game.trace.length)
  assert.equal(weights.strategyLimit,undefined)
  for(const m of game.menus)assert.equal(m.pick,M.v13AutoPick(m.kind,m.plans,weights))
}
// In the raw capture fit.model already included the accepted program.
// Keep those exact files. The duplicate joint run serves only as a
// reproducibility check. Never count it as a detached four-player head.
const capture='a6980249831d72257ad225a26a0f6d60b16609cf380105de09e5fbf4e786205e'
function prior(job,w){
  const file=join(home,capture,'games',job.i+'.json.gz')
  const saved=packed(file)
  assert.equal(saved.key,digest([capture,job]))
  assert.equal(saved.hash,digest(saved.result))
  const {data,reuse}=saved.result
  if(job.config.sides<4){
    assert.deepEqual(reuse,{program:'base',joint:'learned'})
    assert.deepEqual(Object.keys(data),['learned'])
    assert.equal(w.program.program.split,'sides')
    assert.equal(w.program.program.cut,3)
    assert.equal(w.program.program.left,null)
  }else{
    assert.equal(digest(data.learned),digest(data.joint))
    assert.equal(!!data.program,data.joint.menus.some(t=>t.pick!==0))
  }
  return saved
}
function record(M,job,w){
  const saved=prior(job,w),{data,reuse}=saved.result
  if(job.config.sides===4)data.learned=simulate(M,job,w.base,w.learned)
  for(const [name,t] of Object.entries(data))validate(M,t,w[name],job)
  return {data,reuse,prior:saved.hash}
}
if(workerData===tag){
  const M=runtime()
  installRankCache(M)
  await batch(url,tag,null,({task,weights})=>{
    const {job,file,key}=task
    assert.ok(!existsSync(file))
    const result=record(M,job,weights)
    compress(file,{key,hash:digest(result),result})
    return job.i
  })
}
export function evidence(M,db,task){
  const {job,file,key}=task,{plan:{weights,stage,search}}=db
  const saved=packed(file)
  assert.equal(saved.key,key)
  assert.equal(saved.hash,digest(saved.result))
  const {data,reuse}=saved.result,r=localRow(stage,job,search)
  assert.equal(r.rival,'champion')
  const priorResult=prior(job,weights)
  assert.equal(priorResult.hash,saved.result.prior)
  assert.deepEqual(priorResult.result.reuse,reuse)
  for(const [k,t] of Object.entries(priorResult.result.data)){
    if(job.config.sides===4&&k==='learned')continue
    assert.equal(digest(t),digest(data[k]))
  }
  const original={trace:r.trace,terrain:r.terrain,outcome:r.root}
  const all={base:original,...data}
  for(const [k,t] of Object.entries(data)){
    assert.equal(t.terrain,r.terrain)
    assert.equal(t.combat,data.learned.combat)
    validate(M,t,weights[k],job)
  }
  const {sides}=job.config
  if(sides<4)assert.deepEqual(reuse,{program:'base',joint:'learned'})
  else{
    assert.ok(data.joint)
    const off=data.joint.menus.every(t=>t.pick===0)
    assert.deepEqual(reuse,off?{program:'joint'}:{})
  }
  for(const [k,v] of Object.entries(reuse))all[k]=all[v]
  const edits={}
  for(const [k,v] of [['learned','base'],['joint','program']]){
    const list=all[k].menus.filter(t=>t.pick)
    const first=list[0],before=all[v],after=all[k]
    if(!first)assert.deepEqual(before.outcome,after.outcome)
    else assert.equal(traceHash(before.trace.slice(0,first.offset)),traceHash(after.trace.slice(0,first.offset)))
    edits[k]={total:list.length,kind:first?.kind??null,round:first?.round??null,
      from:first?.plans[0].name??null,to:first?.plans[first.pick].name??null}
  }
  const outcomes=Object.fromEntries(arms.map(k=>[k,all[k].outcome]))
  return {i:job.i,sides,seat:job.seat,terrain:r.terrain,seed:job.config.seed,mode:job.config.mode,
    fog:job.config.fog,rule:job.config.victory,hash:saved.hash,source:digest(r),reuse,edits,outcomes}
}
export function compare(rows,trial,ref='base'){
  const filter=f=>count(rows,t=>f(t.outcomes[trial],t.outcomes[ref]))
  const wins=filter(a=>a.win),base=filter((a,b)=>b.win)
  return {n:rows.length,wins,base,gain:filter((a,b)=>a.win&&!b.win),loss:filter((a,b)=>!a.win&&b.win),
    net:wins-base,changed:filter((a,b)=>a.hash!==b.hash),timeouts:filter(a=>a.timeout)}
}
export function inspect(rows){
  const arm=key=>compare(rows,key)
  const bands=rows.filter(t=>t.sides===4)
  return {n:rows.length,learned:arm('learned'),program:arm('program'),joint:arm('joint'),
    four:{learned:compare(bands,'learned'),program:compare(bands,'program'),joint:compare(bands,'joint'),
      addHead:compare(bands,'joint','program'),addProgram:compare(bands,'joint','learned')},
    multiple:count(rows,t=>t.edits.learned.total>1),picked:count(rows,t=>t.edits.learned.total>0)}
}
export async function run({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  const db=panel(),{key,dir,plan,tasks}=db
  const locked=verify||existsSync(join(dir,'summary.json')),release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=tasks.filter(t=>!existsSync(t.file)).sort((a,b)=>b.job.config.sides-a.job.config.sides)
    console.log(JSON.stringify({key,dir,tasks:tasks.length,todo:todo.length}))
    if(locked)assert.equal(todo.length,0)
    else if(todo.length)await batch(url,tag,todo.map(task=>({task,weights:plan.weights})),null,threads)
    const M=runtime(),rows=tasks.map(t=>evidence(M,db,t))
    assert.equal(new Set(rows.map(t=>t.terrain)).size,rows.length)
    const summary={key,hash:digest(rows),stats:inspect(rows),
      panels:Object.fromEntries([...Map.groupBy(rows,t=>t.sides)].map(([k,a])=>[k,inspect(a)]))}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary.stats))
    return {db,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
