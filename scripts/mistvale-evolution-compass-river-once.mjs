// Intervene at most once, matching the training head calibration target.
// State belongs to the seat, not to the public model or an engine singleton.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {panel,simulate,compare} from './mistvale-evolution-compass-river.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-compass-river.mjs'])
const tag='compass-once/'+revision
export function limitOpening(){
  let used=false
  return (kind,plans,pick)=>{
    if(kind!=='opening'||!pick)return pick
    if(used)return 0
    used=true
    return pick
  }
}
export function once(M,weights,job){
  const limit=limitOpening()
  const local=Object.create(M)
  local.v1313Turn=(v,model,...rest)=>{
    if(!model.decide)return M.v1313Turn(v,model,...rest)
    const decide=(kind,options,pick)=>model.decide(kind,options,limit(kind,options,pick))
    return M.v1313Turn(v,{...model,decide},...rest)
  }
  return simulate(local,job,weights.base,weights.joint)
}
function original(task){
  const t=packed(task.file)
  assert.equal(t.hash,digest(t.result))
  assert.equal(t.key,task.key)
  return t.result.data.joint??t.result.data.learned
}
export function check(M,data,previous,job,weights){
  const limit=limitOpening(),denied=[]
  assert.equal(data.terrain,previous.terrain)
  assert.equal(data.combat,previous.combat)
  assert.equal(data.outcome.hash,traceHash(data.trace))
  assert.equal(data.outcome.win,data.result.winner===job.seat)
  assert.equal(data.trace.length,data.result.commands.reduce((s,n)=>s+n,0))
  for(const [j,t]of data.menus.entries()){
    const raw=M.v13AutoPick(t.kind,t.plans,weights.joint)
    assert.equal(t.pick,limit(t.kind,t.plans,raw))
    if(denied.length===0)assert.deepEqual(previous.menus[j],{...t,pick:raw})
    if(raw!==t.pick)denied.push(t.offset)
  }
  if(!denied.length)assert.equal(data.outcome.hash,previous.outcome.hash)
  else{
    const offset=denied[0]
    assert.equal(traceHash(data.trace.slice(0,offset)),traceHash(previous.trace.slice(0,offset)))
  }
  return denied
}
if(workerData===tag){
  const M=runtime()
  installRankCache(M)
  await batch(url,tag,null,({job,file,key,weights})=>{
    assert.ok(!existsSync(file))
    const data=once(M,weights,job)
    compress(file,{key,data,hash:digest(data)})
    return true
  })
}
export async function run({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  const db=panel(),summary=read(join(db.dir,'summary.json')),rows=read(join(db.dir,'rows.json'))
  assert.equal(summary.key,db.key)
  assert.equal(summary.hash,digest(rows))
  const {weights}=db.plan
  assert.deepEqual(Object.keys(weights.joint.heads),['opening'])
  const plan={revision,parent:db.key,data:summary.hash,limit:1,selected:rows.filter(t=>t.edits.joint.total>1).map(t=>t.i)}
  const id=digest(plan),dir=join(db.dir,'once',id)
  const tasks=db.tasks.map(({job})=>({job,weights,key:digest([id,job]),file:join(dir,'games',job.i+'.json.gz')}))
  const locked=verify||existsSync(join(dir,'summary.json')),release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=tasks.filter(t=>plan.selected.includes(t.job.i)&&!existsSync(t.file))
      .sort((a,b)=>b.job.config.sides-a.job.config.sides)
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(locked)assert.equal(todo.length,0)
    else if(todo.length)await batch(url,tag,todo,null,threads)
    const M=runtime()
    const out=tasks.map(({job,key,file},j)=>{
      const row=rows[j],before=original(db.tasks[j]),reused=!plan.selected.includes(job.i)
      assert.equal(row.i,job.i)
      assert.equal(row.outcomes.joint.hash,before.outcome.hash)
      const sample=reused?{data:before}:packed(file)
      if(!reused)assert.deepEqual([sample.key,sample.hash],[key,digest(sample.data)])
      const denied=check(M,sample.data,before,job,weights)
      assert.equal(denied.length===0,reused)
      return {...row,reused,denied,outcomes:{...row.outcomes,once:sample.data.outcome}}
    })
    const stats=xs=>Object.fromEntries(['base','learned','program','joint'].map(k=>[k,compare(xs,'once',k)]))
    const result={id,hash:digest(out),all:stats(out),panels:Object.fromEntries(
      [...Map.groupBy(out,t=>t.sides)].map(([k,a])=>[k,stats(a)]))}
    write(dir,'rows',out,locked)
    write(dir,'summary',result,locked)
    console.log(JSON.stringify(result.all))
    return {result,dir,out}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
