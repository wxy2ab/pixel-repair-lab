// Browser-compatible. The controller gets a public turn, never the
// elimination ledger, save file, opponent stock or a proposed end result.
export function projectOrder(M,live){
  const map=M.mapOf(live),r=map.rules
  if(!r?.city||!r.project||r.project==='off'||!live.eco?.projects)return
  const level=M.projectLevel(live,0)
  if(level>=3||M.ecoCount(live,0)<r.buildings)return
  const remaining=map.limit-live.round+1
  if(!(remaining>0&&remaining<=4+2*(3-level))||M.townBlocked(live,'actions'))return
  const s=M.v4Visible(live)
  // Absence from vision is not proof of elimination. Protect combat turns,
  // keep enough time to finish, and leave all unit actions to the original.
  if(s.units.some(u=>u.side>0&&!u.guard&&u.hp>0&&(!s.fog||M.explored(s,u))))return
  if(!s.units.some(u=>!u.side&&!u.guard&&u.hp>0&&u.type==='leader'))return
  const E=M.economy,stock=M.ecoStock(s,0),chosen=s.eco.projects[0]?.type
  const types=chosen?[chosen]:r.project==='either'?['trade','beacon']:[r.project]
  const plans=[]
  for(const type of types){
    if(!E.projectReady(s,0,type,level))continue
    const action={kind:'economy',op:'project',type}
    if(E.quote(s,action))return action
    const cost=M.projects[type].stages[level].cost
    const missing=Object.keys(cost).map(k=>({k,n:cost[k]-stock[k]})).filter(t=>t.n>0)
    if(missing.length)plans.push({cost,missing,steps:missing.reduce((n,t)=>n+Math.ceil(t.n/5),0)})
  }
  if(!plans.length||remaining<=3-level||M.townBlocked(s,'trade'))return
  // A one-action town cannot both buy and build in a single turn. A
  // separate purchase can be worthwhile even when same-turn payment fails.
  const plan=plans.sort((a,b)=>a.steps-b.steps)[0]
  if(remaining<3-level+plan.steps)return
  for(const {k,n} of plan.missing.sort((a,b)=>b.n-a.n)){
    const size=n<=1?1:n<=3?3:5
    for(const amount of [5,3,1]){
      if(amount>size)continue
      const action={kind:'economy',op:'buy',type:k,amount}
      if(E.quote(s,action))return action
    }
  }
  if(remaining<=3-level+plan.steps)return
  for(const amount of [5,3,1])for(const k of Object.keys(stock)){
    if(stock[k]-(plan.cost[k]??0)<amount)continue
    const action={kind:'economy',op:'sell',type:k,amount}
    if(E.quote(s,action))return action
  }
}

// 'once' changes at most one command per match. 'finish' can act again
// on later turns, testing eligibility from scratch on every public view.
export function closeProject(build,mode='once'){
  if(!['once','finish'].includes(mode))throw Error('Unknown project mode')
  return (M,ctx,base,record)=>{
    const original=build(M,ctx,base,record)
    let used=false
    return live=>{
      if(mode==='once'&&used)return original(live)
      const action=projectOrder(M,live)
      if(!action)return original(live)
      let sent=false,driver
      return {next(v=live){
        if(!sent){
          used=sent=true
          ctx.notify({stage:'watchtower-project',round:v.round,action,mode,
            before:M.projectLevel(v,0),buildings:M.ecoCount(v,0)})
          return action
        }
        driver??=original(v)
        return driver.next(v)
      }}
    }
  }
}
