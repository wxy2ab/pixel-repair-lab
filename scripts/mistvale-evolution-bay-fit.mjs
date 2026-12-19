// Fit a native JSON deployment policy to within-position outcome differences.
// A sparse winner and the loss of an original win have opposite signs.
import assert from 'node:assert/strict'
import {catalog,deferred,pick} from './mistvale-evolution-bay-policy.mjs'

const schools=['advance','advance','advance','bank','bank','bank','protect','protect','protect','watch','watch','watch']
const family=arm=>schools[catalog.indexOf(arm)]
const sum=(xs,f)=>xs.reduce((v,x)=>v+f(x),0)
const mean=(xs,f)=>sum(xs,f)/xs.length
const trim=x=>Math.max(-3,Math.min(3,x))
const clean=x=>Math.round(x*1e7)/1e7
export function utilities(t,arms,shrink){
  const gains=new Map()
  const score=v=>{
    assert.ok(typeof v.win==='boolean'&&typeof v.timeout==='boolean'&&!(v.timeout&&v.win))
    return Number(v.win)-.6*Number(v.timeout)
  }
  const base=score(t.results.base)
  const raw=arms.map(a=>{
    const v=t.results[a],diff=score(v)-base
    if(!gains.has(family(a)))gains.set(family(a),new Map())
    const group=gains.get(family(a))
    if(group.has(v.hash))assert.equal(group.get(v.hash),diff)
    group.set(v.hash,diff)
    return diff
  })
  return raw.map((v,j)=>{
    const group=gains.get(family(arms[j]))
    return (1-shrink)*v+shrink*mean([...group.values()],a=>a)
  })
}
function ridge(x,y,lambda){
  const m=x[0].length,n=y[0].length
  const normal=Array.from({length:m},()=>new Float64Array(m+n))
  for(let i=0;i<x.length;i++){
    const row=x[i]
    for(let j=0;j<m;j++){
      const a=normal[j],w=row[j]
      if(!w)continue
      for(let k=0;k<m;k++)a[k]+=w*row[k]
      for(let k=0;k<n;k++)a[m+k]+=w*y[i][k]
    }
  }
  // Positive ridge gives a positive definite Gram matrix.
  for(let j=0;j<m;j++)normal[j][j]+=lambda
  for(let j=0;j<m;j++){
    const a=normal[j],v=a[j]
    assert.ok(v>0)
    for(let k=j;k<m+n;k++)a[k]/=v
    for(let i=0;i<m;i++)if(i!==j){
      const b=normal[i],w=b[j]
      if(!w)continue
      for(let k=j;k<m+n;k++)b[k]-=w*a[k]
    }
  }
  return normal.map(v=>Array.from(v.slice(m),clean))
}
// A single split partitions every arm on the same criterion. Hold out
// whole maps from each tree, never a single seat or an individual arm.
function trees(input,x,y,count,depth){
  let random=109211
  const draw=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296)
  const maps=[...Map.groupBy(x.map((_,j)=>j),j=>input[j].i).values()]
  const width=x[0].length,outputs=y[0].length
  const lower=Math.max(9,Math.ceil(input.length/18))
  function node(rows,remaining){
    const n=rows.length
    const counts=Array(outputs).fill(0)
    for(const j of rows)for(let a=0;a<outputs;a++)counts[a]+=y[j][a]
    const leaf=()=>counts.map(s=>clean(s/(n+14)))
    if(!remaining||n<lower*2)return leaf()
    let best
    for(let k=0;k<26;k++){
      const f=Math.floor(draw()*width),u=rows[Math.floor(draw()*n)],v=rows[Math.floor(draw()*n)]
      if(x[u][f]===x[v][f])continue
      const cut=clean((x[u][f]+x[v][f])/2)
      const left=rows.filter(j=>x[j][f]<=cut),a=left.length,b=n-a
      if(Math.min(a,b)<lower)continue
      const sums=Array(outputs).fill(0)
      for(const j of left)for(let z=0;z<outputs;z++)sums[z]+=y[j][z]
      const quality=a*b/n*sum(sums.map((s,j)=>s/a-(counts[j]-s)/b),t=>t*t)
      if(!best||quality>best.quality)best={f,cut,left,quality}
    }
    if(!best)return leaf()
    const {f,cut,left}=best
    return [f,cut,node(left,remaining-1),node(rows.filter(j=>x[j][f]>cut),remaining-1)]
  }
  return Array.from({length:count},()=>{
    const subset=maps.filter(()=>draw()<.84).flat()
    return node(subset.length?subset:maps.flat(),depth)
  })
}
export function fit(rows,spec,cut){
  assert.ok(rows.length&&rows.every(t=>t.index<cut))
  const {round,kind,shrink}=spec,arms=round===1?catalog:deferred
  assert.ok([1,4].includes(round)&&['ridge','forest','average','format'].includes(kind))
  const key=round===1?'one':'four'
  const input=rows.filter(t=>t[key]),values=input.map(t=>t[key])
  const keys=Object.keys(values[0])
  assert.ok(!keys.some(k=>['seat','seed','rng','winner','i','index','terrain'].includes(k)))
  const means=keys.map(k=>clean(mean(values,v=>v[k])))
  const inverse=keys.map((k,j)=>{
    const sd=Math.sqrt(mean(values,v=>(v[k]-means[j])**2))
    return sd<1e-5?0:clean(1/sd)
  })
  const x=values.map(v=>keys.map((k,j)=>trim((v[k]-means[j])*inverse[j])))
  assert.ok(x.every(a=>a.every(Number.isFinite)))
  const raw=input.map(t=>utilities(t,arms,shrink))
  const bias=arms.map((_,j)=>clean(mean(raw,r=>r[j])))
  const y=raw.map(row=>row.map((t,j)=>t-bias[j]))
  const model={keys,means,inverse,bias,arms,floor:spec.floor}
  if(kind==='format'){
    // A table with one entry per player count encoded in the linear
    // runtime. Each row is shrunk toward the all-map paired mean.
    const coef=[2,3,4].map(players=>{
      const group=y.filter((_,i)=>input[i].players===players)
      return arms.map((_,j)=>clean(sum(group,v=>v[j])/(group.length+15)))
    })
    Object.assign(model,{keys:['duel','triple','four'],means:[0,0,0],inverse:[1,1,1],coef})
  }
  if(kind==='ridge')model.coef=ridge(x,y,spec.penalty*input.length)
  if(kind==='forest')model.trees=trees(input,x,y,84,4)
  return {kind:'bay-1',round,model}
}
export function choice(policy,t){
  return pick(policy.model,policy.round===1?t.one:t.four)
}
export const recipes=[
  {name:'global',kind:'average',round:1,shrink:.2,floor:0},
  {name:'format',kind:'format',round:1,shrink:.2,floor:.02},
  ...[1,4].flatMap(round=>[
    {name:'linear-'+round,round,kind:'ridge',shrink:.25,penalty:2.4,floor:.03},
    {name:'cautious-'+round,round,kind:'ridge',shrink:.65,penalty:6,floor:.06},
    {name:'forest-'+round,round,kind:'forest',shrink:.25,floor:.03},
    {name:'shared-'+round,round,kind:'forest',shrink:.65,floor:.06}
  ])
]
export function scores(rows,policy){
  const decisions=rows.map(t=>{
    const arm=choice(policy,t),r=t.results[arm],base=t.results.base
    return {i:t.i,seat:t.seat,players:t.players,index:t.index,arm,base:base.win,win:r.win,
      timeout:r.timeout,delta:Number(r.win)-Number(base.win),time:Number(r.timeout)-Number(base.timeout),
      changed:r.hash!==base.hash}
  })
  const maps=[...Map.groupBy(decisions,t=>t.i).values()]
  const deltas=maps.map(g=>sum(g,t=>t.delta-.6*t.time))
  return {decisions,net:sum(decisions,t=>t.delta),timeouts:sum(decisions,t=>t.time),
    good:deltas.filter(v=>v>0).length,bad:deltas.filter(v=>v<0).length,
    changes:sum(decisions,t=>Number(t.changed)),loss:sum(decisions,t=>Number(t.delta<0))}
}
export function rank(blocks){
  // Treat an isolated winning window, excess draws and collapsing cohorts
  // as risk. Rank on withheld search batches only.
  return recipes.map(recipe=>{
    const b=blocks.map(t=>t.options[recipe.name])
    const y=b.map(t=>t.net-.6*t.timeouts)
    const net=sum(b,t=>t.net),timeouts=sum(b,t=>t.timeouts)
    const tally=sum(y,t=>t)+.35*Math.min(...y)+.12*sum(b,t=>t.good-t.bad)
    return {recipe,net,timeouts,tally:clean(tally),positive:y.filter(t=>t>0).length,
      negative:y.filter(t=>t<0).length,splits:b.map(t=>t.net),changes:sum(b,t=>t.changes)}
  }).sort((a,b)=>b.tally-a.tally)
}
