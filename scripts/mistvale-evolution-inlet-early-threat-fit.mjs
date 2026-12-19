// Offline heads for the public observer. No predictor receives seat, turn
// offset, hidden unit, outcome, map identity or combat stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {estimate} from './mistvale-evolution-inlet-early-threat-score.mjs'
import {root as source} from './mistvale-evolution-inlet-early-threat-data.mjs'

const revision=digest(['fit','score'].map(id=>readFileSync(new URL('./mistvale-evolution-inlet-early-threat-'+id+'.mjs',import.meta.url),'utf8')))
export const root=join(source,revision)
const targets=['attacked','damaged','lost']
const scales={round:5,players:1,health:.3,hp:20,evade:20,front:2,adjacent:3,weak:1,
  arrive:1,second:1,now:2,soon:4,flanks:1,fast:2,open:2,risk:1,burst:2,ward:1}
const features=Object.keys(scales)
const sigmoid=z=>1/(1+Math.exp(-z))
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
const fixed=x=>Math.round(x*1e7)/1e7
const ratio=(a,b)=>b?fixed(a/b):null

// Ridge logistic regression on physical units. Centre the design using
// only fit rows. A small pseudo-count keeps rare outcomes finite.
export function learn(rows,phase,target){
  assert.ok(rows.length&&targets.includes(target))
  const n=rows.length,positives=sum(rows,t=>t[target])
  const means=features.map(k=>sum(rows,t=>t[phase][k])/n)
  const x=[new Float64Array(n).fill(1),...features.map((k,j)=>
    Float64Array.from(rows,t=>(t[phase][k]-means[j])/scales[k]))]
  const labels=Float64Array.from(rows,t=>t[target]),beta=new Float64Array(x.length)
  beta[0]=Math.log((positives+.5)/(n-positives+.5))
  const z=new Float64Array(n).fill(beta[0])
  for(let epoch=0;epoch<150;epoch++){
    let delta=0
    for(const [j,column] of x.entries()){
      const ridge=j?2:0
      let g=-ridge*beta[j],h=ridge
      for(let i=0;i<n;i++){
        const p=sigmoid(z[i])
        g+=column[i]*(labels[i]-p)
        h+=column[i]*column[i]*p*(1-p)
      }
      if(!j){
        const p=sigmoid(beta[0])
        g+=.5-p
        h+=p*(1-p)
      }
      const step=Math.max(-.5,Math.min(.5,g/h))
      beta[j]+=step
      delta=Math.max(delta,Math.abs(step))
      for(let i=0;i<n;i++)z[i]+=step*column[i]
    }
    if(delta<1e-6)break
  }
  const weights=Object.fromEntries(features.map((k,j)=>[k,beta[j+1]/scales[k]]))
  const intercept=beta[0]-means.reduce((n,m,j)=>n+m*weights[features[j]],0)
  assert.ok(Number.isFinite(intercept)&&Object.values(weights).every(Number.isFinite))
  return {n,positives,weights,intercept}
}

// Select the threshold using only unlabeled calibration scores. Move a
// boundary tie out of the alert set so the workload limit stays valid.
export function cut(values,cap=.02){
  assert.ok(values.length&&cap>0&&cap<1)
  const scores=values.slice().sort((a,b)=>b-a),limit=Math.floor(values.length*cap)
  const excluded=scores[limit],included=scores.slice(0,limit).filter(s=>s>excluded)
  return included.length?included.at(-1):1+Number.EPSILON
}
function counts(rs,threshold){
  const positives=sum(rs,t=>t.outcome),alerts=rs.filter(t=>t.score>=threshold)
  const trueHits=sum(alerts,t=>t.outcome)
  return {n:rs.length,positives,alerts:alerts.length,trueHits,
    precision:ratio(trueHits,alerts.length),recall:ratio(trueHits,positives)}
}
export function partition(pages,plan){
  const split={fit:[],calibration:[],check:[]},seen=new Set(),ids=new Set()
  assert.equal(pages.length,plan.last-plan.first+1)
  for(const [j,t] of pages.entries()){
    assert.equal(t.index,plan.first+j)
    const rows=t.index<=plan.trainEnd?split.fit:t.index<=plan.calibrateEnd?split.calibration:split.check
    for(const m of t.rows){
      assert.ok(!seen.has(m.terrain)&&!ids.has(m.i),'duplicate training map')
      seen.add(m.terrain)
      ids.add(m.i)
      assert.ok(m.observations.every(o=>o.i===m.i))
      rows.push(...m.observations)
    }
  }
  return split
}
function evaluate(rows,model,phase,target){
  const ranked=rows.map(t=>({i:t.i,seat:t.seat,round:t.round,score:estimate(model,t[phase]),
    outcome:t[target],ready:t[phase].now,nearest:t[phase].nearest,visible:!t[phase].unseen}))
    .sort((a,b)=>b.score-a.score)
  const actual=ranked.filter(t=>t.outcome)
  const brier=fixed(sum(ranked,t=>(t.score-t.outcome)**2)/ranked.length)
  const ap=ratio(sum(actual,t=>{
    const top=ranked.filter(r=>r.score>=t.score)
    return sum(top,r=>r.outcome)/top.length
  }),actual.length)
  return {threshold:model.threshold,learned:counts(ranked,model.threshold),
    normalRange:counts(ranked.map(t=>({...t,score:t.ready})),1),brier,ap,actual}
}
export function run(verify=false){
  const plan=get(source,'plan'),seal=get(source,'complete')
  assert.equal(plan.split,'search')
  assert.equal(digest(plan),seal.plan)
  const pages=seal.pages.map((hash,j)=>{
    const p=get(source,'batch-'+(plan.first+j))
    assert.deepEqual([digest(p),p.hash,p.revision],[hash,digest(p.rows),plan.revision])
    return p
  })
  const {fit,calibration,check}=partition(pages,plan)
  const models={finalRound:plan.finalRound},results={}
  for(const phase of ['start','end']){
    models[phase]={}
    results[phase]={}
    for(const target of targets){
      const h=learn(fit,phase,target)
      h.threshold=cut(calibration.map(t=>estimate(h,t[phase])))
      models[phase][target]=h
    }
  }
  const key={revision,source:digest(seal),model:digest(models),cap:.02}
  save(root,'model',models,verify)
  save(root,'plan',key,verify)
  for(const phase of ['start','end'])for(const target of targets)
    results[phase][target]=evaluate(check,models[phase][target],phase,target)
  const summary={...key,splits:[fit,calibration,check].map(rows=>({maps:new Set(rows.map(t=>t.i)).size,
    n:rows.length,attacked:sum(rows,t=>t.attacked),damaged:sum(rows,t=>t.damaged),lost:sum(rows,t=>t.lost)})),results}
  save(root,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(run(process.argv[2]==='--verify'),(k,v)=>k==='actual'?undefined:v))
