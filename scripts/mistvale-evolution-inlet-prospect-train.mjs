import assert from 'node:assert/strict'
import {columns,prior,sigmoid,dot,predict} from './mistvale-evolution-inlet-prospect-value.mjs'

export const boundaries=[188,192,196,200,204,210]
export function foldOf(index){
  assert.ok(Number.isInteger(index)&&index>=184&&index<=210)
  return boundaries.findIndex(k=>k>=index)
}
export function dataset(maps){
  const seen=new Set(),ids=new Set()
  for(const m of maps){
    assert.ok(!seen.has(m.terrain)&&!ids.has(m.i)&&m.i!==6661)
    seen.add(m.terrain)
    ids.add(m.i)
    assert.equal(m.rows.length,m.players)
    for(const [k,row] of m.rows.entries()){
      assert.equal(row.seat,k)
      assert.equal(row.y.win,row.y.winner===k)
      assert.ok(row.observations.length>0)
      let last=0
      for(const {x} of row.observations){
        assert.equal(x.players,m.players)
        assert.ok(x.round>last)
        last=x.round
      }
    }
  }
  return maps
}
// Uniform weight per map. Each of its seats shares the weight equally
// across its turns, so protracted games don't count as extra examples.
export function sample(maps){
  return maps.flatMap(m=>m.rows.flatMap(s=>s.observations.map(({x})=>({
    v:Float64Array.from(columns(x)),z:prior(m.players),y:Number(s.y.win),
    weight:3/m.players/s.observations.length,fold:foldOf(m.index),index:m.index
  }))))
}
// Accelerated gradient descent on ridge logistic loss. The weighted trace
// bounds the Hessian spectral norm for every possible set of weights.
export function fit(rows,ridge=4,epochs=96){
  assert.ok(rows.length&&ridge>0)
  const d=rows[0].v.length
  const L=ridge+rows.reduce((s,t)=>s+.25*t.weight*dot(t.v,t.v),0)
  const beta=(Math.sqrt(L)-Math.sqrt(ridge))/(Math.sqrt(L)+Math.sqrt(ridge))
  const w=new Float64Array(d),fast=w.slice(),grad=w.slice()
  for(let epoch=0;epoch<epochs;epoch++){
    grad.fill(0)
    for(const {v,z,y,weight} of rows){
      const r=weight*(sigmoid(z+dot(v,fast))-y)
      for(let i=0;i<d;i++)grad[i]+=r*v[i]
    }
    for(let i=0;i<d;i++){
      const next=fast[i]-(grad[i]+ridge*fast[i])/L
      fast[i]=next+beta*(next-w[i])
      w[i]=next
    }
  }
  assert.ok(w.every(Number.isFinite))
  return {ridge,epochs,weights:Array.from(w,t=>Number(t.toFixed(9)))}
}
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const fixed=x=>Number(x.toFixed(6))
const sq=x=>x*x
function auc(rows){
  const sorted=rows.slice().sort((a,b)=>a.p-b.p)
  let rank=0,neg=0,pos=0
  for(let j=0;j<sorted.length;){
    const start=j,p=sorted[j].p
    let wins=0
    while(j<sorted.length&&sorted[j].p===p)wins+=sorted[j++].y
    const losses=j-start-wins
    rank+=wins*(neg+.5*losses)
    neg+=losses
    pos+=wins
  }
  return pos&&neg?fixed(rank/(pos*neg)):null
}
export function metrics(rows){
  if(!rows.length)return null
  const groups=Map.groupBy(rows,t=>t.i),values=[]
  for(const seats of groups.values()){
    const sample=[...Map.groupBy(seats,t=>t.k).values()]
    const avg=f=>sum(sample,ts=>sum(ts,f)/ts.length)/sample.length
    const loss=p=>avg(t=>-Math.log(t.y?t[p]:1-t[p]))
    const brier=p=>avg(t=>sq(t[p]-t.y))
    values.push({prior:brier('base'),model:brier('p'),logPrior:loss('base'),logModel:loss('p')})
  }
  const mean=f=>sum(values,f)/values.length
  const diff=t=>t.prior-t.model,gain=mean(diff)
  const se=Math.sqrt(mean(t=>sq(diff(t)-gain))/Math.max(1,values.length-1))
  const bins=Array.from({length:5},(_,j)=>{
    const a=rows.filter(t=>Math.floor(t.p*5)===j)
    return {n:a.length,wins:sum(a,t=>t.y),predicted:a.length?fixed(sum(a,t=>t.p)/a.length):null}
  })
  return {maps:groups.size,turns:rows.length,wins:sum(rows,t=>t.y),
    ...Object.fromEntries(Object.keys(values[0]).map(k=>[k,fixed(mean(t=>t[k]))])),
    gain:fixed(gain),mapSE:fixed(se),turnAUC:auc(rows),bins}
}
export function evaluate(maps,forMap){
  const all=maps.flatMap(m=>{
    const model=forMap(m)
    return m.rows.flatMap(s=>s.observations.map(({x})=>({i:m.i,k:s.seat,y:Number(s.y.win),
      p:predict(model,x),base:1/m.players,r:x.round,n:m.players,contact:x.friendsAtRisk>0})))
  })
  const group=f=>metrics(all.filter(f))
  return {all:metrics(all),opening:group(t=>t.r<=8),mid:group(t=>t.r>=14&&t.r<=23),
    threatened:group(t=>t.contact),late:group(t=>t.r>=24),
    byPlayers:[2,3,4].map(n=>group(t=>t.n===n))}
}
