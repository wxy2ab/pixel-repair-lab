// Experimental blue turn. Choose once, then let the caller play each
// command before asking for the next one. The browser swaps in a fresh
// clone after each command and passes it back to next(current).
;(()=>{
  'use strict'
  const M=globalThis.MV
  function qTurn(s,model=M.qFullModel??M.qModel){
    const observation=M.qObserve(s,model?.full)
    if(!observation)return null
    const choice=M.qBest(observation,model)
    if(!choice)return null
    return {...choice,next:qCommands(s,choice.plan,model?.full)}
  }
  function qCommands(s,{action,style},full=false){
    const round=s.round
    let opening=action,crafted
    function next(current=s){
      if(current.phase!=='playing'||current.side!==0||current.round!==round)return null
      if(opening){
        opening=null
        if(action.op==='craft')crafted=action.type
        return action
      }
      if(crafted){
        const use=M.strategySupplyOrder(current,crafted)
        crafted=null
        if(use)return use
      }
      return full?M.ai(current,{style,heroMode:'assist',focus:0}):M.frontAction(current,style)
    }
    return next
  }
  Object.assign(M,{qTurn,qCommands})
})()
