// A paired response model. In live play there is no second attempt.
// A failed training rollout instead changes the ranking of the next one.
export function factors(x){
  const clip=v=>Math.min(1,Math.max(-1,v))
  const p=x.players-3,f=x.fog*2-1,c=x.city*2-1
  const gap=clip((x.gap-20)/20),army=clip((x.army-8)/6)
  const vector=[1,p,p*p,f,c,c*f,p*c,p*f,clip(x.scale-3),clip(x.rich-2),
    clip((x.cash-70)/70),clip((x.gem+x.crystal-8)/8),clip((x.metal-5)/5),
    clip((x.buildings-2)/3),army,clip((x.foes-10)/10),gap,clip((x.ready-3)/3),
    clip((x.corner-4)/4),clip((x.front-2)/3),clip(x.healers-1),clip((x.bows-2)/3),
    clip((x.evasion-24)/16),clip(x.guards-1),clip((x.support-4)/4)]
  if(!vector.every(Number.isFinite))throw Error('Invalid public deployment features')
  return vector
}
export function ranking(weights,x){
  const v=factors(x)
  return Object.entries(weights).map(([mode,w])=>{
    if(w.length!==v.length)throw Error('Invalid deployment model')
    return {mode,value:v.reduce((s,t,i)=>s+t*w[i],0)}
  }).sort((a,b)=>b.value-a.value)
}
export function chooseLive(model,x){
  const first=ranking(model.live,x)[0]
  return first.value>model.margin?first.mode:'keep'
}
export function chooseRetry(model,x,failed){
  const weights=failed?model.retry[failed]:model.first
  return ranking(weights,x)[0].mode
}
