// Predict attrition AFTER the outgoing exchange, conditional on surviving
// its counter. Hold out whole maps, including every seat and command.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {project} from './mistvale-evolution-circuit-vector.mjs'
import {home,dataset} from './mistvale-evolution-circuit-data.mjs'

const revision=version([import.meta.url,...['circuit-vector','circuit-data','rendezvous-learn']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'model',revision)
export const shape={trees:48,depth:8,leaf:32,seed:13487,draws:20}
// Restricted regression sees only attacker, victim and immediate odds.
export const immediate=[5,6,7,8,9,10,11,12,13,19,21,22,23,24,25,26,27,28,29]
export function examples(games){
  return games.flatMap(t=>t.rows.filter(r=>r.after>0).map(r=>({
    key:t.terrain,players:t.players,index:t.index,x:r.x,y:r.y,controlled:r.controlled
  })))
}
export function holdout(rows){
  const train=rows.filter(t=>t.index>=4&&t.index<8),test=rows.filter(t=>t.index===8||t.index===9)
  const maps=new Set(train.map(t=>t.key))
  assert.ok(train.length&&test.length&&test.every(t=>!maps.has(t.key)))
  return {train,test}
}
function simple(row){return {...row,x:immediate.map(j=>row.x[j])}}
export function quality(rows){
  if(!rows.length)return null
  const mean=f=>rows.reduce((n,t)=>n+f(t),0)/rows.length
  const loss=(k,n)=>mean(t=>(t[k][n]-t.y[n])**2)
  const order=rows.slice().sort((a,b)=>b.full[1]-a.full[1]),part=Math.max(1,Math.floor(order.length/5))
  const bin=items=>items.reduce((s,t)=>s+t.y[1],0)/items.length
  return {n:rows.length,death:mean(t=>t.y[1]),raw:mean(t=>t.full[1]),worst:bin(order.slice(0,part)),
    safest:bin(order.slice(-part)),riskMse:[loss('local',0),loss('full',0)],
    brier:[loss('local',1),loss('full',1)],hpMse:[loss('local',2),loss('full',2)]}
}
export function validate(rows){
  const {train,test}=holdout(rows)
  const local=fit(train.map(simple),shape),full=fit(train,shape)
  const records=test.map(t=>({players:t.players,key:t.key,index:t.index,controlled:t.controlled,
    y:t.y,local:project(local,simple(t).x),full:project(full,t.x)}))
  const score={test:quality(records),controlled:quality(records.filter(t=>t.controlled)),
    byPlayers:[2,3,4].map(n=>quality(records.filter(t=>t.players===n)))}
  return {records,score,full,local}
}
export function train(verify=false){
  const {info,games}=dataset(),rows=examples(games)
  assert.equal(rows.length,info.alive)
  const {records,score,full,local}=validate(rows)
  const model=fit(rows,shape),maps=[...new Set(games.map(t=>t.terrain))]
  const plan={revision,parent:info,shape,immediate,maps,score,predictions:digest(records),
    full:digest(full),local:digest(local),model:digest(model)}
  const key=digest(plan)
  const sealed=verify||existsSync(join(dir,'seal.json'))
  for(const [name,value] of Object.entries({full,local,model,plan,predictions:records,seal:{key}}))write(dir,name,value,sealed)
  console.log(JSON.stringify({dir,key,n:rows.length,score}))
  return {key,plan,model}
}
export function frozen(){
  const {key}=read(join(dir,'seal.json')),plan=read(join(dir,'plan.json')),model=read(join(dir,'model.json'))
  assert.equal(revision,plan.revision)
  assert.equal(key,digest(plan))
  assert.equal(plan.model,digest(model))
  return {key,model,plan}
}
if(import.meta.main)train(process.argv.includes('--verify'))
