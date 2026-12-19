// Estimate two-try coverage directly. Give a second move credit only
// when the first failed. Shrink local evidence toward all past seats.
import {frame} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {pairs,plan,summarize} from './mistvale-evolution-inlet-outlook-learn.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
export const reference=['together','sortie']
export function fit(examples){
  return examples.filter(t=>t.trip).map(t=>{
    const y=k=>t.results[k].y
    const rewards=pairs.map(([a,b])=>{
      const first=improves(t.base,y(a)),second=!first&&improves(t.base,y(b))
      const cost=y(a).actions+(first?0:y(b).actions)
      return Number(first||second)+.08*Number(first)-.02*Math.min(3,cost/600)
    })
    return {v:frame(t.trip.x),won:t.base.win,rewards}
  })
}
export function select(heads,trip,base){
  const old=plan(heads,trip,base)
  if(!trip)return {...old,ridge:[]}
  const v=frame(trip.x),scores=pairs.map(()=>0)
  for(const h of heads.support){
    const dist=v.reduce((n,x,k)=>n+(x-h.v[k])**2,0)
    const w=1+(h.won===base.win?3:.5)/(1+dist/4)
    h.rewards.forEach((y,j)=>{scores[j]+=w*y})
  }
  const order=heads.reset||!heads.support.length?reference:pairs[scores.indexOf(Math.max(...scores))]
  return {live:old.live,ridge:old.order,order}
}
export function compare(examples){
  const primary=summarize(examples)
  function control(f){
    const s=summarize(examples.map(t=>t.trip?{...t,decision:{...t.decision,order:f(t)}}:t))
    return {hits:s.search,second:s.search-s.first,cost:s.cost}
  }
  return {...primary,second:primary.search-primary.first,ridge:control(t=>t.decision.ridge),
    reference:control(()=>reference)}
}
