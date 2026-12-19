// One-dimensional intervention check, specified after block 7. Keep the
// later blocks and the unscored development cohort strictly out of fit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,ledger,setup} from './mistvale-evolution-compass-games.mjs'
import {evaluate} from './mistvale-evolution-compass-learn.mjs'
import {frozen} from './mistvale-evolution-compass-cycle.mjs'
import {decide} from './mistvale-evolution-compass-policy.mjs'

const revision=version([import.meta.url,...['policy','games','cycle','learn'].map(k=>'mistvale-evolution-compass-'+k+'.mjs')])
export const dir=join(home,'balance',revision)
export function threshold(value){
  assert.ok(Number.isFinite(value)&&value>0)
  return {threshold:0,march:{trees:[['balance',value,0,1]],cut:0},group:0}
}
export function fit(rows){
  assert.ok(rows.length&&rows.every(t=>t.index>=4&&t.index<=7))
  const at=[.5,.65,.8,1,1.25,1.5,2]
  const rules=Object.fromEntries(at.map(t=>[String(t),threshold(t)]))
  const results=evaluate(rows,rules)
  // Prefer preserving more parent wins, then intervene on fewer seats.
  const rank=(x,y)=>y.wins-x.wins||x.lost-y.lost||x.changed-y.changed
  const value=at.sort((a,b)=>rank(results[a],results[b]))[0]
  return {value,rule:rules[value],results}
}
export function freeze(verify=false){
  const base=frozen(7),{rows,summary}=ledger(setup(7))
  assert.deepEqual(summary,base.summary.block)
  const fitted=fit(rows)
  const plan={revision,origin:base.key,maps:base.plan.maps,source:digest(summary),tested:[8,9,10,11],
    reference:'march',secondary:true,contrast:'net wins when retaining the parent below cutoff',
    ...fitted}
  const key=digest(plan),sealed=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,sealed)
  write(dir,'seal',{key},sealed)
  console.log(JSON.stringify({dir,key,value:plan.value,training:plan.results[plan.value]}))
  return {key,plan}
}
export function locked(){
  const {key}=read(join(dir,'seal.json')),plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),key)
  assert.equal(plan.revision,revision)
  assert.equal(plan.origin,frozen(7).key)
  return {plan,key}
}
export function rowsFor(rows,rule){
  return rows.map(t=>({index:t.index,i:t.i,seat:t.seat,terrain:t.terrain,
    arm:t.decision?decide(rule,t.decision.offer.x):'keep',balance:t.decision?.offer.x.balance??null,
    keep:t.results.keep.win,march:t.results.march.win}))
}
export function forward(verify=false){
  const {plan,key}=locked(),history=[],rows=[]
  const maps=new Set(plan.maps)
  for(const index of plan.tested){
    const db=setup(index)
    for(const t of db.plan.maps){assert.ok(!maps.has(t));maps.add(t)}
    const data=ledger(db)
    assert.deepEqual(data.summary,frozen(index).summary.block)
    history.push(digest(data.summary))
    rows.push(...data.rows)
  }
  const values=rowsFor(rows,plan.rule)
  const score=a=>evaluate(a,{keep:'keep',march:'march',guard:plan.rule})
  const result={key,history,hash:digest(values),all:score(rows),
    byBlock:plan.tested.map(index=>score(rows.filter(t=>t.index===index)))}
  write(dir,'rows',values,verify)
  write(dir,'forward',result,verify)
  console.log(JSON.stringify(result.all))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{forward:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.forward)forward(v.verify)
  else freeze(v.verify)
}
