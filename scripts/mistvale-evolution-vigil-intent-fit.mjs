// Three strictly ordered phases: fit on complete maps 0-1, calibrate and
// choose alert thresholds on 2, report one fixed comparison on 3.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dataset} from './mistvale-evolution-vigil-intent-labels.mjs'
import {bin,learn,calibrate,chooseCut,measure,paired} from './mistvale-evolution-vigil-intent-learn.mjs'
import {sigmoid,raw,predict} from './mistvale-evolution-vigil-intent-signal.mjs'

const revision=version([import.meta.url,...['signal','labels','learn']
  .map(s=>'mistvale-evolution-vigil-intent-'+s+'.mjs')])
const labels=['focus','death','attrition']
const baseline={
  distance:(x,key)=>key==='attrition'?-x.front:-x.steps,
  reachable:(x,key)=>Math.log1p(key==='attrition'?x.massRisk:x.oneMove),
  peak:x=>Math.log1p(x.peak),
  combined:x=>Math.log1p(x.combined)
}
const methods=[...Object.keys(baseline),'static','history']
const fields=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const score=(model,x,label)=>model.rule?baseline[model.rule](x,label):raw(model,x)
const prob=(model,x,label)=>sigmoid(model.calibration.a*score(model,x,label)+model.calibration.b)
const rounded=m=>JSON.parse(JSON.stringify(m,(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v))
function settings(db){
  const plan={revision,labels,methods,source:db.key,examples:db.summary.hash,
    split:{fit:[0,1],calibrate:[2],holdout:[3]},threshold:'max-calibration-F1',model:'history'}
  const key=digest(plan),folder=join(home,'vigil-intent',key)
  return {plan,key,folder}
}
export function partition(games){
  const occupied=new Map(),samples=[]
  for(const g of games){
    const split=['fit','fit','calibrate','holdout'][g.index]
    assert.ok(split)
    assert.equal(split,g.split)
    if(occupied.has(g.terrain))assert.equal(occupied.get(g.terrain),g.index,'Map crosses cohorts')
    occupied.set(g.terrain,g.index)
    for(const r of g.rows)samples.push({id:g.id+'-'+r.offset,terrain:g.terrain,split,x:r.x,y:r.y,
      terminal:r.detail.terminal,round:r.round})
  }
  assert.equal(new Set(samples.map(t=>t.id)).size,samples.length)
  return Object.groupBy(samples,s=>s.split)
}
export function train(fit,calibration){
  assert.ok(fit.every(t=>t.split==='fit')&&calibration.every(t=>t.split==='calibrate'))
  const layouts={history:bin(fit,true),static:bin(fit,false)}
  return fields(labels,label=>fields(methods,name=>{
    const m=baseline[name]?{rule:name}:learn(fit,label,layouts[name])
    const points=calibration.map(({x,y})=>({z:score(m,x,label),y:y[label]}))
    m.calibration=calibrate(points)
    m.cut=chooseCut(calibration.map(t=>({p:prob(m,t.x,label),y:t.y[label]})))
    return m
  }))
}
export function evaluate(holdout,bundle){
  assert.ok(holdout.every(t=>t.split==='holdout'))
  const predictions=holdout.map(({id,terrain,y,x,terminal,round})=>({id,terrain,y,terminal,round,
    hidden:!!x.fog&&!x.visible,
    p:fields(labels,k=>fields(methods,m=>prob(bundle[k][m],x,k))),
    rules:{distance:fields(labels,k=>+(k==='attrition'?x.exposed>=3:x.steps<=1)),peak:+(x.peak>=.93)}}))
  const reports=fields(labels,k=>{
    const points=fields(methods,m=>predictions.map(t=>({id:t.id,terrain:t.terrain,p:t.p[k][m],y:t.y[k]})))
    const scores=fields(methods,m=>measure(points[m],bundle[k][m].cut))
    const comparisons=fields(methods.filter(m=>m!=='history'),name=>paired(points.history,points[name]))
    const fixed=fields(['distance','peak'],name=>{
      const sample=predictions.map(t=>({p:name==='distance'?t.rules.distance[k]:t.rules.peak,y:t.y[k]}))
      const {tp,fp,fn,tn,precision,recall,fpr,f1}=measure(sample,.5)
      return {tp,fp,fn,tn,precision,recall,fpr,f1}
    })
    const hidden=measure(points.history.filter((_,i)=>predictions[i].hidden),bundle[k].history.cut)
    const visible=measure(points.history.filter((_,i)=>!predictions[i].hidden),bundle[k].history.cut)
    return {scores,historyMinusBrier:comparisons,fixed,historyByVisibility:{hidden,visible}}
  })
  return {predictions,reports}
}
export function fitIntent(verify=false){
  const db=dataset(),{plan,key,folder}=settings(db)
  const {fit,calibrate:calibration,holdout}=partition(db.rows)
  const bundle=train(fit,calibration)
  const model={schema:1,key,targets:fields(labels,k=>bundle[k].history)}
  const {predictions,reports}=evaluate(holdout,bundle)
  for(const [j,r] of holdout.entries()){
    const actual=predict(model,r.x)
    for(const k of labels)assert.equal(actual[k].p,predictions[j].p[k].history)
  }
  const summary={key,model:digest(model),bundle:digest(bundle),predictions:digest(predictions),
    bytes:Buffer.byteLength(JSON.stringify(model)),counts:db.summary.stats,definitions:{
      source:'Search training replays only. One stored shared-policy trajectory per seat. Every terrain belongs to exactly one cohort.',
      horizon:'Snapshot at own end with a living lord through the next own opening or terminal state. Current and previous own-end observations only.',
      focus:'At least two direct attacks or offensive skills at our lord, including misses and repeat attacks by one unit.',
      death:'Our lord is dead by the end of the window. Attrition means at least three actual own casualties in the window.',
      methods:'Distance uses movement-normalized closest approach. Reachable uses ordinary one-move lord threats or aggregate army exposure. Peak and combined use the bounded supply scenarios. Static drops all change features. History is the shipped candidate.',
      threshold:'Every score gets monotone logistic calibration and a separate maximum-F1 threshold on cohort 2 only. The fixed rules instead use one move or three threatened allies and peak at least .93 of current lord HP.',
      metrics:'Per end window. FPR divides false alarms by negative cases. ECE uses ten equal-width bins. Average precision groups ties. Brier differences are history minus each comparator with a 1000-draw terrain bootstrap interval.',
      caution:'Independent of this fit only. These are training panels, not a final test, and not evidence of improved win rate. Counterfactual positions may be outside the sampled distribution.'
    },reports:rounded(reports)}
  write(folder,'plan',plan,verify)
  write(folder,'model',model,verify)
  write(folder,'bundle',bundle,verify)
  write(folder,'predictions',predictions,verify)
  write(folder,'summary',summary,verify)
  console.log(folder)
  for(const k of labels){
    const t=summary.reports[k]
    console.log(k,JSON.stringify(fields(methods,name=>{
      const {positives,recall,fpr,precision,ap,auc,brier,ece}=t.scores[name]
      return {positives,recall,fpr,precision,ap,auc,brier,ece}
    })))
  }
  return {folder,model,summary}
}
export function readIntent(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const folder=join(home,'vigil-intent',key),plan=read(join(folder,'plan.json'))
  assert.equal(plan.revision,revision)
  assert.equal(key,digest(plan))
  const model=read(join(folder,'model.json')),summary=read(join(folder,'summary.json'))
  assert.equal(key,model.key)
  assert.equal(key,summary.key)
  assert.equal(digest(model),summary.model)
  return {folder,model,summary}
}
if(import.meta.main)fitIntent(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
