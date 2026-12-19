// Paired search validation on a separate frozen batch of training maps.
// Freeze the list and budget before the first continuation. Only try new
// orders where *both* continuations failed, accounting for this separately.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {read,save,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {rescue,signatures,traceHash} from './mistvale-evolution-rescue.mjs'
import {auditTree,results} from './mistvale-evolution-ceiling.mjs'
import {auditCosts} from './mistvale-evolution-ceiling-cost.mjs'
import {confirm,winningEdits} from './mistvale-evolution-confirm.mjs'
import {explore} from './mistvale-evolution-explore.mjs'
import {inspect} from './mistvale-evolution-expeditions.mjs'

const tag='search-replication/',base=join(root,'training/mistvale/evolution'),river=join(base,'river')
const source=()=>digest([simulation(),version(['parallel','v13-auto-jobs','v13-auto-planner','v13-auto-gate',
  ...['kernel','frontier','rescue','ceiling','ceiling-cost','confirm','openings','sortie','explore',
    'expeditions','validation'].map(t=>'evolution-'+t)].map(t=>'mistvale-'+t+'.mjs'))])
const original=(stage,i)=>join(stagePath(river,stage),'search',i+'.json.gz')
const output=(dir,i)=>join(dir,'games',i+'.json.gz')

function prepare(stage,budget){
  const settings=read(join(river,'config.json')),revision=read(join(river,'upgrade-v3.json'))
  assert.ok(stage>=revision.first)
  const file=(k,name)=>read(join(stagePath(river,k),name+'.json'))
  const old=file(stage-1,'summary')
  function artifact(k,name,field){
    const data=file(k,name)
    assert.equal(digest(data),file(k,'summary').hashes[field])
    return data
  }
  const champion=old.champion?artifact(old.champion,'model','model'):settings.baseline
  const previous=artifact(stage-1,'model','model')
  const planner=old.planner.active?artifact(old.planner.active,'planner','proposal'):undefined
  const pool={champion,previous,planner,challenger:file(stage,'planner')??undefined}
  const id=digest({source:revision.current,pool})
  const jobs=schedule(settings,stage+8192,'search'),probes=selectProbes(jobs,stage)
  const rows=jobs.map(j=>{
    const data=packed(original(stage,j.i)),{row}=data
    const job={...j,probe:probes.has(j.i)}
    assert.equal(data.key,digest([id,'search',job,undefined,settings.budget]))
    assert.equal(data.hash,digest(row))
    for(const k of ['i','config','rival','seat'])assert.deepEqual(row[k],j[k])
    assert.equal(traceHash(row.trace),row.root.hash)
    return row
  })
  const hash=digest(rows)
  if(existsSync(join(stagePath(river,stage),'summary.json')))assert.equal(file(stage,'summary').hashes.search,hash)
  const remaining=rows.filter(r=>!signatures(r).best.outcome.win)
    .sort((a,b)=>b.rootCost.actions-a.rootCost.actions).map(row=>({i:row.i,origin:digest(row)}))
  return {rows,config:{stage,budget,source:source(),archive:hash,pool:{champion,previous},planner,
    roots:rows.filter(r=>r.root.win).length,initial:rows.length-remaining.length,maps:rows.length,jobs:remaining}}
}

function inspectCase(row,result,budget){
  const {pair,extra,proofs}=result
  auditTree(row,pair,budget)
  auditCosts(row,pair)
  let count=0
  for(const mode of ['greedy','beam'])if(pair[mode].outcome.win){
    count++
    assert.equal(proofs[mode].hash,pair[mode].outcome.hash)
    assert.equal(proofs[mode].edits,pair[mode].edits.length)
  }
  assert.equal(Object.keys(proofs).length,count)
  assert.equal(!!extra,!count)
  if(extra){
    assert.ok(extra.records.length<=budget+1&&extra.records.length>0)
    inspect(row,extra)
  }
}
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const config=read(join(dir,'config.json'))
  const {pool,planner,budget,stage}=config
  assert.equal(digest(config),key)
  assert.equal(source(),config.source)
  installRankCache(runtime())
  await batch(new URL(import.meta.url),workerData,null,({i,origin})=>{
    const {row}=packed(original(stage,i))
    assert.equal(digest(row),origin)
    const pair=rescue(row,pool,planner,budget),proofs={}
    for(const mode of ['greedy','beam'])if(pair[mode].outcome.win){
      const p=confirm(row,pool,winningEdits(row,pair,mode),pair[mode].outcome)
      proofs[mode]={hash:p.outcome.hash,actions:p.trace.length,edits:p.points.length}
    }
    const extra=Object.keys(proofs).length?null:explore(row,pool,budget)
    const result={pair,proofs,extra}
    inspectCase(row,result,budget)
    const hash=digest(result)
    compress(output(dir,i),{key,origin,hash,result})
    return hash
  })
}

export async function validation({stage=5,budget=4,threads=8,verify=false}={}){
  for(const n of [stage,budget,threads])assert.ok(Number.isSafeInteger(n)&&n>0)
  assert.ok(budget<=64&&threads<=16)
  const {rows,config}=prepare(stage,budget)
  const dir=join(base,'validation','river-'+stage+'-'+budget),key=digest(config)
  const unlock=verify?()=>{}:lock(dir)
  function record(name,data){
    const f=join(dir,name+'.json')
    if(verify||existsSync(f))assert.equal(digest(read(f)),digest(data))
    else save(f,data)
  }
  try{
    record('config',config)
    const todo=config.jobs.filter(t=>!existsSync(output(dir,t.i)))
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),todo,null,threads)
    }
    const games=config.jobs.map(({i,origin})=>{
      const data=packed(output(dir,i))
      assert.equal(data.key,key)
      assert.equal(data.origin,origin)
      assert.equal(data.hash,digest(data.result))
      inspectCase(rows[i],data.result,budget)
      return data.result
    })
    const pairs=games.map(t=>t.pair)
    const result=pairs.length?results(pairs):{maps:0,union:0}
    const proofs=games.flatMap(t=>Object.values(t.proofs))
    const extra=games.map(t=>t.extra).filter(Boolean)
    const wins=extra.filter(t=>t.win),trials=extra.flatMap(t=>t.records.slice(1))
    const actions=items=>items.reduce((n,t)=>n+t.cost.actions,0)
    const summary={key,stage,budget,trainingMaps:config.maps,roots:config.roots,initial:config.initial,
      ...result,games:digest(games.map(t=>digest(t))),replays:proofs.length+wins.length,
      replayed:proofs.reduce((n,t)=>n+t.actions,0)+wins.reduce((n,t)=>n+t.win.actions,0),
      extra:{maps:extra.length,wins:wins.length,root:actions(extra.map(t=>t.records[0])),
        trials:trials.length,spent:actions(trials),combos:wins.filter(t=>t.win.edits.length>=2).length},
      combined:config.initial+result.union+wins.length}
    record('summary',summary)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},budget:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['stage','budget','threads'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await validation(v))
}
