import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {init,input,choose,teach,player} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {create,train,exportPlayer,candidates,calibration,select,credit} from './mistvale-evolution-inlet-lance-pair-policy.mjs'

export function base(network,view){
  return input(network,view.c,view.x,view.incumbent)
}
export function ready(network,view){
  return {pair:create(view),cal:calibration(),market:init(base(network,view).vector.base.length)}
}
export function update(state,view,o,results,learnCal){
  train(state.pair,view,results,3/view.c.n)
  const b=results[view.incumbent]
  for(const [a,y] of Object.entries(results))if(a!==view.incumbent)teach(state.market,o,a,b,y,.12)
  if(learnCal)credit(state.cal,view,learnCal,results)
}
export function predictPage(s,network,rows){
  const weights=exportPlayer(s.pair),w=player(s.market)
  return rows.map(({view})=>{
    const o=base(network,view),market=choose(w,o)
    const z=candidates(weights,view),decision=select(s.cal,view,z.choices)
    return {o,leader:decision.leader,routes:{shoal:view.incumbent,old:market,...z.choices,auto:decision.arm}}
  })
}
export function count(t,routes,results,b){
  for(const [name,a] of Object.entries(routes)){
    const p=t[name]??={n:0,w:0,late:0,g:0,l:0,sw:0}
    const y=results[a]
    p.n++;p.w+=+y.win;p.late+=+y.timeout;p.g+=+(!b.win&&y.win);p.l+=+(b.win&&!y.win);p.sw+=+(y.hash!==b.hash)
  }
}
export function stream(limit=9){
  const {model}=freeze(),stats={}
  let state
  for(const {group,pairs} of history(limit)){
    state??=ready(model,pairs[0].view)
    const rows=predictPage(state,model,pairs),t=stats[group]??={}
    for(const [i,{view,results}] of pairs.entries()){
      const {o,routes}=rows[i]
      if(!['train','cal'].includes(group))count(t,routes,results,results[view.incumbent])
      update(state,view,o,results,group==='train'?null:routes)
    }
  }
  return {stats,state}
}
if(import.meta.main)console.log(JSON.stringify(stream().stats))
