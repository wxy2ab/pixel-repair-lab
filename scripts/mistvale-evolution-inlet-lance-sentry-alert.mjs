// Risk of an opponent directing the first attack at our leader in the
// next enemy turn. Treat a refill as possible, never as observed inventory.
export function factors(s,r,k,prev){
  const near=Math.min(4,s.nearby)/3,t=Math.min(3,s.threat)/2
  const guards=Math.min(4,s.escort)/3,weak=+(s.escort<2),open=+(s.escort===0)
  const advance=Math.min(3,s.forward)/2,reach=Math.min(3,s.race)/2
  const wave=near-Math.min(4,prev?.nearby??0)/3
  return [1,k,Math.min(2,r/8),+(r>=4),+(r>=6),+(r>=8),s.leaderSeen,
    Math.min(2,s.visible/6),Math.min(2,s.army/8),guards,weak,open,
    Math.min(2,s.frontline/2),Math.min(2,s.heal/2),Math.min(2,s.cluster/6),
    t,+(s.threat>=1),+(s.threat>=2),near,+(s.nearby>=1),+(s.nearby>=2),
    +(s.range>0),advance,reach,Math.min(2,s.crowd/6),Math.min(2,s.moving/6),
    Math.min(2,(s.distance??24)/12),wave,+(wave>0),t*guards,t*advance,
    near*weak,near*advance,near*k,weak*k,+(s.threat===0&&s.nearby>=2),
    +((prev?.escort??0)>s.escort),+(s.threat===0&&s.escort<2&&r>=4)]
}
const dot=(a,b)=>a.reduce((n,t,i)=>n+t*b[i],0)
export const predict=(weights,x)=>1/(1+Math.exp(-dot(weights,x)))
export function fit(rows){
  const weights=rows[0].x.map(()=>0)
  weights[0]=-2.5
  for(let epoch=0;epoch<350;epoch++){
    const delta=weights.map((v,i)=>i?-.003*v:0)
    for(const {x,y} of rows){
      const error=(y-predict(weights,x))/rows.length
      for(let j=0;j<x.length;j++)delta[j]+=error*x[j]
    }
    for(let i=0;i<weights.length;i++)weights[i]+=1.3*delta[i]
  }
  if(!weights.every(Number.isFinite))throw Error('Nonfinite alert weights')
  return weights
}
