// The only cross-turn memory here is the existing Tides strategic plan.
// Assist and follow-up always share one turn and one visible target.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v1310Names=Object.freeze([...M.v139Names,'focus'])
  M.v1310Model=Object.freeze({version:'13.10',weights:M.v1310Weights})
  const plans=new WeakMap()
  M.v1310Carry=(before,after)=>{
    const m=plans.get(before)
    if(m&&after)plans.set(after,m)
    plans.delete(before)
  }
  M.v1310Q=(x,w=M.v1310Weights)=>{
    if(!w)return x.focus?0:M.v139Q(x)
    const gain=M.v138Value(x,w.value)
    const risk=M.v138Value(x,w.risk)
    return gain-w.penalty*risk-w.margin
  }
  M.v1310Pick=(plans,w)=>{
    let index=-1,top=0
    for(const [i,p] of plans.entries()){
      const q=M.v1310Q(p.x,w)
      if(q>top){top=q;index=i}
    }
    return index
  }
  M.v1310Turn=(s,model=M.v1310Model,search=true,running)=>{
    const wrap=v=>running?Promise.resolve(v):v
    if(!model||running&&!running())return wrap(null)
    let chosen,live=s
    const memory=model.memory??plans.get(s)??{}
    if(!model.memory)plans.set(s,memory)
    // Use the same legality checks, spending and dynamic fallback as V13.9.
    const driver=M.v139Turn(s,{...M.v139Model,memory,select:original=>{
      const rows=M.v1310Candidates(s,original)
      const i=model.select?model.select(rows):M.v1310Pick(rows,model.weights)
      chosen=rows[i]
      if(rows.length)model.trace?.({round:s.round,n:rows.length,name:chosen?.kind??'base',
        skill:chosen?.actions.find(a=>a.kind==='skill')?.skill})
      return chosen?original.push(chosen)-1:-1
    },track:key=>{
      if(key.endsWith('/stop')&&chosen?.actions.filter(a=>a.kind==='attack').length===2&&
        !live.units.some(v=>v.id===chosen.target&&v.hp>0))key=chosen.kind+'/early'
      model.track?.(key)
    }},search)
    if(!driver||running&&!running())return wrap(null)
    const name=chosen?.kind??'base'
    return wrap({...driver,plan:{name},index:M.v1310Names.indexOf(name),next(state=s){
      if(running&&!running()||state.chapter!==s.chapter)return null
      live=state
      return driver.next(state)
    }})
  }
})()
