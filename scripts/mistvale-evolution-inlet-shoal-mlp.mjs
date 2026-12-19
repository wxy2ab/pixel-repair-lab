// Multi-task strategy network. Every target comes from a completed
// same-seat rollout. Only the applicable rule family's head is updated.
import assert from 'node:assert/strict'
import {opening,family,improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {vector,activation,value} from './mistvale-evolution-inlet-shoal-value.mjs'
export const kinds=['rules','map','matrix']
export function inputs(keys,kind){
  assert.ok(kinds.includes(kind))
  if(kind==='rules')return []
  if(kind==='matrix')return keys
  return keys.filter(k=>/^terrain_|^shop_|^(nearHome|farHome|width|height|unknown|water|points|village|bridge|road|nearPath|nearMeet|secondPath|contact)/.test(k))
}
function normalize(rows,keys){
  const vectors=rows.map(t=>opening(t.c,'local').concat(keys.map(k=>t.x[k])))
  const mean=vectors[0].map((_,j)=>vectors.reduce((s,r)=>s+r[j],0)/vectors.length)
  const inv=mean.map((m,j)=>{
    const variance=vectors.reduce((s,r)=>s+(r[j]-m)**2,0)/vectors.length
    return variance<1e-8?0:1/Math.sqrt(variance)
  })
  return {keys,mean,inv}
}
function samples(data,heads,norm){
  return data.map(({c,x,results:r})=>{
    const b=r.base,{arms,offset}=heads[family(c)]
    assert.deepEqual(Object.keys(r).filter(k=>k!=='base').sort(),arms)
    const labels=arms.flatMap(k=>{
      const y=r[k]
      return [+y.win-(+b.win),+y.timeout-(+b.timeout),+(b.win&&!y.win),+(improves(b,y)&&y.actions<=2*b.actions)]
    })
    // Per-arm paired differences and two shared auxiliary outcomes.
    return {v:vector(norm,c,x),offset,labels,aux:[+b.win,+b.timeout],w:3/c.n}
  })
}
function train(data,width,out,seed,epochs){
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const size=data[0].v.length
  const layer=(n,scale)=>({
    w:Float64Array.from({length:n},()=>scale*(2*next()-1)),
    grad:new Float64Array(n),m:new Float64Array(n),v:new Float64Array(n)
  })
  const hidden=layer(width*size,Math.sqrt(3/size)),output=layer(out*(width+1),.025)
  const W=hidden.w,U=output.w,delta=new Float64Array(width)
  const update=(l,count,rate)=>{
    const {w,grad,m,v}=l
    for(let j=0;j<w.length;j++){
      const g=grad[j]/count
      m[j]=.9*m[j]+.1*g
      v[j]=.98*v[j]+.02*g*g
      w[j]-=rate*(m[j]/(Math.sqrt(v[j])+1e-6)+.16*w[j])
      grad[j]=0
    }
  }
  const rows=data.slice()
  for(let e=0;e<epochs;e++){
    for(let j=rows.length-1;j>0;j--){
      const k=Math.floor(next()*(j+1))
      ;[rows[k],rows[j]]=[rows[j],rows[k]]
    }
    let count=0
    for(const [i,t] of rows.entries()){
      const {offset,labels,aux,v,w}=t
      const h=activation(v,W,width)
      delta.fill(0)
      for(let j=-2;j<labels.length;j++){
        const y=j<0?aux[j+2]:labels[j],k=j<0?j+2:offset+j
        const factor=j<0 ? .32 : (j%4===0?1:.5)/Math.sqrt(labels.length/4)
        const err=(value(h,k,U)-y)*w*factor,off=k*h.length
        output.grad[off]+=err
        for(let q=0;q<width;q++){
          const id=off+q+1
          delta[q]+=err*U[id]
          output.grad[id]+=err*h[q+1]
        }
      }
      for(let q=0;q<width;q++){
        const d=delta[q]*(1-h[q+1]**2),off=q*size
        for(let j=0;j<size;j++)hidden.grad[off+j]+=d*v[j]
      }
      count++
      if(count===48||i+1===rows.length){
        const rate=.003*(1-.75*e/epochs)
        update(hidden,count,rate);update(output,count,rate)
        count=0
      }
    }
  }
  const trim=x=>Array.from(x,t=>+t.toFixed(7))
  return {W:trim(W),U:trim(U)}
}
export function fit(rows,schema,kind,options={}){
  const width=options.width??24,epochs=options.epochs??7,seeds=options.seeds??[12807,72181,44267]
  const active=rows.filter(t=>t.x)
  const keys=inputs(schema,kind),norm=normalize(active,keys)
  let count=2
  const heads={}
  for(const [g,rs] of Map.groupBy(active,t=>family(t.c))){
    const arms=Object.keys(rs[0].results).filter(k=>k!=='base').sort()
    heads[g]={arms,offset:count}
    count+=4*arms.length
  }
  const data=samples(active,heads,norm)
  const nets=seeds.map(seed=>train(data,width,count,seed,epochs))
  return {kind,width,heads,norm,nets}
}
