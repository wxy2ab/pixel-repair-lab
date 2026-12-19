// For the offline searcher, a second run is valuable when it helps on
// seats the first one misses. Training rows have all four outcomes. At
// inference the model sees only the incumbent and the one paid trial.
import assert from 'node:assert/strict'
import {arms,fitSearch} from './mistvale-evolution-inlet-learn.mjs'
import {category} from './mistvale-evolution-tideline-rank.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export function portrait(x,prior){
  return {players:x.players,fog:x.fog,pressure:x.hit>.27,reach:x.next<=1,
    late:prior.rounds-x.round>3,attrition:prior.losses>=3,won:prior.win}
}
function weight(a,b){
  if(a.won!==b.won)return 0
  return (a.players===b.players?1:.55)*(a.fog===b.fog?1:.8)*
    (a.pressure===b.pressure?1:.7)*(a.reach===b.reach?1:.75)*
    (a.late===b.late?1:.55)*(a.attrition===b.attrition?1:.8)
}
export function train(rows){
  const {fixed}=fitSearch(rows)
  const data=rows.filter(t=>t.gate).map(({index,i,gate,results})=>{
    const p=results.prior
    return {index,i,state:portrait(gate.x,p),
      outcomes:Object.fromEntries(arms.map(a=>[a,category(p,results[a])]))}
  })
  assert.ok(data.length)
  return {data,fixed,through:Math.max(...data.map(t=>t.index))}
}
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
function evidence(rows,contrast){
  const batches=[...Map.groupBy(rows,t=>t.index).values()]
  const boards=[...Map.groupBy(rows,t=>t.i).values()]
  const total=xs=>sum(xs,r=>r.w*contrast(r.outcomes))
  const mass=sum(rows,t=>t.w)
  const benefit=total(rows)
  const spread=Math.sqrt(sum(boards,g=>total(g)**2))
  const positive=sum(batches,g=>total(g)>0)
  return {benefit,spread,mass,positive,margin:positive<2?0:(benefit-.75*spread)/(mass+3)}
}
function pick(rows,options,defaultArm,utility){
  let best=defaultArm,score=0
  const statistics={}
  for(const a of options){
    const e=statistics[a]=evidence(rows,z=>utility(z,a)-utility(z,defaultArm))
    if(e.margin>score){best=a;score=e.margin}
  }
  return {best,statistics}
}
const hit=(z,a)=>Number(z[a]==='gain')
export function run(model,x,prior,play){
  const focus=portrait(x,prior)
  const rows=model.data.filter(r=>r.state.won===prior.win).map(r=>({...r,w:weight(focus,r.state)}))
  const [a,b]=model.fixed[prior.win]
  // Compare joint coverage, not two independent point predictions.
  const pairs=arms.flatMap((u,j)=>arms.slice(j+1).map(v=>[u,v]))
  const coverage=(z,[l,r])=>Math.max(hit(z,l),hit(z,r))
  const pair=pick(rows,pairs,[a,b],coverage)
  const first=pick(rows,pair.best,pair.best[0],hit).best
  const other=pair.best.find(k=>k!==first)
  const r=play(first),label=category(prior,r)
  // Conditional only on evidence available *after* trial one. The win
  // improvement test and the rescued-loss test have different populations.
  const residual=rows.filter(t=>t.outcomes[first]!=='gain').map(t=>({...t,
    w:t.w*(t.outcomes[first]===label?1:.35)}))
  const fallback=pick(residual,arms.filter(k=>k!==first),other,hit)
  const second=label==='gain'?other:fallback.best
  assert.ok(arms.includes(second)&&first!==second)
  const s=play(second)
  let best=prior
  for(const current of [r,s])if(improves(best,current))best=current
  return {first,second,label,follow:category(prior,s),pair:pair.best,
    changedPair:pair.best.some(k=>![a,b].includes(k)),replaced:second!==other,
    improved:improves(prior,best),unique:new Set([prior.hash,r.hash,s.hash]).size-1}
}
