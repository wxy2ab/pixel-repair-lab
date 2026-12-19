// Estimate whether leaving the current V13.12 turn intact will kill
// the visible target. This is not the outcome of forcing those shots.
export function features(x,step,kind,keys){
  const p=x.topProb
  const v=[1,p,Math.log((p+.045)/(1.045-p))]
  if(kind!=='rate'){
    const open=1-x.limited
    v.push(x.topRatio,x.topShots,Math.min(2,x.topLoss),x.topFirst/x.topHp,
      x.topDistance,x.topShield,x.topMove,x.topRefresh,x.ownLeaderUsing,x.ownLeaderThreat,
      x.own_ready/(1+x.own_count),open,Math.log1p(x.gold),x.orders,Math.log1p(step),+(step>0),
      x.topRatio*open,Math.log1p(step)*open,Math.log1p(x.gold)*open,x.own_ranged/(1+x.own_count),x.foe_count/(1+x.own_count))
  }
  if(kind==='full')for(const k of keys)v.push(x[k])
  if(!v.every(Number.isFinite))throw Error('Bad public opportunity')
  return v
}
export function normalize(v,mean,scale){
  if(v.length!==mean.length||scale.length!==v.length)throw Error('Opportunity layout mismatch')
  return v.map((a,j)=>j?Math.max(-3,Math.min(3,(a-mean[j])*scale[j])):1)
}
export function predict(head,x,step){
  const v=normalize(features(x,step,head.kind,head.keys),head.mean,head.scale)
  const z=v.reduce((s,a,j)=>s+head.weights[j]*a,0)
  return 1/(1+Math.exp(-z))
}
