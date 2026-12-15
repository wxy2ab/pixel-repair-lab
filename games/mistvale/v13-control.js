// Deployment policy. The self-play value network remains frozen while the
// ensemble compares additional strategies learned from matched rollouts.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v13Foundation=M.v13Turn
  M.v13Names=Object.freeze([...M.v13Names,'citadel','guild','wing','rapid','convoy','reserve','siege'])
  M.v13Compare=(x,model=M.v13Model,nets=M.v13Council)=>{
    const base=M.v13Predict(model.policy,x)
    const input=x.concat(base)
    const estimates=nets.map(net=>M.v13Predict(net,input))
    return M.v13Names.slice(0,9).map((_,i)=>{
      const mean=estimates.reduce((s,y)=>s+y[i],0)/estimates.length
      const low=Math.min(...estimates.map(y=>y[i]))
      return mean*.76+low*.24
    })
  }
  M.v13Deploy=(s,x,q)=>{
    const duel=s.gold.length===2,leaders=!!x[4],limit=M.townLimits(s)
    if(leaders&&!limit.actions&&!limit.trade)return duel?2:9
    // Starting another sanctum path cannot undo an existing branch.
    // Prefer compatible logistics. The formation choice remains dynamic.
    const slots=limit.actions||0
    const candidates=x[42]?[0,1,3]:duel?[0,1,2,3,4,5,6,7,8]:[2,3,4,5,6,7,8]
    let choice,best=-Infinity
    for(const k of candidates){
      if(k===2&&s.round>11)continue
      const prior=k===3?.12:k===2&&duel?.17:k===8&&!duel?.09:0
      const bonus=slots>1&&k===6?.1:slots===1&&k===6?-.16:0
      const score=q[k]+prior+bonus
      if(score>best){best=score;choice=k}
    }
    return choice
  }
  M.v13Driver=(s,index,model,search)=>{
    const t=index===9?M.v13Siege(s):index>=6?M.v13Wave(s,index-6,model,search):
      index>=3?M.v13Front(s,index-3,model,search):M.v13Option(s,index,model,search)
    return {...t,index,plan:{name:M.v13Names[index]}}
  }
  M.v13Turn=function(s,model=M.v13Model,search=true,running){
    if(!model||!M.v7Supported(s)||!s.units.some(u=>!u.side&&u.type==='leader'))return null
    if(running&&!running())return Promise.resolve(null)
    const x=M.v13State(s),q=M.v13Compare(x,model),index=M.v13Deploy(s,x,q)
    const t=M.v13Driver(s,index,model,search)
    if(!running)return t
    return Promise.resolve(running()?{...t,next:live=>running()?t.next(live):null}:null)
  }
})()
