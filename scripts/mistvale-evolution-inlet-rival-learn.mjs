// Penalized multinomial regression. Newton steps with a descent check.
// Equal total weight for each map regardless of player count.
import assert from 'node:assert/strict'
import {predict,best} from './mistvale-evolution-inlet-rival-model.mjs'
export const heads=['threat','winner']
const zeros=n=>new Float64Array(n)
function objective(rows,head,w,penalty,grad,H){
  const d=w.length,mu=zeros(d)
  let loss=0
  for(let j=0;j<d;j++){
    const l=j?penalty:penalty/20
    loss+=w[j]*w[j]*l/2
    if(grad){grad[j]=w[j]*l;H[j][j]=l}
  }
  for(const {r,weight} of rows){
    const {choices}=r,y=r[head],{p,none}=predict(w,choices)
    loss-=weight*Math.log(Math.max(1e-100,y===-1?none:p[y]))
    if(!grad)continue
    mu.fill(0)
    for(let i=0;i<p.length;i++){
      const x=choices[i].x,e=(p[i]-+(i===y))*weight
      for(let j=0;j<d;j++){
        grad[j]+=e*x[j]
        const a=p[i]*x[j]
        mu[j]+=a
        for(let k=0;k<=j;k++)H[j][k]+=a*weight*x[k]
      }
    }
    for(let j=0;j<d;j++)for(let k=0;k<=j;k++)H[j][k]-=mu[j]*weight*mu[k]
  }
  return loss
}
function solve(h,b){
  for(let j=0;j<b.length;j++){
    for(let k=0;k<=j;k++){
      let t=h[j][k]
      for(let i=0;i<k;i++)t-=h[j][i]*h[k][i]
      h[j][k]=k===j?Math.sqrt(t):t/h[k][k]
    }
    for(let k=0;k<j;k++)b[j]-=h[j][k]*b[k]
    b[j]/=h[j][j]
  }
  for(let j=b.length-1;j>=0;j--){
    for(let k=j+1;k<b.length;k++)b[j]-=h[k][j]*b[k]
    b[j]/=h[j][j]
  }
  return b
}
export function train(maps,penalty=3){
  assert.ok(penalty>0&&Number.isFinite(penalty))
  const model={}
  for(const head of heads){
    const rows=maps.flatMap(m=>{
      const ok=m.rows.filter(r=>r[head]!==-2)
      return ok.map(r=>({r,weight:1/ok.length}))
    })
    assert.ok(rows.length)
    const d=rows[0].r.choices[0].x.length
    for(const {r} of rows)assert.ok(Number.isInteger(r[head])&&r[head]>=-1&&r[head]<r.choices.length)
    let w=Array(d).fill(0)
    for(let step=0;step<16;step++){
      const g=zeros(d),H=Array.from(w,()=>zeros(d))
      const loss=objective(rows,head,w,penalty,g,H),dir=solve(H,g)
      if(Math.max(...dir.map(Math.abs))<1e-7)break
      let eta=1
      while(eta>1e-5){
        const t=w.map((q,i)=>q-eta*dir[i])
        if(objective(rows,head,t,penalty)<loss){w=t;break}
        eta*=.5
      }
      if(eta<=1e-5)break
    }
    assert.ok(w.every(Number.isFinite))
    model[head]=w.map(q=>+q.toFixed(8))
  }
  return model
}
export function assess(model,maps){
  const report={maps:maps.length,rows:maps.reduce((n,m)=>n+m.rows.length,0)}
  for(const head of heads){
    const z={events:0,unavailable:0,rank0:0,predicted:0,opportunities:0,changed:0,all:0,correct:0,loss:0}
    for(const {rows} of maps)for(const r of rows){
      const y=r[head]
      if(y===-2){z.unavailable++;continue}
      const {p,none}=predict(model[head],r.choices),k=best(p)
      z.loss-=Math.log(Math.max(1e-100,y===-1?none:p[y]))
      z.all++;z.correct+=+((p[k]>none?k:-1)===y)
      if(p.length>1){
        z.changed+=+(k!==0)
        z.opportunities++
        if(y===-1)continue
        z.events++
        z.rank0+=+(y===0)
        z.predicted+=+(y===k)
      }
    }
    z.loss=z.all?+(z.loss/z.all).toFixed(6):null
    report[head]=z
  }
  return report
}
