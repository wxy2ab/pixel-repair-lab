import {outputs,forward} from './mistvale-evolution-inlet-lance-merlin-net.mjs'
const width=24,size=outputs.length
const seed=initial=>{
  let s=initial>>>0
  return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
}
const sum=(a,f)=>a.reduce((s,t,i)=>s+f(t,i),0)
const list=f=>Array.from({length:size},(_,i)=>f(i))
function validate(row,n){
  if(row.x.length!==n||row.x[0]!==1||!row.x.every(Number.isFinite)||row.y.length!==size||
    !row.y.every(t=>t===0||t===1))throw Error('Malformed move')
}
function build(rows,n,h,rand){
  const w=Array.from({length:n*h+size*(h+1)},()=>(rand()*2-1)*Math.sqrt(3/n))
  for(let k=0;k<size;k++){
    const hits=sum(rows,t=>t.y[k])
    w[n*h+k*(h+1)]=Math.log((hits+1)/(rows.length-hits+1))
  }
  return {n,h,w}
}
// Shuffle complete train rows only, with deterministic Adam minibatches.
export function fit(rows,cal,epochs=10,h=width){
  if(!rows.length||!cal.length)throw Error('Need training and calibration')
  const n=rows[0].x.length,rand=seed(72833)
  for(const group of [rows,cal])for(const row of group)validate(row,n)
  const net=build(rows,n,h,rand),{w}=net
  const z=new Float64Array(h),dz=new Float64Array(h),out=new Float64Array(size)
  const g=new Float64Array(w.length),m=new Float64Array(w.length),v=new Float64Array(w.length)
  const ix=rows.map((_,i)=>i),curve=[]
  let step=0,loss=Infinity,best
  for(let epoch=0;epoch<epochs;epoch++){
    for(let j=ix.length-1;j>0;j--){
      const i=Math.floor(rand()*(j+1)),tmp=ix[j]
      ix[j]=ix[i];ix[i]=tmp
    }
    const batch=96
    for(let from=0;from<ix.length;from+=batch){
      g.fill(0)
      const to=Math.min(from+batch,ix.length)
      for(let j=from;j<to;j++){
        const {x,y}=rows[ix[j]]
        forward(net,x,z,out);dz.fill(0)
        let p=n*h
        for(let k=0;k<size;k++){
          const err=out[k]-y[k]
          g[p++]+=err
          for(let i=0;i<h;i++){
            dz[i]+=err*w[p]
            g[p++]+=err*z[i]
          }
        }
        p=0
        for(let i=0;i<h;i++){
          const grad=dz[i]*(z[i]<0?.08:1)
          for(let k=0;k<n;k++)g[p++]+=grad*x[k]
        }
      }
      step++
      const lr=.004*Math.sqrt(1-.999**step)/(1-.9**step)
      for(let p=0;p<w.length;p++){
        const d=g[p]/(to-from)+.0003*w[p]
        m[p]=.9*m[p]+.1*d;v[p]=.999*v[p]+.001*d*d
        w[p]-=lr*m[p]/(Math.sqrt(v[p])+1e-8)
      }
    }
    const err=sum(cal,t=>{
      forward(net,t.x,z,out)
      return sum(t.y,(y,k)=>(y-out[k])**2)
    })/(cal.length*size)
    if(!Number.isFinite(err))throw Error('Training diverged')
    curve.push(err)
    if(err<loss){loss=err;best={n,h,w:w.slice(),epoch:epoch+1}}
  }
  return {net:best,curve}
}
// Reference buckets are trained only on the same earlier maps.
function bin(row){
  return +row.rule+2*row.near+4*Number(row.x[58]>0)+8*Number(row.x[18]<.6)+16*Number(!row.x[9])
}
export function reference(rows){
  function rates(xs,prior){
    return list(k=>(sum(xs,t=>t.y[k])+12*(prior?.[k]??.5))/(xs.length+12))
  }
  const pool=rates(rows),groups=Map.groupBy(rows,bin)
  return {pool,groups:Object.fromEntries([...groups].map(([k,x])=>[k,rates(x,pool)]))}
}
export function evaluate(net,ref,rows){
  const sums=list(()=>({positives:0,constant:0,range:0,network:0,missed:0,probability:0}))
  const z=new Float64Array(net.h),out=new Float64Array(size)
  for(const t of rows){
    const group=ref.groups[bin(t)]??ref.pool
    forward(net,t.x,z,out)
    for(let k=0;k<size;k++){
      const y=t.y[k],r=sums[k]
      r.positives+=y
      r.constant+=(y-ref.pool[k])**2;r.range+=(y-group[k])**2;r.network+=(y-out[k])**2
      r.probability+=out[k]
      if(!t.near)r.missed+=y
    }
  }
  return {moves:rows.length,heads:Object.fromEntries(outputs.map((k,i)=>[k,sums[i]]))}
}
export function summary(reports){
  const moves=sum(reports,t=>t.moves)
  const table=Object.fromEntries(outputs.map(k=>{
    const total=f=>sum(reports,t=>t.heads[k][f])
    const mean=f=>+(total(f)/Math.max(1,moves)).toFixed(6)
    return [k,{positives:total('positives'),missed:total('missed'),frequency:mean('positives'),probability:mean('probability'),
      constant:mean('constant'),range:mean('range'),network:mean('network')}]
  }))
  return {moves,table}
}
