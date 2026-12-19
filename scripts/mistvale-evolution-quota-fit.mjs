// One predeclared budget-cost challenger. Its statistics describe only
// the two historical arms. New candidate outcomes belong to stage 26.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {gzipSync} from 'node:zlib'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {evolve} from './mistvale-v13-auto-planner.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {training,forward,anchor,home,batch,history,environmentKey,parent} from './mistvale-evolution-quota-source.mjs'
import {comparison,labels,overrunWeight} from './mistvale-evolution-quota-labels.mjs'

export const revision=version([import.meta.url,...['quota-source','quota-labels','quota-trial','workers',
  'search','strategy','budget','rescue'].map(s=>'mistvale-evolution-'+s+'.mjs'),
  'mistvale-v13-auto-planner.mjs','mistvale-v13-auto-gate.mjs','mistvale-v13-auto-jobs.mjs'])

function distinct(set,value){
  assert.ok(!set.has(value),'Duplicate training map or seed')
  set.add(value)
}
export function totals(stages){
  const sum=f=>stages.reduce((n,t)=>n+f(t),0)
  const values=Object.fromEntries(['maps','repeats','observed','eligible','boundary','excluded',
    'beyondAccepted','retained'].map(k=>[k,sum(t=>t.stats[k])]))
  const probes=sum(t=>t.gate.maps)
  const historical=Object.fromEntries(['base','candidate'].map(k=>[k,{
    wins:sum(t=>t.arms[k].wins),used:sum(t=>t.arms[k].used),beyond:sum(t=>t.arms[k].beyond)
  }]))
  return {...values,probes,historical}
}
export function contract(env){
  return {revision,source:env.source,simulation:env.engine,anchor,training,forward,budget:env.config.budget,
    score:'original plannerGate with terminal outcomes on the shared prefix budget',
    target:{boundaryWeight:overrunWeight,eligible:'original',boundary:'negative fractional overshoot',
      excluded:'no training credit',deduplicate:'first occurrence in original trainer order'},
    fitting:{stage:training.at(-1)+1,profile:'parent',algorithm:'evolve',budgetAware:true},
    trial:{reference:'incumbent at opening',selection:'official selectProbes, search only',
      samePool:true,publish:false}}
}
export function build(){
  const env=environmentKey(),protocol=contract(env)
  const commits=history(env.source),latest=commits.at(-1),baseline=parent(latest)
  const seeds=new Set(),terrains=new Set(),stages=[],archive=[],original=[],log=[]
  let redundancy
  for(const commit of commits){
    const {data,rows}=batch(env,commit)
    const {gate,arms}=comparison(rows,protocol.budget)
    assert.deepEqual(gate,commit.planner.test,'Original planner contest not reproduced')
    const result=labels(rows,commit.stage,protocol.budget)
    assert.equal(digest(result.original),digest(data.searcher),'Search example order changed')
    for(const row of rows){
      distinct(seeds,row.config.seed)
      distinct(terrains,row.terrain)
    }
    archive.push(result.quota)
    original.push(result.original)
    log.push(...result.log)
    stages.push({stage:commit.stage,commit:digest(commit),search:commit.hashes.search,
      data:commit.hashes.data,gate,arms,stats:result.stats})
    redundancy=data.redundancy
  }
  const fit=series=>({...evolve(protocol.fitting.stage,series,baseline),
    profile:baseline.profile,redundancy,budgetAware:true})
  const model=fit(archive),control=fit(original),stats=totals(stages)
  // Same RNG stream and architecture isolates the training-label change.
  for(const k of ['stage','explore','curiosity','profile','budgetAware','redundancy'])
    assert.deepEqual(model[k],control[k])
  assert.equal(model.samples,stats.retained)
  assert.equal(control.samples,stats.observed)
  assert.notEqual(digest(model.trees),digest(control.trees))
  const maps={seeds:[...seeds],terrains:[...terrains]}
  const plan={protocol,stages,stats,parent:{stage:baseline.stage,key:digest(baseline)},
    labelHash:digest(log),maps:digest(maps),control:digest(control),model:digest(model)}
  return {plan,log,maps,model,control,key:digest(plan)}
}
function item(dir,name,x,locked,compress=false){
  const path=join(dir,name+(compress?'.json.gz':'.json'))
  if(!locked&&!existsSync(path)){
    const text=JSON.stringify(x)+'\n'
    writeFileSync(path,compress?gzipSync(text):text,{flag:'wx'})
  }
  assert.equal(digest(compress?packed(path):read(path)),digest(x),'Mismatched quota '+name)
}
export function validateSeal(key,record,env){
  const {plan,model,control,maps,log}=record
  assert.equal(digest(plan),key)
  assert.deepEqual(plan.protocol,contract(env))
  assert.equal(digest(model),plan.model)
  assert.equal(digest(control),plan.control)
  assert.equal(digest(log),plan.labelHash)
  assert.equal(digest(maps),plan.maps)
  assert.equal(plan.stats.observed,log.length)
  assert.equal(plan.stats.retained,model.samples)
  assert.equal(plan.stats.observed,control.samples)
  assert.deepEqual(plan.stats,totals(plan.stages))
  assert.deepEqual(plan.stages.map(t=>t.stage),training)
  assert.equal(plan.stages.at(-1).commit,anchor)
  assert.equal(new Set(maps.seeds).size,plan.stats.maps)
  assert.equal(new Set(maps.terrains).size,plan.stats.maps)
  return key
}
export function frozen(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,key),env=environmentKey()
  const load=k=>read(join(dir,k+'.json'))
  const plan=load('plan'),model=load('model'),control=load('control'),maps=load('maps')
  const log=packed(join(dir,'labels.json.gz'))
  validateSeal(key,{plan,model,control,maps,log},env)
  assert.deepEqual(load('summary'),{key,model:plan.model,stats:plan.stats})
  return {dir,key,plan,model,maps,env}
}
export function freeze({verify=false}={}){
  const result=build()
  const {plan,model,maps,control,log,key}=result,dir=join(home,key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    item(dir,'plan',plan,locked)
    item(dir,'model',model,locked)
    item(dir,'control',control,locked)
    item(dir,'maps',maps,locked)
    item(dir,'labels',log,locked,true)
    const summary={key,model:plan.model,stats:plan.stats}
    item(dir,'summary',summary,locked)
    const result=frozen(key)
    console.log(JSON.stringify({dir,...summary}))
    return result
  }finally{release()}
}
if(import.meta.main)freeze(parseArgs({options:{verify:{type:'boolean'}}}).values)
