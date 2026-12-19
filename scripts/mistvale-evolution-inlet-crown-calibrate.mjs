import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {features,normalize,predict} from './mistvale-evolution-inlet-crown-estimate.mjs'

const mean=(rs,f)=>rs.reduce((v,t)=>v+f(t),0)/rs.length
export const kinds=['rate','context','full']
export function fit(rows,kind){
  assert.ok(kinds.includes(kind))
  const points=rows.flatMap(t=>t.points)
  const keys=kind==='full'?Object.keys(points[0].x).sort():[]
  const raw=points.map(t=>({v:features(t.x,t.step,kind,keys),y:+t.y.killed}))
  const center=raw[0].v.map((_,j)=>mean(raw,t=>t.v[j]))
  const scale=center.map((m,j)=>1/Math.max(.01,Math.sqrt(mean(raw,t=>(t.v[j]-m)**2))))
  for(const t of raw)t.v=normalize(t.v,center,scale)
  let weights=center.map(()=>0)
  // Penalized logistic fit. The intercept is explicitly regularized by ridge().
  const penalty={rate:1.5,context:13,full:64}[kind]
  for(let i=0;i<8;i++){
    for(const t of raw){
      const z=t.v.reduce((s,x,j)=>s+x*weights[j],0),p=1/(1+Math.exp(-z))
      t.w=Math.max(.0001,p*(1-p))
      t.response=z+(t.y-p)/t.w
    }
    weights=ridge(raw,penalty,t=>[t.response])[0]
  }
  return {kind,keys,mean:center,scale,weights}
}
export function train(rows){
  return Object.fromEntries(kinds.map(k=>[k,fit(rows,k)]))
}
export function score(frozen,updated,rows){
  return rows.flatMap(t=>t.points.map(({step,round,x,y,offset})=>{
    const p={raw:x.topProb}
    for(const k of kinds)p[k]=predict(frozen[k],x,step)
    p.updated=predict(updated.context,x,step)
    return {i:t.i,seat:t.seat,round,step,offset,p,killed:y.killed,fired:y.attacks>0}
  }))
}
export function stats(rows){
  if(!rows.length)return null
  const total={n:rows.length,killed:rows.filter(t=>t.killed).length,fired:rows.filter(t=>t.fired).length}
  for(const k of Object.keys(rows[0].p)){
    total[k]={brier:mean(rows,t=>(t.p[k]-Number(t.killed))**2),
      expected:mean(rows,t=>t.p[k]),high:rows.filter(t=>t.p[k]>=.5).length,
      captured:rows.filter(t=>t.p[k]>=.5&&t.killed).length}
  }
  return total
}
export function interval(rows,a,b){
  const clusters=[...Map.groupBy(rows,t=>t.i).values()].map(rs=>({
    n:rs.length,delta:rs.reduce((s,t)=>s+(t.p[a]-Number(t.killed))**2-(t.p[b]-Number(t.killed))**2,0)}))
  let seed=743223
  const bounds=[]
  for(let i=0;i<4000;i++){
    let d=0,n=0
    for(let j=0;j<clusters.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const m=clusters[Math.floor(clusters.length*seed/4294967296)]
      d+=m.delta;n+=m.n
    }
    bounds.push(d/n)
  }
  bounds.sort((x,y)=>x-y)
  return [bounds[100],bounds[3900]]
}
export function report(rows){
  return {all:stats(rows),first:stats(rows.filter(t=>!t.step)),later:stats(rows.filter(t=>t.step)),
    zero:stats(rows.filter(t=>t.p.raw===0)),mapCount:new Set(rows.map(t=>t.i)).size,
    vsRaw:interval(rows,'context','raw'),vsRate:interval(rows,'context','rate'),update:interval(rows,'updated','context')}
}
