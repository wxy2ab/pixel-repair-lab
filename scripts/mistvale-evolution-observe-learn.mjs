// Map-weighted regression on paired terminal differences. Standardization,
// feature selection and coefficients are always computed on training maps.
// The same solver trains the live gate and the offline fork estimators.
import assert from 'node:assert/strict'

const block=k=>k.startsWith('space/')?'space':k.startsWith('budget/')?'budget':'original'
const squash=x=>Math.max(-3,Math.min(3,x))
export function predict(model,x){
  let score=0
  for(const [k,[center,scale,w]] of Object.entries(model.terms))
    score+=squash(((x[k]??0)-center)*scale)*w
  return score
}

function normalize(rows){
  const fields=[...new Set(rows.flatMap(r=>Object.keys(r.x)))].sort()
  const sum=rows.reduce((n,t)=>n+t.weight,0),norms=[]
  for(const k of fields){
    const family=block(k)
    if(family==='original'){norms.push({k,center:0,scale:1,family});continue}
    const center=rows.reduce((n,r)=>n+r.weight*r.x[k],0)/sum
    const variance=rows.reduce((n,r)=>n+r.weight*(r.x[k]-center)**2,0)/sum
    assert.ok(Number.isFinite(variance),'Incomplete numeric observations: '+k)
    if(variance>1e-9)norms.push({k,center,scale:1/Math.sqrt(variance),family})
  }
  // Bound the total leverage of each observation family as its width grows.
  const sizes=Map.groupBy(norms,r=>r.family)
  for(const group of ['space','budget'])for(const r of sizes.get(group)??[])
    r.penalty=sizes.get(group).length
  return norms
}

function products(rows){
  const norms=normalize(rows),n=norms.length
  const A=norms.map(()=>new Float64Array(n+1))
  for(const {x,target,weight} of rows){
    const z=norms.map(({k,center,scale})=>squash(((x[k]??0)-center)*scale))
    for(let i=0;i<n;i++){
      const v=z[i]*weight
      if(!v)continue
      for(let j=0;j<n;j++)A[i][j]+=v*z[j]
      A[i][n]+=v*target
    }
  }
  return {A,norms}
}
function solve({A,norms},{lambda,strength}){
  const n=norms.length,L=A.map(r=>r.slice())
  for(const [i,f] of norms.entries())L[i][i]+=lambda*(f.penalty?f.penalty/strength:1)
  for(let i=0;i<n;i++){
    assert.ok(L[i][i]>0)
    for(let j=i+1;j<n;j++){
      const factor=L[j][i]/L[i][i]
      if(factor)for(let k=i+1;k<=n;k++)L[j][k]-=factor*L[i][k]
    }
  }
  const w=new Float64Array(n)
  for(let i=n-1;i>=0;i--){
    let s=L[i][n]
    for(let j=i+1;j<n;j++)s-=L[i][j]*w[j]
    w[i]=s/L[i][i]
    assert.ok(Number.isFinite(w[i]))
  }
  return {version:2,margin:.025,terms:Object.fromEntries(norms.map(({k,center,scale},i)=>[k,[center,scale,w[i]]]))}
}

export function learn(samples,{originalOnly=false}={}){
  assert.ok(samples.length>0)
  const boards=Map.groupBy(samples,r=>r.id)
  assert.ok(boards.size>=5,'Need five distinct training boards')
  const rows=[]
  for(const [fold,[id,group]] of [...boards].entries()){
    assert.ok(id&&new Set(group.map(t=>t.seat)).size===group.length,'Repeated task')
    for(const row of group){
      assert.ok(Number.isFinite(row.target)&&Object.values(row.x).every(Number.isFinite))
      const x=originalOnly?Object.fromEntries(Object.entries(row.x).filter(([k])=>block(k)==='original')):row.x
      rows.push({...row,x,weight:1/group.length,fold:fold%5})
    }
  }
  const grid=[32,8,2,.5].flatMap(lambda=>(originalOnly?[1]:[.25,1,4]).map(strength=>({lambda,strength,error:0})))
  for(let i=0;i<5;i++){
    const p=products(rows.filter(r=>r.fold!==i))
    const test=rows.filter(r=>r.fold===i)
    for(const option of grid){
      const gate=solve(p,option)
      for(const r of test)option.error+=r.weight*(predict(gate,r.x)-r.target)**2
    }
  }
  const validation=grid.map(({lambda,strength,error})=>({lambda,strength,mse:error/boards.size}))
  const best=validation.toSorted((a,b)=>a.mse-b.mse)[0]
  return {gate:solve(products(rows),best),metrics:{maps:boards.size,rows:rows.length,best,validation}}
}
