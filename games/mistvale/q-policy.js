// Shared dueling network. No history, dice or UI dependencies.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const actions=M.qPlanNames.length
  // Flat parameters: h input rows, one value row, then all advantage rows.
  // Each row ends in a bias. Replay can reuse the two scratch buffers.
  function qForward(x,model,hidden=[],out=[],phi=0){
    const {w,h,n}=model
    if(x.length!==n)throw Error('Q feature count changed')
    let k=0
    for(let j=0;j<h;j++){
      let z=0
      for(let i=0;i<n;i++)z+=x[i]*w[k++]
      hidden[j]=Math.tanh(z+w[k++])
    }
    let v=0,mean=0
    for(let a=-1;a<actions;a++){
      let z=0
      for(let j=0;j<h;j++)z+=hidden[j]*w[k++]
      z+=w[k++]
      if(a<0)v=z
      else {out[a]=z;mean+=z/actions}
    }
    // V2 bounds the unshaped action return, then restores the offset
    // expected by the TD loss. Keep the original linear V1 head reproducible.
    for(let a=0;a<actions;a++){
      out[a]+=v-mean
      if(model.full)out[a]=Math.tanh(out[a]+phi)-phi
    }
    return out
  }
  function qArgmax(values,mask){
    let best=-1
    for(let a=0;a<actions;a++)if((mask&(1<<a))&&(best<0||values[a]>values[best]))best=a
    if(best<0||!Number.isFinite(values[best]))throw Error('Invalid Q prediction')
    return best
  }
  function qBest(o,model=o?.full?M.qFullModel:M.qModel){
    if(!o||!model)return null
    if(o.plans&&!!model.full!==o.full)throw Error('Wrong Q controller')
    const raw=qForward(o.x,model,[],[],o.phi)
    const index=qArgmax(raw,o.mask)
    // Undo potential shaping. Invalid/duplicate actions have no Q estimate.
    const values=raw.map((q,i)=>o.mask&(1<<i)?q+o.phi:null)
    return {index,values,q:values[index],plan:o.plans?.[index]}
  }
  function qDecision(s,model=M.qFullModel??M.qModel){return qBest(M.qObserve(s,model?.full),model)}
  Object.assign(M,{qForward,qArgmax,qBest,qDecision})
})()
