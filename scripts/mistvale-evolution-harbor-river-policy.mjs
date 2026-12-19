// Optional, fail-closed execution adapter. The caller authenticates expert
// weights and opponent profile once per match. No post-action information.
export function select(policy,domain,players){
  const k=policy?.domain===domain&&policy?.routes?.[players]
  return k==='shared'||k==='staged'?k:'base'
}
export function bind(policy,domain,drivers){
  let turn=null
  return live=>{
    if(!turn){
      const mode=select(policy,domain,live.gold.length)
      turn=drivers[mode]??drivers.base
    }
    return turn(live)
  }
}

// Cell-level sequential, shadow-only risk rules. A proposal needs a second
// disjoint window before activation. Reversion ignores any prior warm-up.
export const rule={confirm:2,minMaps:24,minChanges:4,minGain:2,
  maxTimeoutDelta:1,drawdown:4,cooldown:1}
export function initial(){
  return {phase:'shadow',block:[],debt:0,negative:0}
}
export function step(s,x){
  const fresh=initial()
  const move=(state,reason,window)=>({state,reason,window})
  if(s.phase==='cooldown')return move(fresh,'reset')
  if(s.phase==='active'){
    const debt=Math.max(0,s.debt-x.net)
    const negative=x.net<0?s.negative+1:0
    if(debt>=rule.drawdown||negative>=2||x.extraTimeouts>rule.drawdown)
      return move({...fresh,phase:'cooldown'},'rollback')
    return move({...s,debt,negative},'monitor')
  }
  const block=[...s.block,x]
  const sum=k=>block.reduce((a,b)=>a+b[k],0)
  if(block.length<rule.confirm||sum('maps')<rule.minMaps)
    return move({...s,block},'accumulate')
  const window={maps:sum('maps'),net:sum('net'),changed:sum('changed'),
    extraTimeouts:sum('extraTimeouts'),mapMargin:sum('positive')-sum('negative')}
  const pass=window.net>=rule.minGain&&window.mapMargin>0&&window.extraTimeouts<=rule.maxTimeoutDelta&&
    window.changed>=rule.minChanges
  if(!pass)return move(fresh,'reject',window)
  return s.phase==='shadow'?move({...fresh,phase:'confirm'},'nominate',window):
    move({...fresh,phase:'active'},'activate',window)
}
