// Branch search development only. A run starts from a fixed, verified set
// of previously unsolved training games. No new player model is trained.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,root,version,environment} from './mistvale-evolution-jobs.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {rescue,signatures,revise,traceHash} from './mistvale-evolution-rescue.mjs'

const tag='rescue-ceiling/',base=join(root,'training/mistvale/evolution'),river=join(base,'river')
const original=i=>join(stagePath(river,4),'search',i+'.json.gz')
const file=(dir,i)=>join(dir,'games',i+'.json.gz')
const source=()=>digest([environment(),version(['parallel','v13-auto-gate','v13-auto-planner','v13-auto-jobs',
  ...['budget','rank-cache','search','frontier','kernel','rescue','ceiling'].map(s=>'evolution-'+s)]
  .map(s=>'mistvale-'+s+'.mjs'))])
function load(){
  const path=stagePath(river,4),before=stagePath(river,3)
  const book=read(join(path,'summary.json')),old=read(join(before,'summary.json'))
  assert.equal(book.hashes.prev,digest(old))
  assert.equal(old.champion,0)
  assert.equal(old.planner.active,3)
  const planner=read(join(before,'planner.json')),previous=read(join(before,'model.json'))
  assert.equal(old.hashes.proposal,digest(planner))
  assert.equal(old.hashes.model,digest(previous))
  const rows=Array.from({length:book.maps},(_,i)=>{
    const {row,hash}=packed(original(i))
    assert.equal(row.i,i)
    assert.equal(hash,digest(row))
    assert.equal(row.root.hash,traceHash(row.trace))
    return row
  })
  assert.equal(book.hashes.search,digest(rows))
  const jobs=rows.filter(t=>!signatures(t).best.outcome.win).map(row=>({i:row.i,origin:digest(row)}))
  assert.equal(jobs.length,50)
  return {book,rows,pool:{previous,champion:empty()},planner,jobs}
}
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const config=read(join(dir,'config.json'))
  assert.equal(config.source,source())
  assert.equal(digest(config),key)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({i,origin})=>{
    const {row}=packed(original(i))
    assert.equal(digest(row),origin)
    const result=rescue(row,config.pool,config.planner,config.budget)
    const hash=digest(result)
    compress(file(dir,i),{key,origin,hash,result})
    return hash
  })
}

export function auditTree(row,result,budget){
  assert.equal(result.i,row.i)
  assert.equal(row.config.seed,result.seed)
  assert.equal(row.seat,result.seat)
  assert.deepEqual(result.root,row.root)
  const info=signatures(row)
  assert.equal(result.incumbent,info.best.id)
  assert.deepEqual(result.initial,info.best.outcome)
  const prior=new Map([['root',{trace:row.trace,outcome:row.root,edits:[]}]])
  for(const [arm,path] of [['main',row],['probe',row.probe]])if(path){
    for(const [i,t] of path.trials.entries()){
      const parent=prior.get(t.parent<0?'root':arm+'/'+t.parent)
      const trace=parent.trace.slice(0,t.offset).concat(t.suffix)
      assert.equal(traceHash(trace),t.after.hash)
      prior.set(arm+'/'+i,{trace,outcome:t.after,edits:revise(parent.edits,t)})
    }
  }
  for(const p of result.parents)assert.deepEqual(prior.get(p.id).edits,p.edits)
  for(const mode of ['greedy','beam']){
    const arm=result[mode],paths=new Map(result.parents.map(p=>[p.id,prior.get(p.id)]))
    const seen=new Set([...prior.values()].map(p=>digest(p.edits)))
    assert.ok(arm.trials.length<=budget)
    assert.equal(arm.cap,Math.ceil(row.rootCost.actions*budget*.75))
    let best=result.incumbent,spent=0
    for(const [i,t] of arm.trials.entries()){
      assert.equal(t.incumbentBefore,best)
      if(mode==='greedy')assert.equal(t.parent,best)
      const parent=paths.get(t.parent),old=paths.get(best).outcome
      assert.ok(parent&&!old.win&&spent<arm.cap)
      assert.deepEqual(t.edits,revise(parent.edits,t))
      assert.ok(!seen.has(digest(t.edits)),'Duplicate intervention sequence')
      seen.add(digest(t.edits))
      assert.equal(t.before,parent.outcome.score)
      assert.equal(t.gain,t.after.score-t.before)
      const prefix=parent.trace.slice(0,t.offset)
      assert.equal(traceHash(prefix),t.prefix)
      const trace=prefix.concat(t.suffix)
      assert.equal(traceHash(trace),t.after.hash)
      assert.equal(t.after.win,t.after.winner===row.seat)
      assert.equal(t.after.timeout,t.after.reason==='timeout')
      assert.ok(t.replayFrom>=0&&t.replayFrom<=t.offset)
      assert.equal(trace[t.replayFrom][0],row.seat)
      assert.equal(trace[t.replayFrom][1],t.round)
      assert.equal(t.cost.actions,trace.length-t.replayFrom)
      spent+=t.cost.actions
      assert.equal(t.spent,spent)
      assert.equal(t.eligible,spent<=arm.cap)
      assert.equal(t.accepted,t.eligible&&(t.after.win!==old.win?t.after.win:t.after.score>old.score))
      const id='trial/'+i
      paths.set(id,{trace,outcome:t.after,edits:t.edits})
      if(t.accepted)best=id
    }
    assert.equal(arm.best,best)
    assert.equal(arm.spent,spent)
    assert.deepEqual(arm.outcome,paths.get(best).outcome)
    assert.deepEqual(arm.edits,paths.get(best).edits)
  }
}
export function results(records){
  const pairs=records.map(r=>({seed:r.seed,seat:r.seat,base:r.greedy.outcome,candidate:r.beam.outcome}))
  const sum=key=>records.reduce((n,r)=>n+r.work[key],0)
  function arm(mode){
    const runs=records.map(r=>r[mode]),wins=runs.filter(r=>r.outcome.win)
    const trials=runs.flatMap(r=>r.trials)
    const curve=Array.from({length:Math.max(...runs.map(r=>r.trials.length))},(_,k)=>
      wins.filter(r=>r.trials.length<=k+1).length)
    return {wins:wins.length,curve,combos:wins.filter(t=>t.edits.length>=2).length,
      viaNonBest:wins.filter(t=>t.trials.at(-1).parent!==t.trials.at(-1).incumbentBefore).length,
      trials:trials.length,unchanged:trials.filter(t=>!t.changed).length,
      spent:runs.reduce((s,r)=>s+r.spent,0),
      scored:trials.reduce((s,t)=>s+(t.eligible?t.cost.actions:0),0),
      over:trials.filter(t=>!t.eligible).length}
  }
  return {maps:pairs.length,shared:{root:sum('root'),restore:sum('restore')},
    greedy:arm('greedy'),beam:arm('beam'),comparison:evaluate(pairs),
    union:pairs.filter(t=>t.base.win||t.candidate.win).length}
}
export async function ceiling({threads=8,budget=12,verify=false,jobs:limit}={}){
  assert.ok(Number.isSafeInteger(budget)&&budget>=1&&budget<=64)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  if(limit!==undefined)assert.ok(Number.isSafeInteger(limit)&&limit>0&&!verify)
  const {rows,jobs,book,pool,planner}=load()
  const dir=join(base,'ceiling','river-4-'+budget)
  const config={source:source(),archive:book.hashes.search,pool,planner,budget,jobs}
  const key=digest(config),unlock=verify?()=>{}:lock(dir)
  function record(name,value){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Changed '+path)
    else save(path,value)
  }
  try{
    record('config',config)
    const missing=jobs.filter(t=>!existsSync(file(dir,t.i)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')),'Missing archived trial')
      const todo=missing.slice(0,limit)
      const hashes=await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),todo,null,threads)
      for(const [k,t] of todo.entries())assert.equal(hashes[k],packed(file(dir,t.i)).hash)
      if(todo.length<missing.length)return {complete:false,done:jobs.length-missing.length+todo.length}
    }
    const all=jobs.map(({i,origin})=>{
      const data=packed(file(dir,i))
      assert.equal(data.key,key)
      assert.equal(data.origin,origin)
      assert.equal(data.hash,digest(data.result))
      auditTree(rows[i],data.result,budget)
      return data.result
    })
    const summary={complete:true,key,games:digest(all.map(r=>digest(r))),...results(all)}
    record('summary',summary)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{budget:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},jobs:{type:'string'}}})
  for(const k of ['budget','threads','jobs'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await ceiling(v))
}
