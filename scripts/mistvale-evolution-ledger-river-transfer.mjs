// A model that was indistinguishable on yesterday's maps may diverge
// tomorrow. Recheck all aliases, and keep diagnostic labels out of fit().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {inputs,advise,shortlist} from './mistvale-evolution-ledger-river-shortlist.mjs'
import {bank,pair,select} from './mistvale-evolution-ledger-river-distinct.mjs'
import {rebuild,views} from './mistvale-evolution-ledger-river-views.mjs'
import {token} from './mistvale-evolution-ledger-river-policy.mjs'
const priorKey='11bf0fd9acff7b7d77213b8425cd2a137d1cc96fc1bed5b136a6be20bdc45e52'
const revision=version([import.meta.url,...['views','shortlist','distinct','learn','policy']
  .map(k=>'mistvale-evolution-ledger-river-'+k+'.mjs')])
const get=(folder,k)=>read(join(folder,k+'.json'))
const stage=(db,n)=>stagePath(db.state.folder,n)

export function novelty(after,proposal){
  const v=after.deployed.queue.find(t=>t.key==='next')
  assert.ok(v)
  if(v.status==='new')return {action:'challenge',name:'next',weights:proposal.weights,proof:v}
  if(after.test.status==='new'){
    assert.ok(after.newWeights)
    return {action:'challenge',name:'alternative',weights:after.newWeights,proof:after.test}
  }
  return {action:'retain-control',name:null,weights:null,reason:v.status,proof:v}
}
// Only use receipts to decide what really changed. Never merge an audit
// label into the value estimator or the results for the test stage.
export function enriched(db,played){
  const rows=db.rows.map(r=>({...r,labels:{...r.labels}}))
  for(const t of played){
    const row=rows.find(r=>r.id===t.id),k=token(t.trigger)
    assert.ok(row&&row.stage<=37&&k!=='base'&&t.outcome.hash)
    assert.equal(!!t.first,row.base.hash!==t.outcome.hash)
    if(row.labels[k])assert.deepEqual(row.labels[k],t.outcome)
    row.labels[k]=t.outcome
  }
  return {...db,rows}
}
export function review(db,reference,comparison){
  const b=bank(db,reference.models)
  const control=select(b,reference.references,['next'])
  const r=b.records.next
  assert.equal(comparison.games.length,b.ids.length)
  for(const [i,id] of b.ids.entries()){
    const t=comparison.games.find(z=>z.id===id)
    assert.equal(t.base.hash,b.records.base.traces[i])
    assert.equal(t.candidate.hash,r.traces[i])
    assert.equal(t.old.hash,b.records.draft.traces[i])
  }
  return {scope:b.scope,n:b.ids.length,controls:control.controls,classification:control.queue[0],
    comparisons:comparison.all,commands:r.commands}
}
export function aliasCheck(db,reference,previous){
  const results=[]
  for(const n of [0,2,3,4]){
    const b=bank(db,reference.models,n)
    const audit=n?previous.bySide[n].decisions:previous.deployed
    for(const row of [...audit.history,...audit.queue]){
      if(row.status!=='repeat')continue
      results.push({sides:n||null,k:row.key,old:row.alias,now:pair(b,row.key,row.alias)})
    }
  }
  return results
}
export async function transfer(through=38,verify=false){
  assert.ok(Number.isSafeInteger(through)&&through>=38&&through<=4999)
  const prior=await shortlist({through:37,budget:6,verify:true})
  assert.equal(prior.key,priorKey)
  const anchor=join(home,'shortlist',priorKey),extras=get(anchor,'played')
  assert.equal(digest(extras),prior.played)
  const initial=get(anchor,'input'),old=get(anchor,'after')
  assert.equal(digest(old),prior.after)
  const raw=await views(through),db=enriched(raw,extras)
  const earlier=await views(through-1)
  const refs=through===38?initial:inputs(earlier,through-1)
  const before=through===38?old:advise(enriched(earlier,extras),refs)
  const fresh={key:digest([db.key,through]),rows:db.rows.filter(t=>t.stage===through),
    contexts:db.contexts.filter(t=>t.id.startsWith(through+'-'))}
  const summary=get(stage(db,through),'summary')
  const comparison=get(stage(db,through),'comparison')
  assert.equal(summary.comparison,digest(comparison))
  const frozen=get(stage(db,through),'forecast')
  assert.equal(summary.forecast,digest(frozen))
  assert.deepEqual(frozen.frozen,refs.proposal)
  const test=review(fresh,refs,comparison)
  const aliases=aliasCheck(fresh,refs,before)
  const input=inputs(raw,through)
  const after=advise(db,input)
  const decision=novelty(after,input.proposal)
  const plan={revision,prior:digest(prior),views:db.key,previousViews:earlier.key,through,
    history:digest(refs),checkpoint:digest(summary),inputs:digest(input)}
  const key=digest(plan),folder=join(home,'transfer',key)
  const result={key,through,n:test.n,test:digest(test),aliases:digest(aliases),
    byRelation:Object.fromEntries([...Map.groupBy(aliases,x=>x.now.relation)].map(([k,x])=>[k,x.length])),
    action:decision.action,name:decision.name,decision:digest(decision),after:digest(after),
    roots:db.rows.length,trainingOnly:true,promote:false}
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    for(const [k,data] of Object.entries({plan,test,aliases,input,after,decision,summary:result}))write(folder,k,data,done)
    return result
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'},rebuild:{type:'boolean'}}})
  const n=Number(v.through??38)
  if(v.rebuild)await rebuild(n,v.verify)
  console.log(await transfer(n,!!v.verify))
}
