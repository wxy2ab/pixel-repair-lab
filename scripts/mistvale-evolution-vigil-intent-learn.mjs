// Fixed-depth logistic gradient boosting. Trees see the first two map
// cohorts only. The next cohort calibrates scores and a decision cut.
import {sigmoid,raw} from './mistvale-evolution-vigil-intent-signal.mjs'

const sum=(xs,f)=>xs.reduce((n,t)=>n+f(t),0)
const logit=p=>Math.log(p/(1-p))
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const score=(g,h)=>g*g/(h+3)
const moving=new Set(['prev','ownMissing','ownHurt','hpLoss','netLordLoss','ownMotion','tracked',
  'incoming','approachingSides','mostProgress','closingNear','hostileAdvance','hostileHurt',
  'newlySeen','newClose','noLongerSeen'])

export function bin(samples,history){
  const keys=Object.keys(samples[0].x).filter(k=>history||!moving.has(k))
  const layout=[]
  for(const key of keys){
    const values=samples.map(t=>t.x[key]).sort((a,b)=>a-b)
    const distinct=[...new Set(values)]
    if(distinct.length===1)continue
    const cuts=distinct.length<=32?distinct.slice(0,-1):[...new Set(
      Array.from({length:31},(_,j)=>values[Math.floor((j+1)*values.length/32)])
    )].filter(v=>v<values.at(-1))
    if(!cuts.length)continue
    const ids=Uint8Array.from(samples,t=>{
      let j=0
      while(j<cuts.length&&t.x[key]>cuts[j])j++
      return j
    })
    layout.push({key,cuts,ids})
  }
  return layout
}
function grow(rows,layout,g,h,depth){
  let G=0,H=0
  for(const j of rows){G+=g[j];H+=h[j]}
  const leaf=.105*clamp(G/(H+3),-2,2)
  if(!depth||rows.length<44)return leaf
  const dg=new Float64Array(32),dh=new Float64Array(32),count=new Uint32Array(32)
  let best=score(G,H)+.5,pick
  for(const col of layout){
    dg.fill(0)
    dh.fill(0)
    count.fill(0)
    const ids=col.ids
    for(let p=0;p<rows.length;p++){
      const j=rows[p],k=ids[j]
      dg[k]+=g[j];dh[k]+=h[j];count[k]++
    }
    let a=0,b=0,c=0
    for(let k=0;k<col.cuts.length;k++){
      a+=dg[k];b+=dh[k];c+=count[k]
      if(c<22||c>rows.length-22)continue
      const gain=score(a,b)+score(G-a,H-b)
      if(gain>best){best=gain;pick={col,k}}
    }
  }
  if(!pick)return leaf
  const {col,k}=pick,left=[],right=[]
  for(const j of rows)(col.ids[j]<=k?left:right).push(j)
  return [col.key,col.cuts[k],grow(left,layout,g,h,depth-1),grow(right,layout,g,h,depth-1)]
}
export function learn(samples,label,layout){
  const n=samples.length,trees=[],y=Float64Array.from(samples,t=>t.y[label])
  const base=logit((sum(samples,t=>t.y[label])+.5)/(n+1))
  const logits=new Float64Array(n).fill(base),rows=Array.from({length:n},(_,i)=>i)
  const g=new Float64Array(n),h=new Float64Array(n)
  for(let iter=0;iter<64;iter++){
    for(let j=0;j<n;j++){
      const p=sigmoid(logits[j])
      g[j]=y[j]-p
      h[j]=p*(1-p)
    }
    const tree=grow(rows,layout,g,h,2)
    trees.push(tree)
    const model={base:0,trees:[tree]}
    for(let j=0;j<n;j++)logits[j]+=raw(model,samples[j].x)
  }
  return {base,trees}
}

// Ridge-stabilized monotone sigmoid calibration, also used on the
// single-variable baselines. A constant score falls back to prevalence.
export function calibrate(samples){
  const n=samples.length,avg=sum(samples,t=>t.z)/n
  const sd=Math.sqrt(sum(samples,t=>(t.z-avg)**2)/n)||1
  const centered=samples.map(t=>({y:t.y,z:(t.z-avg)/sd}))
  let a=0,b=logit((sum(samples,t=>t.y)+.5)/(n+1))
  for(let i=0;i<30;i++){
    let ga=-a,gb=0,aa=1,ab=0,bb=.01
    for(const {z,y} of centered){
      const p=sigmoid(a*z+b),h=p*(1-p)
      ga+=(y-p)*z;gb+=y-p
      aa+=h*z*z;bb+=h;ab+=h*z
    }
    const det=aa*bb-ab*ab
    const da=clamp((ga*bb-gb*ab)/det,-1,1),db=clamp((gb*aa-ga*ab)/det,-1,1)
    if(a+da<0){a=0;b=logit((sum(samples,t=>t.y)+.5)/(n+1));break}
    a+=da;b+=db
    if(Math.abs(da)+Math.abs(db)<1e-8)break
  }
  return {a:a/sd,b:b-a*avg/sd}
}
export function chooseCut(samples){
  const ordered=samples.toSorted((a,b)=>b.p-a.p)
  const positives=sum(ordered,t=>t.y)
  let count=0,hits=0,cut=1,best=0
  while(count<ordered.length){
    const level=ordered[count].p
    do{hits+=ordered[count++].y}while(ordered[count]?.p===level)
    const f1=2*hits/(positives+count)
    if(f1>best){best=f1;cut=level}
  }
  return cut
}
export function measure(samples,cut){
  const tp=sum(samples,t=>+(t.p>=cut&&t.y))
  const fp=sum(samples,t=>+(t.p>=cut&&!t.y))
  const n=samples.length,positives=sum(samples,t=>t.y)
  const bins=Array.from({length:10},()=>({n:0,actual:0,predicted:0}))
  let brier=0,logLoss=0
  for(const {p,y} of samples){
    const b=bins[Math.min(9,Math.floor(p*10))]
    b.n++;b.actual+=y;b.predicted+=p
    brier+=(p-y)**2
    logLoss-=Math.log(Math.max(1e-12,y?p:1-p))
  }
  const ordered=samples.toSorted((a,b)=>b.p-a.p)
  let seen=0,found=0,ap=0,auc=0
  while(seen<n){
    const p=ordered[seen].p,start=found,prev=seen
    do{found+=ordered[seen++].y}while(ordered[seen]?.p===p)
    const hits=found-start,misses=seen-prev-hits
    ap+=hits*found/seen
    auc+=misses*(found+start)*.5
  }
  return {n,positives,baseRate:positives/n,cut,tp,fp,fn:positives-tp,tn:n-positives-fp,
    recall:tp/Math.max(1,positives),precision:tp/Math.max(1,tp+fp),fpr:fp/Math.max(1,n-positives),
    f1:2*tp/Math.max(1,positives+tp+fp),ap:ap/Math.max(1,positives),
    auc:auc/Math.max(1,positives*(n-positives)),brier:brier/n,logLoss:logLoss/n,
    ece:sum(bins,t=>Math.abs(t.predicted-t.actual))/n,bins}
}

// Paired resampling by terrain, preserving all seats and repeated turns.
export function paired(a,b){
  const groups=new Map()
  if(a.length!==b.length)throw Error('Unmatched predictions')
  for(let k=0;k<a.length;k++){
    const x=a[k],y=b[k]
    if(x.id!==y.id||x.y!==y.y||x.terrain!==y.terrain)throw Error('Wrong map or cycle')
    if(!groups.has(x.terrain))groups.set(x.terrain,{n:0,sum:0})
    const group=groups.get(x.terrain)
    group.n++
    group.sum+=(x.p-x.y)**2-(y.p-y.y)**2
  }
  const maps=[...groups.values()]
  let seed=0x18ade5
  const draws=[]
  for(let i=0;i<1000;i++){
    let n=0,value=0
    for(let j=0;j<maps.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const obs=maps[Math.floor(seed/4294967296*maps.length)]
      n+=obs.n
      value+=obs.sum
    }
    draws.push(value/n)
  }
  draws.sort((x,y)=>x-y)
  return {maps:maps.length,difference:sum(maps,t=>t.sum)/a.length,p025:draws[24],p975:draws[974]}
}
