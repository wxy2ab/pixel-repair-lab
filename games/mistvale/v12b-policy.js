// V12.2. A load or an interrupted turn can recover its opening commitment
// without recording hidden contacts or adding any fields to the save format.
;(()=>{
  'use strict'
  const M=globalThis.MV,plans=M.v12LeagueNames
  const offsets={duel:M.v12xNames.length,melee:M.v12xNames.length+plans.duel.length}
  M.v12bNames=Object.freeze([...M.v12xNames,...plans.duel,...plans.melee])
  M.v12bModel=Object.freeze({version:'12.2',previous:M.v12xModel,...M.v12LeagueModel})
  M.v12bTurn=function(s,model=M.v12bModel,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    // Two-army construction and elimination, and duels with more room
    // in their treasury, retain the previous independently fitted models.
    const label=s.gold.length>=3?'melee':
      M.v12Eligible(s)&&M.townLimits(s).actions===1?'duel':null
    if(!label)return M.v12xTurn(s,model.previous,search,running)
    const q=M.v12Values(M.v12LeagueInputs(s),model[label])
    const k=q.indexOf(Math.max(...q))
    const t=M.v12LeagueOption(s,label,k,search,running)
    const wrap=turn=>turn&&(!running||running())?{...turn,index:offsets[label]+k}:null
    return running?Promise.resolve(t).then(wrap):wrap(t)
  }
})()
