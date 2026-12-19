// Paired action values. A seat supplies one vector of gains, not six
// independent labels. The first head sees no observation after the opening.
// The second sees only options that reached exactly the same public turn.
import assert from 'node:assert/strict'
import {basis,makeSelect} from './mistvale-evolution-delta-select.mjs'
import {scripts} from './mistvale-evolution-delta-policy.mjs'
export const names=Object.keys(scripts)
export const groups=[1,2].map(k=>names.filter(a=>scripts[a].spread===k))
export const recipes=[
  {name:'format',penalty:0,floor:0,threshold:.02,shrink:0},
  {name:'wide',penalty:1.5,floor:.02,threshold:.015,shrink:.25},
  {name:'joint',penalty:3,floor:.025,threshold:.015,shrink:.65},
  {name:'cautious',penalty:5,floor:.045,threshold:.035,shrink:.45}
]
const avg=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length
const clean=v=>Math.round(v*1e7)/1e7
const score=t=>Number(t.win)-.6*Number(t.timeout)
const opening=t=>t.reports[names[0]].plans[0]?.x
export function shared(t,arms){
  const a=t.reports[arms[0]].plans
  if(a[0]?.x.round!==4)return
  for(const k of arms){
    const b=t.reports[k].plans
    for(const n of [0,1]){
      assert.equal(b[n]?.prefix,a[n]?.prefix,'Different history '+t.i+'/'+t.seat+'/'+k)
      assert.deepEqual(b[n]?.x,a[n]?.x)
    }
  }
  if(a[1]?.x.round===5)return a[1].x
}
export function gains(t,arms,shrink,initial){
  const raw=arms.map(k=>score(t.results[k]))
  const pooled=new Map()
  for(const a of arms){
    const z=scripts[a].spread
    if(!pooled.has(z))pooled.set(z,new Map())
    const r=t.results[a]
    if(pooled.get(z).has(r.hash))assert.equal(pooled.get(z).get(r.hash),score(r))
    pooled.get(z).set(r.hash,score(r))
  }
  if(!initial)return raw.map(v=>v-avg(raw))
  return raw.map((v,j)=>{
    const other=avg([...pooled.get(scripts[arms[j]].spread).values()])
    return (1-shrink)*v+shrink*other-score(t.results.base)
  })
}
// Solve (X'X / n + lambda I) B = X'Y / n for all the arms together.
function linear(x,y,lambda){
  const m=x[0].length,p=y[0].length,width=m+p
  const a=Array.from({length:m},()=>new Float64Array(width))
  for(let j=0;j<x.length;j++){
    const row=[...x[j],...y[j]]
    for(let i=0;i<m;i++){
      if(!row[i])continue
      for(let k=0;k<width;k++)a[i][k]+=row[i]*row[k]
    }
  }
  for(let i=0;i<m;i++)a[i][i]+=lambda*x.length
  for(let i=0;i<m;i++){
    const r=a[i],z=r[i]
    assert.ok(z>0)
    for(let j=i;j<width;j++)r[j]/=z
    for(let k=0;k<m;k++){
      if(k===i)continue
      const w=a[k][i]
      for(let j=i;j<width;j++)a[k][j]-=w*r[j]
    }
  }
  return a.map(row=>Array.from(row.slice(m),clean))
}
function fitHead(items,arms,penalty){
  const bias=arms.map((_,j)=>clean(avg(items.map(t=>t.y[j]))))
  const y=items.map(t=>t.y.map((v,j)=>v-bias[j]))
  if(!penalty){
    const groups={}
    for(const p of [2,3,4]){
      const ys=y.filter((_,j)=>items[j].players===p)
      groups[p]=bias.map((_,i)=>clean(ys.reduce((v,r)=>v+r[i],0)/(ys.length+12)))
    }
    return {arms,bias,groups}
  }
  const fields=Object.keys(items[0].x)
  const keys=[],means=[],scale=[]
  for(const k of fields){
    const mu=avg(items.map(t=>t.x[k]))
    const sd=Math.sqrt(avg(items.map(t=>(t.x[k]-mu)**2)))
    assert.ok(Number.isFinite(sd))
    if(sd<1e-5)continue
    keys.push(k);means.push(clean(mu));scale.push(clean(1/sd))
  }
  const x=items.map(t=>keys.map((k,j)=>Math.max(-3,Math.min(3,(t.x[k]-means[j])*scale[j]))))
  return {arms,bias,keys,means,scale,coef:linear(x,y,penalty)}
}
export function fit(rows,recipe,cut){
  assert.ok(rows.length&&rows.every(t=>t.index<cut))
  const {penalty,floor,threshold,shrink}=recipe
  const first=rows.filter(t=>opening(t)).map(t=>({
    x:basis(opening(t)),y:gains(t,names,shrink,true),players:t.players
  }))
  const start=fitHead(first,names,penalty)
  const later=groups.map(arms=>{
    const items=rows.flatMap(t=>{
      const x=shared(t,arms)
      return x?[{x:basis(x,opening(t)),y:gains(t,arms,0,false),players:t.players}]:[]
    })
    return fitHead(items,arms,penalty)
  })
  return {version:1,floor,threshold,start,continue:later}
}
export function choose(t,model){
  const x=opening(t)
  if(!x)return {first:'base',final:'base'}
  const decide=makeSelect(model),first=decide(x)
  if(first==='base'||x.round!==4||!model.continue)return {first,final:first}
  const next=t.reports[first].plans[1]?.x
  return {first,final:next?.round===5?decide(next):first}
}
export function evaluate(after,model){
  const rows=after.map(t=>{
    const {first,final}=choose(t,model)
    const {i,index,players,seat,results:r}=t
    const results={base:r.base,fixed:r[first],dynamic:r[final]}
    return {i,index,players,seat,first,final,results}
  })
  const tally=k=>rows.reduce((n,r)=>n+Number(r.results[k].win),0)
  const utility=k=>rows.reduce((n,r)=>n+score(r.results[k])-score(r.results.base),0)
  return {base:tally('base'),fixed:tally('fixed'),dynamic:tally('dynamic'),
    net:clean(utility('dynamic')),delta:tally('dynamic')-tally('base'),
    active:rows.filter(t=>t.final!=='base').length,
    changed:rows.filter(t=>t.first!==t.final).length,rows}
}
// The three-batch blocks are the selection unit. Keep the exposure and
// worst block visible even for an attractive aggregate result.
export function rank(blocks){
  return recipes.map(recipe=>{
    const group=blocks.map(t=>t.results[recipe.name])
    const scores=group.map(t=>t.net)
    const total=k=>group.reduce((s,t)=>s+t[k],0)
    const value=clean(total('net')+.5*Math.min(...scores)+.2*scores.filter(n=>n>0).length)
    return {recipe,value,scores,active:total('active'),changed:total('changed'),
      base:total('base'),fixed:total('fixed'),dynamic:total('dynamic')}
  }).sort((a,b)=>b.value-a.value)
}
export const winner=blocks=>rank(blocks).find(t=>t.recipe.penalty>0).recipe
