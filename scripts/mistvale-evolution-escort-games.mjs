// Replay two failed recruitment programs on the fixed hard assignments.
// Use each real loss (same purchases, opponent and RNG) as its own control.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {outcome,panel,file} from './mistvale-evolution-lineup-games.mjs'
import {lineup} from './mistvale-evolution-lineup-policy.mjs'
import {portfolio} from './mistvale-evolution-lineup-portfolio.mjs'
import {escort} from './mistvale-evolution-escort.mjs'

const url=new URL(import.meta.url)
export const previous='da5fde82d8551cdf7f3649a0921817d5ea2453ac9e1e57520b6a56c27fd512e4'
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['lineup-games','lineup-trial',
  'lineup-policy','lineup-portfolio','lineup-archive','escort','joint-brain','joint-orders',
  'joint-search','joint-policy','march-field','duty-line','rendezvous-play','adaptive-driver',
  'known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='escort/'+revision+'/'
export function source(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const old=panel(),plans=new Map()
  const tasks=[],records=[]
  for(const mode of ['wing','portfolio']){
    const attempts=prior.attempts.filter(t=>t.mode==='lineup-'+mode&&prior.remaining.includes(t.id))
    assert.deepEqual(attempts.map(t=>t.id),prior.remaining)
    for(const t of attempts){
      const job=old.jobs[t.local]
      assert.equal(job.id,t.id)
      const path=join(root,'training/mistvale/evolution/lineup',t.key)
      if(!plans.has(t.key)){
        const plan=read(join(path,'plan.json'))
        assert.equal(t.key,digest(plan))
        plans.set(t.key,plan)
      }
      const opening=plans.get(t.key).tasks.find(r=>r.id===t.id&&r.mode===mode)
      assert.equal(opening.proof,digest(job.proof))
      const {data,link}=packed(join(root,t.file))
      assert.equal(link,t.link)
      assert.equal(link,digest([t.key,opening,data]))
      assert.deepEqual(check(job,data),t.result)
      assert.equal(t.result.win,false)
      const task={id:t.id,mode,link,parent:t.key,local:t.local,proof:opening.proof}
      tasks.push(task)
      records.push({job,opening,control:data})
    }
  }
  const {seal}=loadModel()
  const plan={revision,previous,tasks,seal},key=digest(plan)
  return {prior,plan,key,records,dir:join(root,'training/mistvale/evolution/escort',key)}
}
export function play(M,job,opening,model){
  return match(M,job.proof,ctx=>{
    const driver=opening.mode==='wing'?lineup(M,ctx,()=>opening.policy):portfolio(M,ctx,opening.model)
    return escort(M,ctx,model,driver)
  })
}
export function verify(record,data){
  const {job,opening,control}=record
  const seat=job.proof.row.seat
  const r=check(job,data),prior=outcome(control,seat),actual=outcome(data,seat)
  const commands=data.events.filter(e=>e.escort)
  assert.deepEqual(data.events.slice(0,control.events.length),control.events)
  assert.equal(data.events.length,control.events.length+commands.length)
  const first=commands[0]
  if(first){
    assert.ok(first.turn>5&&first.turn<=24&&first.step===0)
    assert.deepEqual(data.trace.slice(0,first.offset),control.trace.slice(0,first.offset))
    for(const e of commands){
      assert.ok(e.step>=0&&e.step<5&&e.turn===first.turn+e.step)
      assert.equal(e.round-first.round,e.step)
      assert.ok(Number.isFinite(e.forecast.chance))
    }
  }else assert.deepEqual(r,prior.result)
  return {id:job.id,seat,mode:opening.mode,prior,actual,orders:commands.length,
    start:first?.round??null,turns:new Set(commands.map(t=>t.turn)).size,
    stages:commands.map(t=>t.stage),modes:[...new Set(commands.map(t=>t.mode))]}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,opening,path,key})=>{
    const data=play(M,job,opening,model),link=digest([key,data])
    if(repeat)assert.equal(link,packed(path).link)
    else{assert.ok(!existsSync(path));compress(path,{link,data})}
    return link
  })
}
export function stats(rows){
  const count=f=>rows.filter(f).length
  return {n:rows.length,commands:count(t=>t.orders),changed:count(t=>t.actual.result.hash!==t.prior.result.hash),
    repeated:count(t=>t.turns>1),better:count(t=>t.actual.rank<t.prior.rank),worse:count(t=>t.actual.rank>t.prior.rank),
    wins:rows.filter(t=>t.actual.result.win).map(t=>t.id)}
}
export async function run({threads=2,verify:locked=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=4)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=source(),{dir,key,plan,records}=db
  const sealed=locked||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=plan.tasks.map((t,j)=>({j,key:digest([key,t]),path:file(dir,t)}))
    const inspect=({j,key,path})=>{
      const {data,link}=packed(path)
      assert.equal(link,digest([key,data]))
      return {...verify(records[j],data),link}
    }
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.path))
      return !existsSync(t.path)||repeat&&inspect(t).actual.result.win
    }).map(t=>({...t,job:records[t.j].job,opening:records[t.j].opening}))
    console.log(JSON.stringify({dir,key,todo:todo.length,repeat}))
    if(todo.length)await batch(url,tag+key+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(inspect)
    const summary={key,hash:digest(rows),byMode:Object.fromEntries([...Map.groupBy(rows,t=>t.mode)]
      .map(([k,g])=>[k,stats(g)]))}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
