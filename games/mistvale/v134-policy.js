;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v134Names=Object.freeze(['base','storm','wind','market','drive','bank','front','patient'])
  M.v134Model=Object.freeze({version:'13.4',prior:M.v133Model,weights:M.v134Weights})
  M.v134Risk=(s,w=M.v134Weights.risk)=>{
    const x=M.v134Features(s)
    return 1/(1+Math.exp(-w.reduce((n,v,i)=>n+v*x[i],0)))
  }
  M.v134Pick=(s,w=M.v134Weights)=>{
    const caps=M.townLimits(s),goal=M.mapOf(s).rules.victory
    const group=s.gold.length===2?'duel':caps.actions===1?'one':caps.actions?'capped':'open'
    const arm=w.cells?.[goal+'/'+group]??w.default
    if(s.round>=13&&s.round<=20&&['storm','front'].includes(arm)&&
      M.v134Risk(s,w.risk)<w.threshold)return 'patient'
    return arm
  }
  M.v134Turn=(s,model=M.v134Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    // Forced training runs keep their exact V13.3 opening. Only the
    // released policy also applies the separately validated duel choice.
    const base=(model.force?M.v133Turn:M.v134Duel)(s,model.prior,search)
    if(!base)return wrap(null)
    const name=model.force??M.v134Pick(s,model.weights),index=M.v134Names.indexOf(name),round=s.round
    if(index<0)throw Error('Unknown V13.4 scheme')
    let prelude=name==='base'?null:M.v134Siege(s,name)
    function next(live=s){
      if(running&&!running()||live.round!==round||live.phase!=='playing'||live.side)return null
      if(prelude){
        const a=prelude(live)
        if(a){model.track?.(a);return a}
        prelude=null
      }
      return base.next(live)
    }
    return wrap(running&&!running()?null:{...base,index,plan:{name},next})
  }
})()
