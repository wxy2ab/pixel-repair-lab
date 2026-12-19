import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel,dir as home} from './mistvale-evolution-sentinel-data.mjs'
import {bin,learn,calibrate,measure,paired} from './mistvale-evolution-vigil-intent-learn.mjs'
import {raw,sigmoid,probability} from './mistvale-evolution-vigil-intent-signal.mjs'
import {frozen as previous} from './mistvale-evolution-pressure-fit.mjs'

const revision=version([import.meta.url,...['sentinel-observe','sentinel-policy','sentinel-data','contact-field',
  'pressure','pressure-fit','vigil-intent-learn','vigil-intent-signal'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'fit',revision)
const labels=['danger','refill','soon']
const fields=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const rules={time:x=>x.round,distance:x=>-x.gap,arrival:x=>-x.arrival}
function collect(indices){
  const db=indices.map(panel),games=db.flatMap(b=>b.games)
  const maps=[...new Set(games.map(g=>g.terrain))].sort()
  assert.equal(maps.length,indices.length*36)
  return {source:db.map(b=>b.summary.hash),maps,games,rows:games.flatMap(g=>g.rows)}
}
function sequences(games,k,score){
  return games.map(g=>g.rows.map(t=>({id:g.terrain+'/'+g.seat+'/'+t.offset,
    terrain:g.terrain,y:t.y[k],soon:t.y.soon,p:score(t.x)})))
}
// The controller may intervene only once per game. Later high scores
// cannot retroactively excuse a false opening. This measures the alarm
// alone, before the distinct positional feasibility and benefit check.
export function first(groups,cut){
  let positives=0,tp=0,fp=0,soon=0
  for(const seq of groups){
    positives+=+seq.some(t=>t.y)
    const t=seq.find(t=>t.p>=cut)
    if(!t)continue
    tp+=t.y
    fp+=1-t.y
    soon+=t.soon
  }
  return {positives,tp,fp,soon,precision:tp/Math.max(1,tp+fp),recall:tp/Math.max(1,positives),
    f1:2*tp/Math.max(1,positives+tp+fp)}
}
export function threshold(groups){
  let cut=1,best=0
  const levels=[...new Set(groups.flat().map(t=>t.p))].sort((a,b)=>b-a)
  for(const p of levels){
    const {f1}=first(groups,p)
    if(f1>best){best=f1;cut=p}
  }
  return cut
}
function adjusted(games,k,score){
  const points=games.flatMap(g=>g.rows.map(t=>({y:t.y[k],z:score(t.x)})))
  const {a,b}=calibrate(points)
  const cuts=sequences(games,k,x=>sigmoid(a*score(x)+b))
  const cut=threshold(cuts)
  return {calibration:{a,b},cut}
}
export function train(verify=false){
  const fit=collect([0,1,2,3]),cal=collect([4])
  const maps=[...fit.maps,...cal.maps]
  assert.equal(new Set(maps).size,180)
  const layout=bin(fit.rows,true),prior=previous()
  const plan={revision,source:[...fit.source,...cal.source],maps,prior:prior.key,
    fit:fit.rows.length,calibration:cal.rows.length,learn:[0,1,2,3],tune:[4]}
  const heads=fields(labels,k=>{
    const model=learn(fit.rows,k,layout)
    return {...model,...adjusted(cal.games,k,x=>raw(model,x))}
  })
  const model={danger:heads.danger,minimum:.26}
  const base=fields(labels,k=>fields(Object.keys(rules),m=>adjusted(cal.games,k,rules[m])))
  base.danger.previous=adjusted(cal.games,'danger',x=>raw(prior.model.focus,x))
  const seal={plan:digest(plan),model:digest(model),heads:digest(heads),base:digest(base)}
  const locked=verify||existsSync(join(dir,'seal.json'))
  for(const [name,value] of Object.entries({plan,model,heads,base,seal}))write(dir,name,value,locked)
  const out=frozen()
  console.log(JSON.stringify({dir,key:out.key,fit:plan.fit,calibration:plan.calibration,
    bytes:Buffer.byteLength(JSON.stringify(model)),cut:model.danger.cut,
    first:first(sequences(cal.games,'danger',x=>probability(model.danger,x)),model.danger.cut)}))
  return out
}
export function frozen(){
  const f=k=>read(join(dir,k+'.json'))
  const plan=f('plan'),model=f('model'),heads=f('heads'),base=f('base'),seal=f('seal')
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),heads:digest(heads),base:digest(base)})
  assert.equal(plan.revision,revision)
  assert.equal(new Set(plan.maps).size,180)
  assert.deepEqual(model.danger,heads.danger)
  return {plan,model,key:digest(seal),heads,base}
}
export function evaluate(verify=false){
  const {key,heads,plan,base}=frozen(),prior=previous()
  assert.equal(prior.key,plan.prior)
  const hold=collect([5,6,7])
  assert.ok(hold.maps.every(m=>!plan.maps.includes(m)))
  const results=fields(labels,k=>{
    const data=sequences(hold.games,k,x=>probability(heads[k],x))
    const learned={windows:measure(data.flat(),heads[k].cut),first:first(data,heads[k].cut)}
    const controls=fields(Object.keys(base[k]),m=>{
      const {calibration:{a,b},cut}=base[k][m]
      const score=m==='previous'?x=>raw(prior.model.focus,x):rules[m]
      const groups=sequences(hold.games,k,x=>sigmoid(a*score(x)+b))
      return {windows:measure(groups.flat(),cut),first:first(groups,cut),brierDifference:paired(data.flat(),groups.flat())}
    })
    return {learned,controls}
  })
  const record={key,source:hold.source,maps:hold.maps,results}
  write(dir,'forecast',record,verify||existsSync(join(dir,'forecast.json')))
  for(const [k,{learned,controls}] of Object.entries(results))console.log(k,JSON.stringify({
    n:learned.windows.n,positive:learned.windows.positives,first:learned.first,ap:learned.windows.ap,
    base:fields(Object.keys(controls),m=>[controls[m].windows.ap,controls[m].first.f1])}))
  return record
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{test:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.test)evaluate(v.verify)
  else train(v.verify)
}
