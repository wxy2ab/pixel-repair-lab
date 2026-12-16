// Keep the V13.10 opening intact. Re-evaluate unplanned strikes at their
// actual positions. Only the immediate follow-up is queued, never next turn.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v1311Names=M.v1310Names
  M.v1311Model=Object.freeze({version:'13.11',weights:M.v1311Weights})
  const memories=new WeakMap()
  M.v1311Carry=(before,after)=>{
    const m=memories.get(before)
    if(m&&after)memories.set(after,m)
    memories.delete(before)
  }
  M.v1311Q=(x,w=M.v1311Weights)=>w?
    x.net+M.v138Value(x,w.trees)-w.margin:-Infinity
  M.v1311Pick=(rows,w)=>{
    let top=0,pick=-1
    rows.forEach(({x},i)=>{
      const q=M.v1311Q(x,w)
      if(q>top){top=q;pick=i}
    })
    return pick
  }
  M.v1311Turn=(s,model=M.v1311Model,search=true,running)=>{
    const wrap=v=>running?Promise.resolve(v):v
    if(!model||running&&!running())return wrap(null)
    const memory=model.memory??memories.get(s)??{}
    if(!model.memory)memories.set(s,memory)
    let opening=false,pending,spent=false
    const driver=M.v1310Turn(s,{...M.v1310Model,memory,trace:model.trace,track:key=>{
      opening=true
      model.track?.(key)
    }},search)
    if(!driver||running&&!running())return wrap(null)
    const {chapter,round,seat}=s
    return wrap({...driver,next(live=s){
      if(running&&!running()||live.chapter!==chapter||live.round!==round||
        live.seat!==seat||live.side||live.phase!=='playing')return null
      if(pending){
        const {kind,attack}=pending
        pending=null
        if(M.v1311Exchange(M.v4Visible(live),attack)){
          model.track?.(kind+'/'+attack.kind)
          model.track?.(kind+'/complete')
          return attack
        }
        model.track?.(kind+'/stop')
      }
      opening=false
      const attack=driver.next(live)
      if(spent||opening||!M.v1311Strike(attack))return attack
      const rows=M.v1311Options(live,attack)
      if(!rows.length)return attack
      const index=model.assist?model.assist(rows):M.v1311Pick(rows,model.weights)
      const plan=rows[index]
      if(!plan)return attack
      spent=true
      pending=plan
      model.trace?.({round,name:plan.kind,n:rows.length,skill:plan.cast.skill})
      model.track?.(plan.kind+'/skill')
      return plan.cast
    }})
  }
})()
