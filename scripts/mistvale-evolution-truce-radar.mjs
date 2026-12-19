// Estimate danger and eventual victory separately. Training only consumes
// prior completed batches, not earlier turns of an evaluated map.
const clip=x=>Math.max(-1,Math.min(1,x))
export function signals(p,board=true){
  const open=+(p.town===0),t=p.round
  const age=[(t-7)/6,(t-16)/10,Math.max(0,1-Math.abs(t-8)/3)].map(clip)
  const x=[1,open,+(p.town===1),p.players-3,...age,...age.map(v=>v*open)]
  if(board){
    const vision=p.fronts/(p.players-1),near=+(p.direct>0)
    x.push(+p.fog,p.hp-1,p.evade/45,p.army/12,p.near/4,p.cover/2,p.heal,
      p.enemies/10,vision,p.offensive,near,p.direct/4,(10-p.min)/10,p.approach/5,p.pressure,
      p.eta/6,+p.urgent,+p.firing,p.gold/40,p.potion,p.stock,p.points/4,+p.defend,
      p.change.intent,+p.change.redirect,p.change.roles/4,p.change.partners/4,
      open*vision,open*near,open*p.stock,open*p.cover/2)
  }
  if(!x.every(Number.isFinite))throw Error('Invalid observation')
  return x.map(clip)
}
export function predict(w,x){
  if(w.length!==x.length)throw Error('Signal width changed')
  let s=0
  for(let i=0;i<w.length;i++)s+=w[i]*x[i]
  if(!Number.isFinite(s))throw Error('Non-finite score')
  return 1/(1+Math.exp(-s))
}
// Newton iterations on regularized Bernoulli log loss. Positive diagonal
// regularization gives a positive definite Hessian, including on small sets.
export function fit(rows,target){
  if(!rows.length)throw Error('Missing history')
  const n=rows[0].x.length,w=Array(n).fill(0)
  for(let step=0;step<10;step++){
    const a=w.map((v,j)=>w.map((_,i)=>Number(i===j)*(i?5:.25)))
    const b=w.map((v,i)=>-v*a[i][i])
    for(const r of rows){
      const {x}=r,y=r[target]
      if(typeof y!=='boolean')throw Error('Invalid training label')
      const p=predict(w,x),h=p*(1-p)
      for(let i=0;i<n;i++){
        b[i]+=(+y-p)*x[i]
        const z=h*x[i],line=a[i]
        if(z)for(let j=0;j<=i;j++)line[j]+=z*x[j]
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<i;j++)a[j][i]=a[i][j]
    for(let i=0;i<n;i++){
      if(!(a[i][i]>0))throw Error('Degenerate training matrix')
      for(let j=i+1;j<n;j++){
        const scale=a[j][i]/a[i][i]
        for(let k=i;k<n;k++)a[j][k]-=scale*a[i][k]
        b[j]-=scale*b[i]
      }
    }
    for(let i=n-1;i>=0;i--){
      for(let j=i+1;j<n;j++)b[i]-=b[j]*a[i][j]
      b[i]/=a[i][i]
      w[i]+=b[i]
    }
    if(Math.max(...b.map(Math.abs))<1e-6)break
  }
  return w
}
export function learner(rows){
  const full=rows.map(({p,attack,win})=>({x:signals(p),attack,win}))
  const clock=rows.map(({p,attack,win})=>({x:signals(p,false),attack,win}))
  return {attack:fit(full,'attack'),win:fit(full,'win'),schedule:fit(clock,'attack'),outlook:fit(clock,'win')}
}
export function forecast(model,p){
  const x=signals(p),age=signals(p,false)
  return {danger:predict(model.attack,x),victory:predict(model.win,x),
    schedule:predict(model.schedule,age),outlook:predict(model.outlook,age)}
}
