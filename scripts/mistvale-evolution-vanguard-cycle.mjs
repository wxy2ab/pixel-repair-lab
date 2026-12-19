// Rolling training only. Freeze each pair before reading the next panel.
// Stagnation of one head must not promote or discard the other one.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {approval} from './mistvale-evolution-vanguard.mjs'
import {frozen,labels} from './mistvale-evolution-vanguard-fit.mjs'
import {dir as home,examples,rank,dataset} from './mistvale-evolution-vanguard-search.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'

const revision=version([import.meta.url,...['vanguard','vanguard-fit','vanguard-data','vanguard-search',
  'rendezvous-learn','rendezvous-zones','joint-compare','mandate-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'cycle',revision)
export function choose(policy,offer){
  return offer&&approval(policy,offer.x)?2:0
}
// If a purchase was changed, the other game's timing decisions are
// unavailable. Only restoring the original purchase can be requested.
export function retry(first,loss,offer,timing,planner){
  if(loss.win)return null
  if(first===2)return 0
  assert.equal(first,0)
  return rank({loss,offer,timing},planner)||null
}
export function score(rows,policy,planner){
  const decisions=rows.map(({state,results})=>{
    const first=choose(policy,state.offer),loss=results[first]
    const next=retry(first,loss,state.offer,first===0?state.timing:null,planner)
    const final=next===null?loss:preferred(loss,results[next])
    return {first,next,win:loss.win,timeout:loss.timeout,solved:final.win,hash:final.hash}
  })
  const n=f=>decisions.filter(f).length
  return {decisions,stats:{wins:n(d=>d.win),timeouts:n(d=>d.timeout),buys:n(d=>d.first===2),
    attempts:n(d=>d.next!==null),solved:n(d=>d.solved),restore:n(d=>d.next===0),undo:n(d=>d.next===1)}}
}
export function compare(rows,old,trial){
  const run=(p,q)=>score(rows,p,q)
  const a=run(old.policy,old.planner),b=run(old.policy,trial.planner)
  const c=run(trial.policy,old.planner),d=run(trial.policy,trial.planner)
  const same=(l,r)=>{
    assert.equal(l.stats.attempts,r.stats.attempts)
    assert.deepEqual(l.decisions.map(t=>t.first),r.decisions.map(t=>t.first))
  }
  same(a,b)
  same(c,d)
  const policy=c.stats.wins>a.stats.wins&&c.stats.timeouts<=a.stats.timeouts&&c.stats.solved>=a.stats.solved
  const [before,after]=policy?[c,d]:[a,b]
  const planner=after.stats.solved>before.stats.solved
  const next={policy:policy?trial.policy:old.policy,planner:planner?trial.planner:old.planner}
  const audit=[a,b,c,d].map(t=>t.decisions)
  const outcome={incumbent:a.stats,plannerOnly:b.stats,policyOnly:c.stats,both:d.stats,
    policy,planner,stalled:!policy&&!planner,history:digest(audit),next:digest(next)}
  return {audit,outcome,next}
}
export function learn(rows,k,stale){
  assert.ok(rows.every(t=>t.index>=3&&t.index<k))
  // The base timing policy trained on 0..2. None of those games may
  // label a replacement policy. Alternate broader pooling and recency.
  const recent=stale%2?rows.filter(t=>t.index>=k-2):rows
  const live=labels(recent.map(({key,state,results})=>({key,offer:state.offer,control:results[0],candidate:results[2]})))
  const offline=dataset(recent)
  assert.ok(live.length&&offline.length)
  const head=(data,seed,margin,caution)=>{
    const leaf=Math.max(6,Math.round(Math.sqrt(data.length)*(stale%2?1.5:1)))
    const forest=fit(data,{trees:64,draws:36,depth:5,leaf,seed})
    return {forest,caution,margin}
  }
  const model={policy:head(live,80879+k,0,stale%2?.12:.06),planner:head(offline,40377+k,0,0)}
  const inputs={live:live.length,offline:offline.length,sample:digest([live,offline])}
  return {model,inputs}
}
export function cycle({until=5,prepare=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=5&&until<16384)
  const base=frozen()
  const used=new Set(base.plan.maps),rows=[],sources=[]
  const take=i=>{
    const block=examples(i)
    const maps=new Set(block.rows.map(t=>t.key))
    assert.equal(maps.size,36)
    for(const key of maps){assert.ok(!used.has(key));used.add(key)}
    rows.push(...block.rows)
    sources.push(block.source)
    return block
  }
  take(3)
  take(4)
  let old={policy:base.model,planner:null},stale=0,parent=base.key
  for(let k=5;k<=until;k++){
    const folder=join(dir,'stage-'+k),file=q=>join(folder,q+'.json')
    const {model,inputs}=learn(rows,k,stale)
    const plan={revision,parent,k,inputs,stale,training:[...sources],maps:[...used].sort(),
      incumbent:digest(old),candidate:digest(model)}
    const locked=verify||existsSync(file('plan'))
    write(folder,'candidate',model,locked)
    write(folder,'plan',plan,locked)
    if(prepare&&k===until)return {folder,key:digest(plan),inputs}
    const block=take(k)
    const {audit,outcome,next}=compare(block.rows,old,model)
    const result={plan:digest(plan),source:block.source,outcome}
    const sealed=verify||existsSync(file('summary'))
    write(folder,'decisions',audit,sealed)
    write(folder,'selected',next,sealed)
    write(folder,'summary',result,sealed)
    assert.deepEqual(read(file('summary')),result)
    old=next
    stale=outcome.stalled?stale+1:0
    parent=digest(result)
    console.log(JSON.stringify({k,inputs,outcome,parent}))
  }
  return {dir,parent}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'},prepare:{type:'boolean'}}})
  console.log(JSON.stringify(cycle({...v,until:Number(v.until??5)})))
}
