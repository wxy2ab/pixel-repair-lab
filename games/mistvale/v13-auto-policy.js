// Offline policy iteration. A forest compares a legal alternative against
// the V13.12 choice. All feature inputs exist before the decision.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const memory=new WeakMap()
  M.v1313Names=M.v1312Names
  M.v1313Carry=(before,after)=>{
    if(after&&memory.has(before))memory.set(after,memory.get(before))
    memory.delete(before)
  }
  M.v13AutoFeature=(a,b,k)=>{
    const name=k.slice(1)
    return k[0]==='a'?(a[name]??0):k[0]==='b'?(b[name]??0):(a[name]??0)-(b[name]??0)
  }
  function predict(trees,a,b){
    let total=0
    for(let t of trees){
      while(Array.isArray(t))t=M.v13AutoFeature(a,b,t[0])<=t[1]?t[2]:t[3]
      total+=t
    }
    return total/trees.length
  }
  M.v13AutoEdge=(trees,a,b)=>(predict(trees,a,b)-predict(trees,b,a))*.5
  M.v13AutoPick=(kind,options,weights)=>{
    const w=weights?.heads?.[kind]
    if(!w?.trees.length)return 0
    let best=0,top=w.margin
    for(let i=1;i<options.length;i++){
      const value=M.v13AutoEdge(w.trees,options[i].x,options[0].x)
      if(value>top){top=value;best=i}
    }
    return best
  }
  function legal(v,a){
    const u=v.units.find(t=>t.id===a.id)
    if(!u||u.side||!u.hp||u.acted)return false
    if(a.kind==='move')return M.moves(v,a.id,true,true).some(p=>M.distance(p,a)===0)
    const s=M.v4Visible(v)
    if(a.kind==='skill')return !!M.skillPreview(s,a.id,a.skill,a.target)
    if(a.kind==='attack')return !!M.preview(s,a.id,a.target,a.attack)
    const pool=s.commands?.[0]
    return a.kind==='order'&&a.order==='charge'&&pool&&!pool.used&&pool.points>=3
  }
  // Keep the direct action available. Filter only after finding the original
  // winner, so an empty policy exactly reproduces the parent.
  function choose(kind,plans,model){
    plans.sort((a,b)=>b.q-a.q)
    const options=plans.slice(0,7)
    const direct=plans.find(p=>p.direct)
    if(direct&&!options.includes(direct))options.push(direct)
    if(options.length<2)return options[0]
    if(model.decide||model.weights?.heads?.[kind])for(const p of options){
      p.x={...p.x,['choice_'+p.name]:1,parentValue:Math.round(p.q*1000)/1000}
    }
    const i=M.v13AutoPick(kind,options,model.weights)
    return options[model.decide?.(kind,options,i)??i]
  }
  function tactical(kind,rows,model){
    if(!rows.length)return
    const score=kind==='assist'?M.v1312Q:M.v1310Q
    const options=[{direct:true,name:'direct',x:{},q:0}]
    for(const r of rows)options.push({name:r.kind,x:r.x,q:score(r.x),plan:r})
    return choose(kind,options,model).plan
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const memo=model.memory??memory.get(s)??{}
    if(!model.memory)memory.set(s,memo)
    const chooseStrategy=x=>{
      const w=M.v138Weights
      const plans=M.v138Options(x).map(name=>({name,x,direct:name==='reserve',
        q:name==='reserve'?0:w.trees[name]?M.v138Value(x,w.trees[name])+(w.bias?.[name]??0):-Infinity}))
      return choose('strategy',plans.filter(p=>Number.isFinite(p.q)),model).name
    }
    const base=M.v138Turn(s,{...M.v138Model,memory:memo,choose:chooseStrategy},search)
    if(!base||running&&!running())return wrap(null)
    const opening=tactical('opening',M.v1310Proposals(s),model)
    const {chapter,round,seat}=s
    let cursor=0,pending,spent=false
    return wrap({...base,next(v=s){
      if(running&&!running()||v.chapter!==chapter||v.round!==round||v.seat!==seat||v.side||v.phase!=='playing')return null
      if(pending){
        const a=pending
        pending=null
        if(M.v1311Exchange(M.v4Visible(v),a))return a
      }
      if(opening&&cursor<opening.actions.length){
        const a=opening.actions[cursor++]
        if(legal(v,a))return a
        cursor=opening.actions.length
      }
      const a=base.next(v)
      if(spent||!M.v1311Strike(a))return a
      const plan=tactical('assist',M.v1312Options(v,a),model)
      if(!plan)return a
      spent=true
      pending=a
      return plan.cast
    }})
  }
})()
