// Public rules determine the plan. Tactics still reassess visibility,
// survival, reachable attacks, and legal town operations after each order.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v135Names=Object.freeze(['v134','raid','both','plate'])
  M.v135Model=Object.freeze({version:'13.5',prior:M.v134Model,weights:M.v135Weights})
  M.v135Pick=(s,weights=M.v135Weights)=>{
    const caps=M.townLimits(s)
    const key=s.gold.length===2?'duel':caps.actions===1?'one':caps.actions?'several':'open'
    const values=weights[key]
    return M.v135Names.reduce((best,name)=>values[name]>values[best]?name:best,'v134')
  }
  M.v135Turn=(s,model=M.v135Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Races(s,M.v134Turn(s,model.prior,search),running)
    if(!base)return wrap(null)
    const name=M.v135Pick(s,model.weights),index=M.v135Names.indexOf(name),round=s.round
    let front=name==='v134'?null:name==='plate'?M.v135Reserve(s,name,model.track):M.v135Front(s,name,model.track)
    function next(live=s){
      if(running&&!running()||live.round!==round||live.phase!=='playing'||live.side)return null
      if(front){
        const a=front(live)
        if(a)return a
        front=null
      }
      return base.next(live)
    }
    return wrap(running&&!running()?null:{...base,index,plan:{name},next})
  }
})()
