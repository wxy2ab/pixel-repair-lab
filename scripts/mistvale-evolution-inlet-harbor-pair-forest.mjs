// Multi-output least-squares boosting with shared symmetric splits. Fit
// one sample per physical seat, with all its counterfactuals in one row.
// The predictor only needs the numerical thresholds and fitted leaf values.
const compact=v=>Math.round(v*1e6)/1e6
const sum=a=>a.reduce((v,t)=>v+t,0)
function columns(rows){
  return rows[0].x.map((_,index)=>{
    const xs=rows.map(t=>t.x[index]),s=xs.slice().sort((a,b)=>a-b)
    const values=new Set(s)
    if(values.size===1)return null
    const b=new Set()
    if(values.size<=17)for(const v of values)b.add(v)
    else for(let j=0;j<=16;j++)b.add(s[Math.floor(j*(s.length-1)/16)])
    const thresholds=Array.from(b).slice(0,-1)
    const bins=Uint8Array.from(xs,x=>{
      let i=0
      while(i<thresholds.length&&x>thresholds[i])i++
      return i
    })
    return {index,bins,thresholds}
  }).filter(Boolean)
}
export function boost(rows,{rounds=42,depth=3,seed=73,step=.12,prior=8}={}){
  if(!rows.length||!Number.isSafeInteger(depth)||depth<1||depth>5)throw Error('Invalid training set')
  const n=rows.length,nx=rows[0].x.length,k=rows[0].y.length
  if(!k||!nx||!rows.every(t=>t.x.length===nx&&t.y.length===k&&
    t.x.every(Number.isFinite)&&t.y.every(Number.isFinite)&&t.w>0&&Number.isFinite(t.w)))throw Error('Invalid training example')
  const cols=columns(rows),weight=Float64Array.from(rows,t=>t.w),mass=sum(weight)
  const bias=Array.from({length:k},(_,j)=>compact(rows.reduce((v,t)=>v+t.w*t.y[j],0)/mass))
  const err=Float64Array.from(rows.flatMap(t=>t.y.map((y,j)=>y-bias[j])))
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const path=new Uint8Array(n),m=1<<depth,trees=[]
  const count=new Float64Array(m*17),hist=new Float64Array(m*17*k)
  const size=new Float64Array(m),value=new Float64Array(m*k)
  const min=Math.max(3,Math.min(16,Math.sqrt(n)*.44))
  for(let iteration=0;iteration<rounds;iteration++){
    path.fill(0)
    const splits=[]
    for(let d=0;d<=depth;d++){
      size.fill(0);value.fill(0)
      for(let i=0,z=0;i<n;i++){
        const p=path[i],w=weight[i]
        size[p]+=w
        for(let h=p*k;h<(p+1)*k;h++)value[h]+=w*err[z++]
      }
      if(d===depth)break
      let best=0,chosen,idx
      for(const col of cols){
        if(random()>(col.index<28 ? .78 : Math.min(.72,38/cols.length)))continue
        const {bins,thresholds}=col,width=thresholds.length+1
        count.fill(0);hist.fill(0)
        for(let i=0,z=0;i<n;i++){
          const p=path[i]*width+bins[i],w=weight[i]
          count[p]+=w
          for(let h=p*k;h<(p+1)*k;h++)hist[h]+=err[z++]*w
        }
        for(let c=0;c<width-1;c++){
          let score=0,valid=false
          for(let p=0;p<(1<<d);p++){
            const a=p*width+c
            if(c){
              count[a]+=count[a-1]
              for(let h=a*k;h<(a+1)*k;h++)hist[h]+=hist[h-k]
            }
            const l=count[a],r=size[p]-l
            if(l<min||r<min)continue
            valid=true
            for(let h=0;h<k;h++){
              const all=value[p*k+h],left=hist[a*k+h],right=all-left
              score+=left*left/(l+prior)+right*right/(r+prior)-all*all/(size[p]+prior)
            }
          }
          if(valid&&score>best){best=score;chosen=col;idx=c}
        }
      }
      if(!chosen)break
      splits.push([chosen.index,chosen.thresholds[idx]])
      for(let i=0;i<n;i++)path[i]=2*path[i]+Number(chosen.bins[i]>idx)
    }
    if(!splits.length)break
    const values=Array.from(value.slice(0,k*(1<<splits.length)),(v,h)=>compact(step*v/(size[Math.floor(h/k)]+prior)))
    for(let i=0,z=0;i<n;i++)for(let a=path[i]*k;a<(path[i]+1)*k;a++)err[z++]-=values[a]
    trees.push({splits,values})
  }
  return {nx,bias,trees}
}
