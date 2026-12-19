// At the start of each eligible round observe the CURRENT board. Waiting
// hands control back to the normal planner. No future features are passed
// to this function. Only the offline search may inspect the finished loss.
export const tactics = p => p.players===2?['focus']:['focus','split']
export function state(p){
  if(![2,3,4].includes(p.players)||![6,7].includes(p.round))throw Error('Bad decision point')
  const values=[1,+p.fog,Math.min(p.threats,3)/3,p.visible/(p.players-1),
    (p.army-6)/4,p.range/p.army,(p.eta-2)/3,(p.far-p.eta)/4,
    (p.funds-120)/120,p.hp-1,+p.canWind,(p.gold-20)/20,p.targets-1]
  if(!values.every(Number.isFinite))throw Error('Invalid situation')
  return values.map(x=>Math.max(-1,Math.min(1,x)))
}
export const head=(p,k)=>p.players+'/'+p.round+'/'+k
export const value=(h,x)=>h?h.w.reduce((s,w,i)=>s+w*x[i],0):0
export function tactic(player,p){
  if(!p)return 'base'
  const x=state(p)
  let best='base',advantage=0
  for(const k of tactics(p)){
    const h=player[head(p,k)]
    if(!h||h.n<12)continue
    const delta=value(h,x)-(.025+.25/Math.sqrt(h.n))
    if(delta>advantage){advantage=delta;best=k}
  }
  return best
}
// A fresh closure for each match. Never attack twice or condition the
// second decision on the counterfactual trajectory after an early attack.
export function governor(player){
  let spent=false
  return p=>{
    if(spent||!p||![6,7].includes(p.round))return 'base'
    const choice=tactic(player,p)
    spent=choice!=='base'
    return choice
  }
}
