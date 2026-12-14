// Keep the published V12 duel policy reproducible. Its open-budget
// model and both new option models share one driver interface.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const budget=M.v12Names.length,wide=budget+M.v12BudgetNames.length
  M.v12xModel=Object.freeze({
    wide:M.v12WideModel,budget:M.v12BudgetModel,duel:M.v12Model,version:'12.1'
  })
  M.v12xNames=Object.freeze([...M.v12Names,...M.v12BudgetNames,...M.v12WideNames])
  M.v12xTurn=function(s,model=M.v12xModel,search=true,running){
    if(!M.v7Supported(s)||!model)return null
    if(running&&!running())return Promise.resolve(null)
    let offset=0,turn
    const lim=M.townLimits(s)
    if(M.v12WideSupported(s)){
      offset=wide
      turn=M.v12WideTurn(s,model.wide,search,running)
    }else if(lim.trade||lim.actions||lim.build||lim.craft||lim.train){
      offset=budget
      turn=M.v12BudgetTurn(s,model.budget,search,running)
    }else return M.v12Turn(s,model.duel,search,running)
    function wrap(t){
      if(!t||running&&!running())return null
      return {...t,index:offset+t.index}
    }
    return running?Promise.resolve(turn).then(wrap):wrap(turn)
  }
})()
