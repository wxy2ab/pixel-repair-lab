// Three independent Bernoulli forecasts. Fit scaling on past observations
// only. A short model always ignores all columns beyond its own prefix.
const heads=[0,1,2]
const clip=(x,m)=>Math.max(-m,Math.min(m,x))
const sigmoid=t=>1/(1+Math.exp(-clip(t,35)))
function input(x,n){
  if(!x||x.length<n||x[0]!==1)throw Error('Expected an intercept and all risk inputs')
  const v=[1]
  for(let j=1;j<n;j++){
    if(!Number.isFinite(x[j]))throw Error('Invalid risk input')
    v.push(clip(x[j],1e6))
  }
  return v
}
function features({n,mean,scale},x){
  const v=input(x,n)
  for(let j=1;j<n;j++)v[j]=clip((v[j]-mean[j])*scale[j],6)
  return v
}
function dot(w,x){
  let z=0
  for(let j=0;j<x.length;j++)z+=w[j]*x[j]
  if(!Number.isFinite(z))throw Error('Invalid risk score')
  return z
}
export function predict(net,x){
  const v=features(net,x)
  return heads.map(k=>sigmoid(dot(net.w[k],v)))
}
function labels({y}){
  if(y?.length!==3||heads.some(k=>y[k]!==0&&y[k]!==1))throw Error('Expected three binary outcomes')
  return y
}
export function evaluate(net,rows){
  const n=rows.length,brier=[0,0,0],probability=[0,0,0],frequency=[0,0,0]
  for(const row of rows){
    const p=predict(net,row.x),y=labels(row)
    for(const k of heads){
      brier[k]+=(p[k]-y[k])**2
      probability[k]+=p[k]
      frequency[k]+=y[k]
    }
  }
  if(n)for(const a of [brier,probability,frequency])for(const k of heads)a[k]/=n
  return {n,brier,probability,frequency}
}

// Solve H step = gradient by Cholesky, using just the lower triangle.
function solve(H,g){
  const n=g.length
  for(let i=0;i<n;i++){
    for(let j=0;j<=i;j++){
      let t=H[i][j]
      for(let k=0;k<j;k++)t-=H[i][k]*H[j][k]
      H[i][j]=i===j?Math.sqrt(t):t/H[j][j]
    }
    for(let j=0;j<i;j++)g[i]-=H[i][j]*g[j]
    g[i]/=H[i][i]
  }
  for(let i=n-1;i>=0;i--){
    for(let j=i+1;j<n;j++)g[i]-=H[j][i]*g[j]
    g[i]/=H[i][i]
  }
  return g
}
function logistic(X,y,n){
  // One split positive/negative pseudo-observation at the mean keeps the
  // intercept finite even when no leader fell in the training window.
  const ridge=12,hits=y.reduce((a,b)=>a+b,0)
  let w=Array(n).fill(0)
  w[0]=Math.log((hits+.5)/(y.length-hits+.5))
  const loss=(t,b)=>Math.log1p(Math.exp(-Math.abs(t)))+Math.max(0,t)-b*t
  function objective(v){
    let z=loss(v[0],.5)
    for(let j=1;j<n;j++)z+=.5*ridge*v[j]**2
    for(let i=0;i<X.length;i++)z+=loss(dot(v,X[i]),y[i])
    return z
  }
  let best=objective(w)
  for(let iter=0;iter<20;iter++){
    const H=Array.from({length:n},()=>new Float64Array(n))
    const p0=sigmoid(w[0]),g=w.map((t,j)=>j?ridge*t:p0-.5)
    H[0][0]=p0*(1-p0)
    for(let j=1;j<n;j++)H[j][j]=ridge
    for(let i=0;i<X.length;i++){
      const x=X[i],p=sigmoid(dot(w,x)),d=p-y[i],h=p*(1-p)
      for(let j=0;j<n;j++){
        g[j]+=d*x[j]
        const a=h*x[j]
        for(let k=0;k<=j;k++)H[j][k]+=a*x[k]
      }
    }
    const step=solve(H,g)
    if(step.every(v=>Math.abs(v)<1e-7))break
    let improved=false
    for(let f=1;f>=1/4096;f/=2){
      const next=w.map((t,j)=>t-f*step[j]),z=objective(next)
      if(z<best){best=z;w=next;improved=true;break}
    }
    if(!improved)break
  }
  return w
}
export function fit(rows){
  const m=rows.length,n=rows[0]?.x?.length
  if(!m||!Number.isInteger(n)||n<1)throw Error('Need risk observations')
  const raw=rows.map(row=>{
    labels(row)
    if(row.x?.length!==n)throw Error('Inconsistent risk width')
    return input(row.x,n)
  })
  const mean=Array(n).fill(0),scale=Array(n).fill(1)
  for(let j=1;j<n;j++){
    mean[j]=raw.reduce((s,x)=>s+x[j],0)/m
    const variance=raw.reduce((s,x)=>s+(x[j]-mean[j])**2,0)/m
    scale[j]=1/Math.max(.1,Math.sqrt(variance))
  }
  const X=raw.map(x=>features({n,mean,scale},x))
  const w=heads.map(k=>logistic(X,rows.map(row=>row.y[k]),n))
  return {n,mean,scale,w}
}
