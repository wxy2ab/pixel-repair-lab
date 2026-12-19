// Strong-opponent SEARCH only. Score an opening policy fixed before play,
// two seat schedules, and repeats separately. All consume the same actual
// cached games. Candidate outcomes are never passed to the live policy.
import {arms,player,rank,teach} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {train,exportPlayer,credit} from './mistvale-evolution-inlet-lance-pair-policy.mjs'
import {pool,modes,policy,feedback,complete} from './mistvale-evolution-inlet-lance-pool.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {predictPage} from './mistvale-evolution-inlet-lance-pair-replay.mjs'

export const group=c=>c.goal+'/'+c.n+'/'+Math.min(2,c.slots)
export function lockDecisions(state,network,views){
  const proposals=predictPage(state,network,views.map(view=>({view})))
  const key=group(views[0].c)
  return {key,mode:policy(state.allocation,key),proposals}
}
export function learn(state,view,results,o){
  // One observed training pair against Shoal carries the same weight
  // here as roughly eight old-opponent pairs.
  const b=results[view.incumbent]
  train(state.pair,view,results,8*3/view.c.n)
  for(const a of arms)if(a!==view.incumbent&&results[a])teach(state.market,o,a,b,results[a])
}
export function allocate(state,views,locked,parents,play){
  const inputs=parents.map(({seat,b})=>({seat,b,incumbent:views[seat].incumbent,
    ranking:rank(state.market,locked.proposals[seat].o,b.win)}))
  const seen=inputs.map(t=>({[t.incumbent]:t.b})),log=[]
  function get(seat,a){
    if(!seen[seat][a]){
      const item=play(seat,a)
      if(item.arm!==a)throw Error('Wrong trial')
      seen[seat][a]=item.y
      log.push({seat,...item})
    }
    return seen[seat][a]
  }
  // Run the two declared live choices first. The rankers below can reuse
  // these trials, but cannot read an outcome until they have paid for it.
  const choices=locked.proposals.map(({routes},k)=>{
    const {shoal,auto,old}=routes
    return {shoal:get(k,shoal),auto:get(k,auto),old:get(k,old)}
  })
  const runs={}
  for(const name of new Set([locked.mode,...modes])){
    runs[name]=pool(inputs,name,(seat,a,left)=>complete(get(seat,a),left))
  }
  const original=inputs.map(({seat,incumbent,b,ranking})=>simulate(incumbent,b,
    done=>ranking.find(t=>!done[t.arm]).arm,a=>get(seat,a)))
  const summary={seats:inputs.length,base:0,auto:0,old:0,rescued:0,lost:0,baseLate:0,late:0,
    before:0,shared:0,even:0,relay:0,firstWins:0,sharedWins:0,again:0,evenAgain:0,oldAgain:0,
    budget:0,perSeatSpent:0,sharedSpent:0,fullTrials:log.length,fullCost:log.reduce((s,t)=>s+t.y.actions,0)}
  for(const [k,{shoal,auto,old}] of choices.entries()){
    summary.base+=+shoal.win;summary.auto+=+auto.win;summary.old+=+old.win
    summary.late+=+auto.timeout;summary.baseLate+=+shoal.timeout
    summary.rescued+=+(!shoal.win&&auto.win);summary.lost+=+(shoal.win&&!auto.win)
    const q=original[k]
    summary.budget+=q.cap;summary.perSeatSpent+=q.spent;summary.before+=+!!q.hit
    summary.firstWins+=+q.win;summary.oldAgain+=+q.second
  }
  const chosen=runs[locked.mode]
  summary.shared=chosen.hit;summary.sharedWins=chosen.wins;summary.again=chosen.again
  summary.sharedSpent=chosen.spent
  summary.even=runs.even.hit;summary.evenAgain=runs.even.again;summary.relay=runs.relay.hit
  if(Object.values(runs).some(t=>t.cap!==summary.budget||t.spent>t.cap))throw Error('Budget mismatch')
  return {inputs,log,seen,choices,original,runs,summary}
}
export function advance(state,views,locked,data){
  // Only after all seats and schedules for the map have finished.
  feedback(state.allocation,locked.key,data.runs)
  for(const [k,view] of views.entries()){
    const {o,routes}=locked.proposals[k]
    // Every direct label is from a completed real trial. Missing comparisons
    // cannot vote as a failure or provide an unplayed specialist's reward.
    credit(state.cal,view,routes,data.seen[k])
    learn(state,view,data.seen[k],o)
  }
}
export function compact(state){
  return {pair:exportPlayer(state.pair),cal:structuredClone(state.cal),old:player(state.market)}
}
