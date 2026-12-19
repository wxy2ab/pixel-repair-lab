// Prequential diagnostics, conditional on the already examined sample.
// The complete current map is invisible to the estimator until scoring.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const source='26f2e742afc30e6cca66da1684c6c3d5b4cdc42ac5d31bdaaac268c59dd4af8c'
const dir=join(home,'../inlet-crossfire',source)
const fix=x=>+x.toFixed(8)
export function fit(history){
  // Smoothed frequencies of distinct directed enemy attackers, including
  // zero. Death truncates the count, so this is not a causal estimate.
  const counts=[1,1,1,1]
  let numerator=0,denominator=1
  for(const t of history){
    counts[Math.min(3,t.actual.attackers.length)]++
    const increment=t.two-t.static
    numerator+=increment*(+t.actual.dead-t.static)
    denominator+=increment**2
  }
  // One squared-error unit of shrinkage toward the existing forecast.
  return {counts,weight:Math.max(0,Math.min(1,numerator/denominator))}
}
export function predict({counts,weight},{opening,one,two,three,static:old}){
  const q=[opening,one,two,three]
  return {old,frequency:fix(counts.reduce((v,c,i)=>v+c*q[i],0)/counts.reduce((a,b)=>a+b)),
    blend:fix(old+weight*(two-old))}
}
export function walk(input){
  const history=[],rows=[],maps=[]
  for(const [i,items] of Map.groupBy(input,t=>t.i)){
    if(maps.length)assert.ok(maps.at(-1).i<i)
    const model=fit(history)
    maps.push({i,n:history.length,model})
    const forecasts=items.map(t=>predict(model,t))
    for(const [j,t] of items.entries()){
      if(!t.actual.complete)continue
      rows.push({i,seat:t.seat,arm:t.arm,...forecasts[j],dead:t.actual.dead})
      history.push(t)
    }
  }
  return {rows,maps}
}
function score(rows,key){
  const mean=fn=>fix(rows.reduce((n,t)=>n+fn(t),0)/rows.length)
  const threshold=[.1,.25,.5,.75,.9].map(cut=>{
    let tp=0,fp=0,fn=0,tn=0
    for(const t of rows){
      if(t[key]>=cut)t.dead?tp++:fp++
      else t.dead?fn++:tn++
    }
    return {cut,tp,fp,fn,tn}
  })
  const differences=[...Map.groupBy(rows,t=>t.i+'/'+t.seat).values()]
    .filter(([a,b])=>a&&b&&a.dead!==b.dead)
  const signs=differences.map(([a,b])=>Math.sign(a[key]-b[key])*(a.dead?1:-1))
  const ranking={right:signs.filter(v=>v>0).length,wrong:signs.filter(v=>v<0).length,
    ties:signs.filter(v=>v===0).length}
  const byMap=[...Map.groupBy(rows,t=>t.i).values()].map(group=>
    group.reduce((v,t)=>v+(t[key]-t.dead)**2-(t.old-t.dead)**2,0))
  return {n:rows.length,mean:mean(t=>t[key]),actual:mean(t=>+t.dead),
    brier:mean(t=>(t[key]-t.dead)**2),ranking,threshold,
    betterMaps:byMap.filter(x=>x<0).length,worseMaps:byMap.filter(x=>x>0).length}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  const rows=get(dir,'rows'),summary=get(dir,'summary'),base=get(dir,'plan')
  assert.deepEqual([base.split,base.n,digest(base),digest(rows)],['search',14,source,summary.rows])
  const plan={source,rows:summary.rows,revision:digest(readFileSync(new URL(import.meta.url),'utf8'))}
  const out=join(dir,'calibration',digest(plan)),result=walk(rows)
  const scores=Object.fromEntries(['old','frequency','blend'].map(k=>[k,score(result.rows,k)]))
  for(const [key,value] of Object.entries({plan,...result,scores}))save(out,key,value,process.argv[2]==='--verify')
  console.log(out,JSON.stringify(scores))
}
