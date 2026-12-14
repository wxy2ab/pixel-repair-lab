// Private deployment gate for the optional super pilot. Never spend or
// move outside an ordinary legal command. Scripted maps, configured focus,
// fog, late-game directives and hero decisions keep their original planner.
;(()=>{
  'use strict'
  const M=globalThis.MV,previous=M.superPlan
  function strategyPilot(s,orders,base){
    if(!orders?.super||orders.focus||orders.style!=='balanced'||orders.heroMode!=='assist'||
      !s.config||s.side||!s.eco||s.round>6||s.config.size>1||
      !M.canSearchStrategy(s)||M.townCounts(s).actions||
      s.units.some(u=>!u.side&&(u.acted||u.mp<M.stats(u).mp||u.hero)))return base
    const a=base?.action
    if(!a||!M.optionalBudget(s,orders,a))return base
    const pick=orders.ehpTrial===true?
      (orders.sixTrial?M.ehpSixSearch:M.ehpSearch)(s,{width:6,depth:2,replies:2,samples:2})?.ranked[0]?.plan:M.strategyDecision(s)
    if(!pick||!['move','recruit','economy','skill','attack'].includes(pick.action.kind))return base
    const action=pick.action
    if(action.kind==='economy'&&(!M.optionalBudget(s,orders,action)||!M.economy.quote(s,action)))return base
    const reason=action.kind==='recruit'?{zh:'先补充兵力，应对下一轮交锋。',en:'Reinforce before the next exchange.'}:
      action.kind==='economy'?{zh:'按当前战况安排城镇投入。',en:'Invest in town according to the current front.'}:
      {zh:'先争取战场主动，再安排城镇投入。',en:'Take the initiative before committing funds.'}
    return {action,reason}
  }
  M.strategyPilot=strategyPilot
  M.superPlan=(s,orders)=>{
    const base=previous(s,orders)
    return orders?.strategyTrial===true||orders?.ehpTrial===true?strategyPilot(s,orders,base):base
  }
})()
