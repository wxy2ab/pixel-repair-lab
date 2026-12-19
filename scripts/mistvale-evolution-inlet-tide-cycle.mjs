// Coupled updates. Emphasize a recovered seat the next time a trained
// policy discards it, and keep unsuccessful starts in the search pool.
import assert from 'node:assert/strict'
import {train,score,evaluate,select} from './mistvale-evolution-inlet-tide-learn.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const eq=assert.deepEqual
const players=['base','plain','intent','table','hex','purse']
const engines=['table','hex','plainFixed','intentFixed','plain','intent']
function chosen(r,k,kind){
  if(kind==='search')return r.calls[k].hit
  const y=r.results[r.routes[k]]
  return +y.win-.3*y.timeout
}
export function choose(pages,kind){
  const live=kind==='live'
  if(!live&&kind!=='search')throw Error('Bad selector')
  const names=live?players:engines,base=names[0]
  const recent=pages.slice(-8),rows=recent.flat()
  const strikes=pages.slice(-2).filter(batch=>{
    const a=evaluate(batch)
    return live?a.live.cycle.wins<a.live.base.wins||a.live.cycle.timeout>a.live.base.timeout:
      a.search.cycle.hit<a.search.table.hit
  }).length
  const byMap=Array.from(Map.groupBy(rows,r=>r.i).values())
  const tests=names.slice(1).map(k=>{
    const values=byMap.map(g=>g.reduce((s,t)=>s+chosen(t,k,kind)-chosen(t,base,kind),0)/g.length)
    const sum=values.reduce((n,t)=>n+t,0)
    const variance=values.reduce((n,t)=>n+t*t,0)
    const score=(sum-1.28*Math.sqrt(variance))/(byMap.length+12)
    return {k,score}
  }).sort((a,b)=>b.score-a.score)
  const reason=strikes===2?'reset':byMap.length<48?'collect':tests[0].score>.005?'promote':'hold'
  return {strategy:reason==='promote'?tests[0].k:base,reason,tests,n:byMap.length}
}
export function feedback(t,r){
  eq([t.i,t.seat],[r.i,r.seat])
  const y=t.results[r.routes.cycle],b=t.results.base
  const attempts=Object.values(r.calls).filter(a=>a.hit).map(a=>a.second??a.first)
  const positive=new Set(attempts)
  for(const k of positive)assert.ok(improves(b,t.results[k]))
  const saves=!y.win&&positive.size>0
  const spoiled=b.win&&!y.win
  const stagnant=!b.win&&!positive.size
  // Keep the physical source unique. Integer weights below only change
  // the fit; every original seat appears exactly once in the evidence.
  return {saves,spoiled,stagnant,attempts:[...positive],weight:1+ +saves+ +spoiled+ +stagnant}
}
export function refit(seed,cal,examples,pages){
  const group=examples.flatMap(({t,f})=>Array.from({length:f.weight},()=>t))
  const m=train([...seed,...group])
  m.choice=select(m,cal)
  return {m,live:choose(pages,'live'),search:choose(pages,'search'),extra:group.length-examples.length}
}
export function measure(model,inputs){
  const rows=inputs.map(t=>{
    const r=score(model.m,t)
    r.routes.cycle=r.routes[model.live.strategy]
    r.calls.cycle=r.calls[model.search.strategy]
    return r
  })
  return {rows,feedback:rows.map((r,j)=>feedback(inputs[j],r))}
}
