// Learn the return, offensive effect and downside of a buff separately.
// Preserve V13.11's debuff evaluation, opening and single follow-up limit.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v1312Names=M.v1311Names
  M.v1312Model=Object.freeze({version:'13.12',weights:M.v1312Weights})
  const memory=new WeakMap()
  M.v1312Carry=(before,after)=>{
    if(after&&memory.has(before))memory.set(after,memory.get(before))
    memory.delete(before)
  }
  M.v1312Estimate=(x,trees)=>{
    let score=0,attack=0,downside=0
    for(let t of trees){
      while(t.length===4)t=x[t[0]]<=t[1]?t[2]:t[3]
      score+=t[0];attack+=t[1];downside+=t[2]
    }
    const n=trees.length
    return {score:x.net+score/n,attack:x.boostAttack+attack/n,downside:downside/n}
  }
  M.v1312Value=(p,w)=>p.score+w.offense*p.attack-w.risk*p.downside-w.margin
  M.v1312Q=(x,w=M.v1312Weights)=>{
    if(!x.buff||!w)return M.v1311Q(x)
    const p=M.v1312Estimate(x,w.trees)
    p.score+=(w.credit??0)*(x.rankEdge??0)
    return M.v1312Value(p,w)
  }
  function prepare(view,rows,w){
    const options=M.v1312Enrich(view,rows)
    if(w?.growth)for(const r of options)if(r.kind==='buff')Object.assign(r.x,M.v1312Growth(view,r))
    return options
  }
  M.v1312Options=(live,a)=>prepare(live,M.v1311Options(live,a),M.v1312Weights)
  M.v1312Pick=(rows,w)=>{
    let top=0,pick=-1
    for(const [i,r] of rows.entries()){
      const q=M.v1312Q(r.x,w)
      if(q>top){top=q;pick=i}
    }
    return pick
  }
  M.v1312Turn=(s,model=M.v1312Model,search=true,running)=>{
    const wrap=v=>running?Promise.resolve(v):v
    if(!model||running&&!running())return wrap(null)
    const memo=model.memory??memory.get(s)??{}
    if(!model.memory)memory.set(s,memo)
    let live=s
    const parent=M.v1311Turn(s,{...model,memory:memo,assist:rows=>{
      if(!model.assist&&!rows.some(r=>r.x.buff))return M.v1311Pick(rows)
      const enriched=prepare(live,rows,model.weights)
      return model.assist?model.assist(enriched):M.v1312Pick(enriched,model.weights)
    }},search)
    if(!parent||running&&!running())return wrap(null)
    return wrap({...parent,next(view=s){
      if(running&&!running())return null
      live=view
      return parent.next(view)
    }})
  }
})()
