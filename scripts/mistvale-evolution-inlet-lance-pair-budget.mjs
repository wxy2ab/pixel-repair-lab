// Input contains the already paid incumbent game. Every other command
// counts against the same hard cap, even when a repeat ends prematurely.
import {arms,better,rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {rankRetry} from './mistvale-evolution-inlet-lance-retry.mjs'

export function simulate(incumbent,b,order,outcome,cap=2*b.actions){
  const seen={[incumbent]:b}
  const route=[]
  let best=b,spent=0,hit=0,second=false
  while(spent<cap&&Object.keys(seen).length<arms.length){
    const a=order(seen)
    if(!arms.includes(a)||seen[a])throw Error('Repeated or invalid arm')
    const y=outcome(a)
    if(!Number.isSafeInteger(y?.actions)||y.actions<=0)throw Error('Missing command count')
    const paid=Math.min(y.actions,cap-spent)
    spent+=paid
    if(paid<y.actions){route.push({a,paid,complete:false});break}
    seen[a]=y
    if(better(best,y)){
      if(!hit)hit=route.length+1
      else second=true
      best=y
    }
    route.push({a,paid,complete:true})
  }
  return {route,spent,cap,hit,second,win:best.win,hash:best.hash}
}
export function schedule(state,view,o,results){
  const {incumbent}=view,b=results[incumbent]
  const prior=rank(state.market,o,b.win).map(t=>t.arm)
  const retry=seen=>rankRetry(state.retry,view,seen)[0]
  const fixed=rankRetry(state.retry,view,{[incumbent]:b})
  const choices={
    old:seen=>prior.find(k=>!seen[k]),
    fixed:seen=>fixed.find(k=>!seen[k]),
    dynamic:retry,
    hybrid:seen=>Object.keys(seen).length===1?prior[0]:retry(seen)
  }
  return Object.fromEntries(Object.entries(choices).map(([name,order])=>
    [name,simulate(incumbent,b,order,a=>results[a])]))
}
// The final feature of the v1 player is four times the estimated excess
// timeout probability. Prefer the old policy only if it also passes the guard.
export function cautious(view,o,routes){
  for(const k of [routes.auto,routes.old]){
    if(k===view.incumbent||o.vector[k].at(-1)<=.08)return k
  }
  return view.incumbent
}
