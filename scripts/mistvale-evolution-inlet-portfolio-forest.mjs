// Regression forest with map-level honesty. Thresholds use only the
// structure half. Terminal frequencies, including their shrinkage
// priors, use only the estimation half.
import assert from 'node:assert/strict'
function random(seed){
  let state=seed>>>0
  return n=>{
    state^=state<<13;state^=state>>>17;state^=state<<5
    return Math.floor(n*(state>>>0)/4294967296)
  }
}
export function partition(groups,draw){
  assert.ok(groups.length>=2)
  const order=groups.slice()
  for(let j=order.length-1;j>0;j--){
    const k=draw(j+1),item=order[j]
    order[j]=order[k];order[k]=item
  }
  const cut=Math.ceil(order.length/2)
  return [order.slice(0,cut).flat(),order.slice(cut).flat()]
}
function summary(rows,m){
  let weight=0
  const sum=new Float64Array(m)
  for(const {y,w} of rows){
    weight+=w
    for(let j=0;j<m;j++)sum[j]+=w*y[j]
  }
  return {sum,weight}
}
export function forest(rows,{trees=48,depth=4,min=14,strength=24,seed=840175,targets}={}){
  assert.ok(rows.length>0&&Number.isInteger(trees)&&trees>0&&seed>0)
  const width=rows[0].v.length,outputs=rows[0].y.length
  const m=targets??outputs
  assert.ok(m>0&&m<=outputs&&width>0)
  for(const t of rows){
    assert.ok(t.v.length===width&&t.y.length===outputs&&t.w>0&&Number.isFinite(t.w))
    assert.ok(t.v.every(Number.isFinite)&&t.y.every(Number.isFinite)&&Number.isSafeInteger(t.i))
  }
  const groups=Array.from(Map.groupBy(rows,t=>t.i).values())
  const draw=random(seed)
  function grow(sample,labels,d,prior){
    const evidence=summary(labels,outputs)
    const count=prior?strength:0
    const anchor=Array.from(evidence.sum,(v,j)=>(v+count*(prior?.[j]??0))/(evidence.weight+count))
    const leaf=()=>({y:anchor.map(x=>Number(x.toFixed(7)))})
    if(d===depth||sample.length<2*min||!labels.length)return leaf()
    const all=summary(sample,m)
    const left=new Float64Array(m)
    let best=0,col,cut
    for(let q=0;q<36;q++){
      const k=draw(width)
      const a=sample[draw(sample.length)].v[k],b=sample[draw(sample.length)].v[k]
      if(a===b)continue
      const bound=(a+b)/2
      let mass=0
      left.fill(0)
      for(const t of sample)if(t.v[k]<=bound){
        mass+=t.w
        for(let j=0;j<m;j++)left[j]+=t.w*t.y[j]
      }
      const other=all.weight-mass
      if(Math.min(mass,other)<min)continue
      let score=0
      for(let j=0;j<m;j++){
        const gap=left[j]/mass-(all.sum[j]-left[j])/other
        score+=gap*gap
      }
      score*=mass*other/all.weight
      if(score>best){best=score;col=k;cut=bound}
    }
    if(!best)return leaf()
    const split=rs=>{
      const a=[],b=[]
      for(const t of rs)(t.v[col]<=cut?a:b).push(t)
      return [a,b]
    }
    const [a,b]=split(sample),[u,v]=split(labels)
    return [col,cut,grow(a,u,d+1,anchor),grow(b,v,d+1,anchor)]
  }
  return {width,outputs,trees:Array.from({length:trees},()=>{
    const [sample,labels]=partition(groups,draw)
    return grow(sample,labels,0,null)
  })}
}
