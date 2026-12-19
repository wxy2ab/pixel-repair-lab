// A compact public policy. No seat identifiers, history rows, results or
// branch observations are needed when a new player chooses an action.
export const arms=['guild-picket','line-picket','line-release','guild-release']
export const fixed=['guild-picket','line-release']
export const pairs=[fixed,...arms.flatMap((a,j)=>arms.slice(j+1).map(b=>[a,b]))
  .filter(([a,b])=>a!==fixed[0]||b!==fixed[1])]
export const methods=['town','public','guarded']
const clamp=x=>Math.max(-1,Math.min(1,x))
export function features(x,kind){
  if(!methods.includes(kind)||![3,4].includes(x.players)||![3,4].includes(x.size)||
    !['all','partial','off'].includes(x.fog)||typeof x.limited!=='boolean'||x.round!==(x.limited?5:4))
    throw Error('Invalid public decision window')
  if(kind==='town')return [1]
  const v=[1,x.players===4?1:-1,x.size===4?1:-1,x.richness-2,+(x.fog==='off'),+(x.fog==='all'),
    (x.army-8)/3,(x.guards*3-x.near)/6,(x.ranged-4)/4,(x.gold-20)/20,(x.income-13)/6,(x.slots-3)/3,
    x.short/3,(x.seen-12)/18,(x.nearest-25)/15]
  if(!v.every(Number.isFinite))throw Error('Missing public decision signal')
  return v.map(clamp)
}
function value(w,v){
  if(w.length!==v.length)throw Error('Invalid deployment weights')
  const score=w.reduce((s,b,j)=>s+b*v[j],0)
  if(!Number.isFinite(score))throw Error('Non-finite deployment score')
  return score
}
export function decide(model,x){
  const v=features(x,model.kind),h=model[x.limited?'limited':'open']
  if(!h)return {live:'base',pair:fixed.slice()}
  const gain=h.w.map((w,j)=>value(w,v)-h.penalty[j])
  let best=-1
  for(const j of arms.keys())if(gain[j]>(best<0?0:gain[best]))best=j
  let second=0
  for(const j of pairs.keys())if(gain[j+arms.length]>gain[second+arms.length])second=j
  const pair=pairs[second].slice().sort((a,b)=>gain[arms.indexOf(b)]-gain[arms.indexOf(a)])
  return {live:best<0?'base':arms[best],pair}
}
