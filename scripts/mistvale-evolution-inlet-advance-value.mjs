// All inputs are fields of scan(M,v) at the acting seat's first order.
// Rank value relative to preserving the alarm-based controller.
export function features(x){
  const v=[1,x.war,+(x.limited===1),x.large,x.full,x.secondSeat,x.enemyLeader,
    (x.round-8)/4,Math.min(3,x.wind)/2,+(x.wind===0),x.gem/4,x.points/4,
    x.usStep/3,(x.wind+1-x.usStep)/3,x.us1/3,x.us2/4,x.us3/6,
    x.usRange/4,x.usRaw/150,x.them1/3,x.themStep/3,x.now/3,
    x.own/10,x.health,x.shelter/3,x.unattended,
    (x.us3-x.them3)/6,+(x.usStep<=x.wind+1&&x.us3>=4),
    +(x.us2===0&&x.usStep>x.wind+1),+(x.them1>=2&&x.us1===0)]
  if(!v.every(Number.isFinite))throw TypeError('Missing opportunity input')
  return v.map(t=>Math.max(-2,Math.min(2,t)))
}
export function estimate(w,v){
  if(v.length!==w.length)throw Error('Unknown opportunity schema')
  const z=w.reduce((s,a,k)=>s+a*v[k],0)
  if(!Number.isFinite(z))throw Error('Invalid estimate')
  return z
}
export function choose(model,x){
  if(model.hold)return 'base'
  const v=features(x)
  let best='base',threshold=model.margin
  for(const k of ['together','sprint']){
    if(model.evidence[k]<2)continue
    const score=estimate(model.weights[k],v)
    if(score>threshold){threshold=score;best=k}
  }
  return best
}
