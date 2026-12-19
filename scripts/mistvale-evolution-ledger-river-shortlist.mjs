// Post-commit advisor. Keep the existing deployment and training gate
// immutable. Produce a distinct proposal only on witnessed command changes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {views,controls} from './mistvale-evolution-ledger-river-views.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {assemble,versions} from './mistvale-evolution-ledger-river-policy.mjs'
import {fit,counts} from './mistvale-evolution-ledger-river-learn.mjs'
import {bank,select,verdict,supplement} from './mistvale-evolution-ledger-river-distinct.mjs'
import {queue,play} from './mistvale-evolution-ledger-river-play.mjs'
const revision=version([import.meta.url,...['distinct','views','play','learn','policy']
  .map(t=>'mistvale-evolution-ledger-river-'+t+'.mjs')])
const get=(folder,k)=>read(join(folder,k+'.json'))
const base={schema:1,stage:0,heads:{}}
export function inputs(db,through){
  const refs={base},history=[]
  // Deliberately isolate strategy from other heads and programs. No
  // equivalence is asserted for multi-head controllers.
  for(let n=7;n<=through;n++){
    const folder=stagePath(river,n),raw=get(folder,'model'),commit=get(folder,'summary')
    assert.equal(digest(raw),commit.hashes.model)
    if(!raw.heads.strategy)continue
    assert.equal(raw.strategyLimit,1)
    const key='river-'+n
    const weights={schema:1,stage:n,heads:{strategy:raw.heads.strategy},strategyLimit:1}
    refs[key]=weights
    history.push({key,source:commit.hashes.model,rule:digest(weights.heads),isolation:!!raw.program||Object.keys(raw.heads).length>1})
  }
  for(let n=37;n<=through;n++){
    const folder=stagePath(db.state.folder,n),forecast=get(folder,'forecast')
    assert.equal(digest(forecast),get(folder,'summary').forecast)
    refs['used-'+n]=forecast.frozen.weights
  }
  const proposal=fit(db.state.history,db.state.retired)
  assert.deepEqual(proposal,get(stagePath(db.state.folder,through),'next'))
  return {models:{...refs,next:proposal.weights,...versions},references:Object.keys(refs),history,proposal,
    retired:db.state.retired}
}
function fingerprints(b){
  return {scope:b.scope,ids:b.ids,records:Object.fromEntries(Object.entries(b.records).map(([k,r])=>
    [k,{decision:r.hash,commands:r.commands,active:r.events.filter(Boolean).length,
      traces:r.traces.filter(Boolean).length}]))}
}
function brief(v){
  return {key:v.key,status:v.status,alias:v.alias,changes:v.checks.map(t=>t.changes)}
}
export function advise(db,input){
  const {models,references,proposal,retired}=input
  const all=bank(db,models)
  const deployed=select(all,references,['next'])
  const bySide={},routes={},pending=[]
  for(const n of counts){
    const b=bank(db,models,n),ranks=proposal.ranking[n]
    // Test the high-ranked supported alternatives first. Repetitions of
    // successful policies may be kept as controls but not as discoveries.
    const eligible=t=>t.reason==='eligible'&&!retired.some(x=>x.n===n&&x.k===t.k&&x.until>=proposal.stage)
    const sorted=ranks.filter(eligible).concat(ranks.filter(t=>!eligible(t)))
    const labels=select(b,references,sorted.map(t=>t.k))
    const chosen=sorted.find(t=>eligible(t)&&labels.accepted.includes(t.k))
    routes[n]=chosen?.k??'base'
    const probe=supplement(b,labels.history.concat(labels.queue),2)
    pending.push(...probe.jobs)
    bySide[n]={eligible:sorted.filter(eligible).map(t=>t.k),probes:probe,
      decisions:labels,profiles:fingerprints(b)}
  }
  const candidate=assemble(routes,proposal.stage)
  const extra=bank(db,{...models,alternative:candidate})
  const test=verdict(extra,'alternative',deployed.controls.concat('next'))
  const newWeights=test.status==='new'?candidate:null
  return {profiles:fingerprints(all),deployed,bySide,routes,test,newWeights,pending,
    summary:{historical:deployed.history.map(brief),controls:deployed.controls,proposed:brief(deployed.queue[0]),
      bySide:Object.fromEntries(counts.map(n=>[n,bySide[n].decisions.queue.map(brief)])),
      routes,alternative:brief(test),novel:!!newWeights}}
}
export async function shortlist({through=37,budget=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0&&budget<=6)
  const db=await views(through),input=inputs(db,through)
  const before=advise(db,input),requests=[]
  // Up to two matched labels per count. This is a novelty audit. Its answers
  // never update scores, support counts, the current learner or its labels.
  for(const n of counts){
    const list=before.bySide[n].probes.jobs
    if(!list.length||list.length+requests.length>budget)continue
    for(const item of list){
      const r=db.rows.find(t=>t.id===item.id)
      assert.equal(r.sides,n)
      const k='check-'+item.k
      r.events[k]=item.event
      requests.push({id:item.id,k,weights:input.models[item.k]})
    }
  }
  const jobs=queue(db.rows,requests)
  assert.equal(jobs.length,requests.length)
  const plan={revision,through,budget,views:db.key,input:digest(input),before:digest(before),jobs}
  const key=digest(plan),folder=join(home,'shortlist',key)
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const played=jobs.length?await play({rows:db.rows,controls:controls(db),jobs,folder,source:key,
      verify:done,threads:1,progress:(i,n)=>console.error(i+'/'+n)}):[]
    const after=advise(db,input)
    const summary={key,through,heads:input.history.length,
      rules:new Set(input.history.map(t=>t.rule)).size,
      behaviors:new Set(input.history.map(t=>after.profiles.records[t.key].decision)).size,
      roots:db.rows.length,played:digest(played),extra:played.length,after:digest(after),
      controls:after.summary.controls,proposed:after.summary.proposed,
      routes:after.routes,alternative:after.summary.alternative,novel:!!after.newWeights,
      trainingOnly:true,promote:false}
    for(const [k,v] of Object.entries({input,before,played,after,summary}))write(folder,k,v,done)
    return summary
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},budget:{type:'string'},verify:{type:'boolean'}}})
  console.log(await shortlist({through:Number(v.through??37),budget:Number(v.budget??4),verify:v.verify}))
}
