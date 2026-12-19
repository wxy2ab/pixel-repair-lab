// Player decisions are locked for the whole map before search sees any
// terminal outcomes. One alternate is always explored, even for old wins.
import {input,choose,player,rank,better,teach,finishMap} from './mistvale-evolution-inlet-lance-market-learn.mjs'

export function commit(network,state,views){
  const weights=player(state)
  return views.map(({c,x,incumbent})=>{
    const o=input(network,c,x,incumbent)
    return {o,proposed:choose(weights,o)}
  })
}
export function schedule(state,{o,proposed},won){
  const ranking=rank(state,o,won)
  // Test each distinct proposal once. Retain all results, including failures.
  const trials=[...new Set([proposed,o.prior,ranking[0].arm])].filter(k=>k!==o.incumbent)
  return {trials,ranking}
}
export function retry(state,results){
  // One further roll per map, two after stagnation. Prefer unsolved seats
  // and keep a second chance when the parent has already won.
  const left=results.map(({b,ranking,trials,seat})=>{
    const failed=!b.win&&!trials.some(t=>t.y.win)
    if(!failed&&(!b.win||trials.some(t=>better(b,t.y))))return null
    const next=ranking.find(t=>!trials.some(v=>t.arm===v.arm))
    return next?{seat,arm:next.arm,failed,score:next.score}:null
  }).filter(Boolean)
  left.sort((a,b)=>+b.failed- +a.failed||b.score-a.score||a.seat-b.seat)
  return left.slice(0,state.dry>=4?2:1)
}
export function closeMap(state,choices,rows){
  const summary={seats:0,base:0,fixed:0,player:0,search:0,recovered:0,regressed:0,
    changed:0,trials:0,improved:0,polished:0,timeouts:0,baseTimeouts:0}
  for(const {seat,b,trials} of rows){
    const {o,proposed}=choices[seat]
    const result=a=>a===o.incumbent?b:trials.find(t=>t.arm===a).y
    const live=result(proposed)
    summary.seats++
    summary.base+=+b.win
    summary.fixed+=+result(o.prior).win
    summary.player+=+live.win
    summary.changed+=+(proposed!==o.incumbent)
    summary.recovered+=+(!b.win&&live.win)
    summary.regressed+=+(b.win&&!live.win)
    summary.baseTimeouts+=+b.timeout
    summary.timeouts+=+live.timeout
    summary.search+=+(b.win||trials.some(t=>t.y.win))
    const improved=trials.some(t=>better(b,t.y))
    summary.improved+=+improved
    summary.polished+=+(b.win&&improved)
    for(const {arm,y} of trials){
      teach(state,o,arm,b,y)
      summary.trials++
    }
  }
  finishMap(state,summary.improved>0)
  return summary
}
