// Stage 3 is the nominated policy for development. Score each later block
// with the previous generation before letting either learner see its labels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as sleep} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen as intent} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {setup,ledger as rear} from './mistvale-evolution-compass-games.mjs'
import {readGames} from './mistvale-evolution-circuit-games.mjs'
import {location,sequence} from './mistvale-evolution-compass-muster-series.mjs'
import {files,home,folder as data,collect,ledger} from './mistvale-evolution-beacon-data.mjs'
import {fit,measure,policies} from './mistvale-evolution-beacon-learn.mjs'
import {start,train,compare,select,better} from './mistvale-evolution-beacon-search.mjs'

export const revision=version([import.meta.url,...[...files,'beacon-data','beacon-learn','beacon-search',
  'circuit-games','council-fit','rendezvous-learn'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const folder=join(home,'cycle',revision)
export const primary=3
export function frozen(count=primary){
  assert.ok(Number.isInteger(count)&&count>0&&count<=sequence.length)
  const get=k=>read(join(folder,String(count),k+'.json'))
  const plan=get('plan'),summary=get('summary'),model=get('model'),planner=get('planner'),{key}=get('seal')
  assert.equal(plan.revision,revision)
  assert.equal(plan.count,count)
  assert.equal(digest(plan),summary.plan)
  assert.equal(digest(summary),key)
  assert.equal(digest(model),summary.model)
  assert.equal(digest(planner),summary.planner)
  assert.equal(plan.maps.length,count*36)
  assert.equal(new Set(plan.maps).size,plan.maps.length)
  assert.deepEqual(plan.indices,sequence.slice(0,count))
  return {key,model,planner,chosen:summary.chosen,plan,summary,maps:plan.maps}
}
export const view=t=>({planner:t.planner,rule:t.model.rule,chosen:t.chosen})
export function batch(index){
  const db=setup(index),a=readGames(index),b=ledger(index),c=rear(db)
  assert.equal(b.plan.base,db.key)
  const rows=db.tasks.map(({r},j)=>{
    const e=a.rows[j],d=b.rows[j],l=c.rows[j]
    for(const t of [e,d,l])assert.deepEqual([t.i,t.seat,t.players,t.terrain,t.index],[r.i,r.seat,r.players,r.terrain,index])
    assert.equal(e.prior,r.link)
    for(const t of [e.results.staged,d.base,l.results.keep])assert.deepEqual(t,r.results.staged)
    const request=start(r,d.decision,e.decision,l.decision)
    const results={safer:e.results.safer,muster:d.alternative,march:l.results.march,group:l.results.group}
    for(const k of Object.keys(results))if(!request?.options.includes(k))assert.deepEqual(results[k],d.base)
    return {request,results,key:r.terrain}
  })
  return {rows,policy:b.rows,maps:b.plan.maps,hash:digest([a.summary,b.seal,c.summary])}
}
export function ceiling(rows,refine){
  const pool=rows.map(t=>t.request&&t.request.base.win===refine?t:null).filter(Boolean)
  const reachable=pool.filter(({request:s,results:r})=>s.options.some(k=>better(s.base,r[k])))
  return {available:pool.length,any:reachable.length,
    unique:reachable.filter(({request:s,results:r})=>better(s.base,r.muster)&&
      !s.options.some(k=>k!=='muster'&&better(s.base,r[k]))).length}
}
export async function cycle({count=primary,follow=false,verify=false,build=false}={}){
  assert.ok(Number.isInteger(count)&&count>=1&&count<=sequence.length)
  assert.ok(!(verify&&(build||follow)))
  const known=intent(),history=[],policy=[],samples=[],maps=[],sources=[]
  let prior,first
  for(let n=1;n<=count;n++){
    const dir=join(folder,String(n)),index=sequence[n-1]
    const sealed=verify||existsSync(join(dir,'seal.json'))
    const until=Date.now()+86400000
    while(follow&&!existsSync(join(location,String(index),'seal.json'))){
      assert.ok(Date.now()<until,'Still waiting for native verification of '+index)
      await sleep(30000)
    }
    if(build&&!existsSync(join(data,String(index),'seal.json')))collect(index)
    const block=batch(index)
    maps.push(...block.maps)
    sources.push(block.hash)
    assert.equal(new Set(maps).size,36*n)
    assert.ok(!maps.some(k=>known.plan.terrains.includes(k)))
    const plan={revision,count:n,indices:sequence.slice(0,n),intent:known.seal.key,
      maps:[...maps],sources:[...sources],prior:prior?.key??null,primary}
    write(dir,'plan',plan,sealed||existsSync(join(dir,'plan.json')))
    const {keep,all,multi}=policies([])
    const rules={keep,all,multi}
    if(prior)Object.assign(rules,{prior:prior.model.rule,groups:prior.summary.groups})
    if(n>primary)rules.fixed=first.model.rule
    const forward=Object.fromEntries(Object.entries(rules).map(([k,rule])=>[k,measure(block.policy,rule)]))
    const runs=prior?await compare(block.rows,view(prior)):[]
    const scores=runs.map(({log,winners,...score})=>score)
    write(dir,'runs',runs,sealed)
    policy.push(...block.policy)
    samples.push(...block.rows)
    const stage=n===1?{name:'groups',groups:policies(policy).groups,rule:policies(policy).groups,cross:null}:fit(policy)
    const model={intent:known.model.x,rule:stage.rule},planner=train(samples)
    const seen=[...history,{scores}],chosen={rescue:select(seen,false),refine:select(seen,true)}
    const summary={plan:digest(plan),model:digest(model),planner:digest(planner),name:stage.name,
      groups:stage.groups,cross:stage.cross,chosen,forward,scores,runs:digest(runs),
      rescue:ceiling(block.rows,false),refine:ceiling(block.rows,true)}
    const key=digest(summary)
    for(const [k,v] of Object.entries({model,planner,summary,seal:{key}}))write(dir,k,v,sealed)
    prior=frozen(n)
    if(n===primary)first=prior
    history.push(summary)
    console.log(JSON.stringify({dir,n,index,key,model:stage.name,chosen,
      rescue:summary.rescue,refine:summary.refine,forward:forward.prior,
      quarter:scores.filter(t=>t.budget===25000).map(t=>t.improved)}))
  }
  return prior
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},follow:{type:'boolean'},collect:{type:'boolean'},verify:{type:'boolean'}}})
  await cycle({...v,count:Number(v.count??primary),build:v.collect})
}
