// Preflight movement refills on the unmodified active seat view. A planner
// is allowed to reserve movement, but never to spend against that fiction.
export function refillIssue(M,v,a){
  if(a?.kind!=='use'||(a.item!=='tailwind'&&a.item!=='elixir'))return
  const u=v.units.find(t=>t.id===a.id&&t.side===0)
  if(u&&M.usable(v,u,a.item))return
  return {round:v.round,id:a.id,item:a.item,mp:u?.mp??null,cap:u?M.stats(u).mp:null,
    acted:u?.acted??null,stock:v.bag[a.item]??0,projected:u?!!M.usable(v,{...u,mp:0},a.item):false}
}
export function honest(M,start,fallback,record){
  return live=>{
    let driver=start(live)
    return {next(v=live){
      const requested=driver.next(v),issue=refillIssue(M,v,requested)
      if(!issue)return requested
      // Discard the stale planner altogether for the rest of this turn.
      // Never advance the engine on the rejected proposal.
      driver=fallback(v)
      const action=driver.next(v)
      if(!action||refillIssue(M,v,action))throw Error('Invalid refill after fresh planning')
      record({stage:'refill-preflight',...issue,requested,action})
      return action
    }}
  }
}
