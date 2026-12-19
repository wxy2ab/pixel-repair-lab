// Train on complete seat panels. Direct paired differences and conditional
// rescue / reversal estimates use separate sufficient statistics.
import assert from 'node:assert/strict'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {features,vector,decide,variants} from './mistvale-evolution-inlet-lance-breakwater-joint.mjs'
const entries=(list,f)=>Object.fromEntries(list.map(k=>[k,f(k)]))
function normalization(rows){
  const mean=rows[0].map((_,j)=>rows.reduce((s,x)=>s+x[j],0)/rows.length)
  const scale=mean.map((m,j)=>1/Math.max(1e-5,Math.sqrt(rows.reduce((s,x)=>s+(x[j]-m)**2,0)/rows.length)))
  return {mean,scale}
}
// Fit all targets in a group with one Cholesky factorization.
export function ridge(rows,labels,n){
  const zeros=()=>Array(n).fill(0),A=zeros().map((_,i)=>zeros().map((_,j)=>i===j?(i===0?3:n*2):0))
  const out=entries(labels,zeros)
  for(const {z,w,y} of rows){
    for(let i=0;i<n;i++){
      const f=z[i]*w
      for(let j=0;j<=i;j++)A[i][j]+=f*z[j]
      for(const k of labels)out[k][i]+=f*y[k]
    }
  }
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
    let v=A[i][j]
    for(let k=0;k<j;k++)v-=A[i][k]*A[j][k]
    A[i][j]=j===i?Math.sqrt(v):v/A[j][j]
  }
  for(const b of Object.values(out)){
    for(let i=0;i<n;i++){
      let v=b[i]
      for(let j=0;j<i;j++)v-=A[i][j]*b[j]
      b[i]=v/A[i][i]
    }
    for(let i=n-1;i>=0;i--){
      let v=b[i]
      for(let j=i+1;j<n;j++)v-=A[j][i]*b[j]
      b[i]=v/A[i][i]
    }
    assert.ok(b.every(Number.isFinite))
  }
  return out
}
export function fit(all){
  const data=all.filter(t=>t.x&&t.x.round>5&&t.view?.now&&t.view?.x)
  assert.ok(data.length)
  const xb=data.map(({view,x})=>features(view,x))
  function build(k){
    const stats=normalization(xb.map(t=>t[k])),n=stats.mean.length+1
    const rows=data.map(({ys,x},i)=>{
      const b=ys.base
      for(const a of ['base',...arms])assert.ok(typeof ys[a]?.win==='boolean'&&typeof ys[a]?.timeout==='boolean')
      const direct=entries(arms,a=>+ys[a].win- +b.win-.12*(+ys[a].timeout- +b.timeout))
      const z=vector(stats,xb[i][k])
      return {z,w:3/x.players,y:{...direct,parent:+b.win},b,ys}
    })
    const {parent,...direct}=ridge(rows,[...arms,'parent'],n)
    const w={parent,direct}
    if(k==='full')for(const key of ['rescue','loss','polish']){
      const slice=rows.filter(t=>t.b.win===(key!=='rescue')).map(({ys,b,z,w})=>
        ({z,w,y:entries(arms,a=>key==='polish'?+better(b,ys[a]):key==='rescue'?+ys[a].win:+!ys[a].win)}))
      w[key]=ridge(slice,arms,n)
    }
    return {...stats,w}
  }
  return {local:build('local'),full:build('full')}
}
export function predict(model,{view,x,parent,seat,i}){
  const active=!!(parent==='base'&&x&&x.round>5&&view?.now&&view?.x)
  const q=active?decide(model,view,x):null
  const routes=q?.routes??entries(variants,()=>parent)
  return {i,seat,active,routes,search:q?.search??null}
}
export function score(rows,plans){
  assert.equal(rows.length,plans.length)
  const play=entries(variants,()=>({win:0,rescue:0,lost:0,timeout:0,switched:0}))
  const retry=entries(['first','live','trained'],()=>({rescue:0,polish:0,actions:0}))
  let eligible=0
  for(const [j,r] of rows.entries()){
    const q=plans[j],b=r.ys[r.parent]
    assert.deepEqual([r.i,r.seat],[q.i,q.seat])
    for(const k of variants){
      const a=q.routes[k],y=r.ys[a],s=play[k]
      s.win+=+y.win;s.rescue+=+(!b.win&&y.win);s.lost+=+(b.win&&!y.win)
      s.timeout+=+y.timeout;s.switched+=+(a!==r.parent)
    }
    if(q.active){
      eligible++
      const orders={first:'focus',live:q.search.live,trained:b.win?q.search.polish:q.search.rescue}
      for(const [k,a] of Object.entries(orders)){
        const y=r.ys[a],s=retry[k]
        s.rescue+=+(!b.win&&y.win);s.polish+=+(b.win&&better(b,y));s.actions+=y.actions
      }
    }
  }
  return {n:rows.length,eligible,play,retry}
}
export function select(play){
  let pick='keep',best=0
  for(const [k,s] of Object.entries(play)){
    const v=s.rescue-s.lost-.12*(s.timeout-play.keep.timeout)-.35*Math.sqrt(s.rescue+s.lost)
    if(v>best){best=v;pick=k}
  }
  return pick
}
