// Learn a budget curve directly from fully played alternatives. One row
// gives a strict-improvement label for each cap. The learner never labels
// an unobserved alternative as a loss.
import {arms,better,rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
const dot=(x,y)=>x.reduce((s,t,j)=>s+y[j]*t,0)
const caps=[.25,.5,.75,1,1.25,1.5,1.75,2]
const clip=x=>Math.max(-1,Math.min(1,x))
function features({c,x,incumbent},b){
  const time=clip((b.rounds-25)/20),last=+(b.rounds>42)
  const v=[1,...arms.map(a=>+(a===incumbent)),+(c.goal==='leaders'),+(c.n===3),+(c.n===4),
    c.city,+c.first,+(c.slots===1),+(c.slots===2),+(c.trade===1),+(c.build===1),
    (c.rich-2)/2,...Array.from({length:6},(_,j)=>+(c.race===j)*.7),
    (x.nearMeet-4)/6,x.shop_heroLack/60,x.shop_shooters/6,x.army_healing/15,
    +b.timeout,time,last,+!b.losses,(b.losses-15)/20,(b.losses/b.rounds-.5),
    (b.actions/b.rounds/c.n-14)/16,(b.actions/c.n-600)/650,
    time*+(c.goal==='leaders'),time*+(c.slots===1),+(b.rounds<15)]
  if(!v.every(Number.isFinite)||b.actions<=0)throw Error('Invalid decision features')
  return v.map(clip)
}
function head(n){
  const z=Array(n).fill(0)
  return {W:caps.map(()=>z.slice()),C:z.map((_,i)=>z.map((_,j)=>i===j?(i===0?1/7:1/54):0)),n:0}
}
export function create(){
  return {rescue:{},polish:{}}
}
export function fit(curve,view,observed,weight=1){
  const b=observed[view.incumbent],heads=b.win?curve.polish:curve.rescue
  const v=features(view,b)
  if(!(weight>0&&Number.isFinite(weight)))throw Error('Invalid weight')
  for(const a of arms){
    const t=observed[a]
    if(!t||a===view.incumbent)continue
    if(!Number.isInteger(t.actions)||t.actions<1||typeof t.win!=='boolean')throw Error('Not a completed trial')
    const h=heads[a]??=head(v.length),q=h.C.map(w=>dot(w,v))
    const m=weight/(1+weight*dot(v,q))
    const gain=better(b,t)
    for(let j=0;j<caps.length;j++){
      const w=h.W[j],d=+(gain&&t.actions<=b.actions*caps[j])-dot(v,w)
      for(let i=0;i<w.length;i++)w[i]+=m*q[i]*d
    }
    for(let i=0;i<v.length;i++)for(let j=0;j<v.length;j++)h.C[i][j]-=m*q[i]*q[j]
    h.n++
  }
}
export function chance(h,v,ratio){
  if(!h||ratio<=0)return 0
  let p=0,prev=0
  for(let j=0;j<caps.length;j++){
    const next=Math.max(p,Math.min(1,dot(v,h.W[j])))
    if(ratio<=caps[j])return p+(next-p)*(ratio-prev)/(caps[j]-prev)
    prev=caps[j];p=next
  }
  return p
}
export function planner(state,view,o,b){
  const h=b.win?state.curve.polish:state.curve.rescue
  const v=features(view,b),t=rank(state.market,o,b.win)
  return (observed,method)=>{
    const tried=Object.keys(observed).filter(a=>a!==view.incumbent)
    if(method==='tail'&&!tried.length)return t[0].arm
    const ratio=2-tried.reduce((sum,k)=>sum+observed[k].actions,0)/b.actions
    // Use the odds of improving before the current deadline. The old
    // ordering remains the tie breaker, also on an empty training set.
    let best,score=-Infinity
    for(const q of t){
      if(observed[q.arm])continue
      const p=chance(h[q.arm],v,ratio)
      const z=method==='blend'?p+.75*q.score:p
      if(z>score){score=z;best=q.arm}
    }
    return best
  }
}
