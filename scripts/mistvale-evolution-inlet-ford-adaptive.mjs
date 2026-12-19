// The new map's public strategy is frozen before any of its continuations.
// Historical fork successes may affect the next training call only.
import {fit,ranker,order,common,playback} from './mistvale-evolution-inlet-ford-learn.mjs'
import {options,action} from './mistvale-evolution-inlet-ford-policy.mjs'
import {empty,update,choose} from './mistvale-evolution-inlet-contact-model.mjs'
import {schedule} from './mistvale-evolution-inlet-ford-budget.mjs'
import {attempt} from './mistvale-evolution-inlet-ford-cost.mjs'

const sum=(a,f)=>a.reduce((v,t)=>v+f(t),0)
export function diagnostics(batches){
  const recent=batches.slice(-6).flat()
  const eligible=batches.length>=3
  const policies=['map','frozen','learned','corrected','table'].map(k=>{
    const net=t=>Number(t.results[t.routes[k]].win)-Number(t.results.base.win)
    const values=Array.from(Map.groupBy(recent,t=>t.i).values(),rs=>sum(rs,net))
    const lost=sum(recent,t=>+(net(t)<0)),saved=sum(recent,t=>+(net(t)>0))
    const delay=sum(recent,t=>Number(t.results[t.routes[k]].timeout)-Number(t.results.base.timeout))
    return {k,saved,lost,delay,score:saved-lost-.3*delay-.08*lost-.7*Math.sqrt(sum(values,x=>x*x))}
  })
  policies.sort((a,b)=>b.score-a.score)
  const engines=['table','guided','fixed'].map(k=>{
    const hits=sum(recent,t=>+!!t.shadow[k].hit)
    const saved=sum(recent,t=>+(!t.results.base.win&&t.shadow[k].hit!==null))
    const spent=sum(recent,t=>t.shadow[k].spent/t.results.base.actions)
    return {k,hits,saved,spent}
  })
  engines.sort((a,b)=>b.hits-a.hits||b.saved-a.saved||a.spent-b.spent)
  const stalled=eligible&&policies[0].k==='map'
  return {policies,engines,stalled,player:eligible?policies[0].k:'frozen',search:eligible?engines[0].k:'table'}
}
export function train(initial,batches,frozen){
  const gate=diagnostics(batches),recent=batches.flat()
  const combined=initial.concat(recent)
  const history=empty()
  for(const rs of Map.groupBy(combined,t=>t.i).values())
    update(history,rs.map(t=>({...t,contact:t.x?{x:t.x}:null})))
  const learned=fit(combined,'move')
  // Re-fit a second policy with higher weight on failed live predictions
  // for which the actual, limited-budget search found a better outcome.
  const extra=recent.filter(t=>t.call.hit&&!t.results[t.routes.auto].win)
  const pool=gate.stalled?initial.slice(-324).concat(batches.slice(-5).flat()):combined
  const corrected=extra.length||gate.stalled?fit(pool.concat(extra,extra),'move'):learned
  const ranking=ranker(combined,'move')
  return {gate,frozen,learned,corrected,history,ranking,rows:combined.length,extra:extra.length}
}
export function policy(model,x,z){
  const live=options(model.learned,x,z),fix=options(model.corrected,x,z)
  const routes={map:'base',frozen:action(options(model.frozen,x,z),model.frozen.rule),learned:action(live,common),
    corrected:action(fix,common),table:choose(model.history,x)}
  routes.auto=routes[model.gate.player]
  return {routes,hint:model.gate.stalled?fix:live}
}
export function prepareOrder(model,contact,b,num){
  const {x,z}=contact??{x:null,z:null}
  const {routes,hint}=policy(model,x,z)
  const heads={move:model.learned},ordering={move:model.ranking}
  const q=schedule({history:model.history,heads,ordering},x,z,b,num)
  if(x)q.guided=order(model.ranking,{x,z,results:{base:b}},hint)
  return {routes,q,order:q[model.gate.search]}
}
export function review(t){
  return Object.fromEntries(Object.entries(t.q).map(([k,arms])=>[k,attempt(t.results.base,t.offset,arms,playbackSuffix(t))]))
}
function playbackSuffix(t){
  const charge=playback(t)
  return (a,n)=>{
    const r=charge(a,n+t.offset)
    return {...r,paid:r.paid-t.offset}
  }
}
export function summary(rows){
  const players={}
  for(const k of ['v1312','map','frozen','learned','corrected','table','auto']){
    const y=t=>k==='v1312'?t.original:t.results[t.routes[k]]
    players[k]={wins:sum(rows,t=>+y(t).win),timeouts:sum(rows,t=>+y(t).timeout),
      lost:sum(rows,t=>+(t.results.base.win&&!y(t).win)),saved:sum(rows,t=>+(!t.results.base.win&&y(t).win))}
  }
  return {n:rows.length,active:sum(rows,t=>+!!t.x),players,hits:sum(rows,t=>+!!t.call.hit),
    rescues:sum(rows,t=>+(!t.results.base.win&&!!t.call.hit)),
    extraImprovements:sum(rows,t=>Math.max(0,t.call.best.length-1)),
    spent:sum(rows,t=>t.call.spent),budget:sum(rows,t=>2*t.results.base.actions),extra:sum(rows,t=>t.extra),
    noContactReplay:sum(rows,t=>t.x?0:t.results.base.actions)}
}
