// Inputs come from a finished anchor game. The candidate result is
// deliberately absent. This module is for offline search, not live play.
const bounded=v=>Math.max(-1,Math.min(1,v))
export function describe(seat,q){
  const {players,base,frames}=seat
  const f=frames.find(t=>t.p.round===q.round)?.p
  const last=frames.at(-1)?.p
  if(!f||!last)throw Error('No public observation at the proposed turn')
  const age=last.round-f.round
  return [1,players-3,+!f.town,+f.fog,(age-5)/10,(f.round-7)/10,
    f.hp-.6,(f.evade-30)/20,(f.army-7)/6,f.cover/2,f.heal,(f.gold-20)/25,f.stock,
    f.pressure,+f.firing,f.fronts/(players-1),f.direct/2,f.eta/6,+f.change.redirect,
    f.change.partners/4,f.change.roles/4,f.approach/4,(last.army-f.army)/5,last.direct/3,
    base.losses/20,base.actions/1600,+base.timeout,+base.win].map(bounded)
}
export const arms=['draft','save','supply','focus6','split6','focus7','split7','shield','wait']
export function improve(base,r){
  return r.win&&(!base.win||(r.rounds<base.rounds&&r.losses<=base.losses)||
    (r.rounds<=base.rounds&&r.losses<base.losses))
}
export function records(seats){
  return seats.flatMap(s=>s.menu.map(q=>{
    const r=s.outcomes[q.arm]
    return {arm:q.arm,x:describe(s,q),good:improve(s.base,r),changed:s.base.hash!==r.hash,
      won:s.base.win,index:s.index,actions:r.actions}
  }))
}
// Share evidence across similar observations without treating the
// previous batch's most successful arm as universally useful.
export function choice(model,s,q){
  const pool=model.filter(t=>t.arm===q.arm&&t.won===s.base.win)
  const x=describe(s,q)
  let n=0,hits=0,actions=0,active=0
  for(const a of pool){
    let d=0
    for(let j=1;j<x.length;j++){
      const w=j===2?2:j<=4?.65:.25
      d+=w*(x[j]-a.x[j])**2
    }
    const w=Math.exp(-.68*d)
    n+=w;hits+=w*a.good;actions+=w*a.actions;active+=w*a.changed
  }
  const rate=(1+pool.filter(t=>t.good).length)/(6+pool.length)
  const cost=(4*Math.max(50,s.base.actions)+actions)/(4+n)
  const changed=(2+active)/(3+n)
  const probability=(3*rate+hits)/(3+n)
  return {arm:q.arm,round:q.round,n,rate,changed,cost,probability,
    value:probability*(.75+.25*changed)/Math.sqrt(100+cost)}
}
export function order(model,s){
  if(model.some(t=>t.index>=s.index))throw Error('Training on the current batch')
  const ranked=s.menu.map(q=>choice(model,s,q))
  const sort=key=>ranked.toSorted((a,b)=>b[key]-a[key]).map(t=>t.arm)
  return {ranked,fixed:ranked.map(t=>t.arm),past:sort('rate'),state:sort('value')}
}
export function spend(sequence,s,budget=1){
  const tried=[]
  for(const arm of sequence.slice(0,budget)){
    const r=s.outcomes[arm]
    const good=improve(s.base,r)
    tried.push({arm,actions:r.actions,good,win:r.win,changed:r.hash!==s.base.hash})
    if(good)break
  }
  return {tried,success:tried.some(t=>t.good),actions:tried.reduce((v,t)=>v+t.actions,0)}
}
