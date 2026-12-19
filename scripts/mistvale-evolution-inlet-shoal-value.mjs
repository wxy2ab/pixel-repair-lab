// Portable, per-activation evaluation. This module never imports an archive.
import {family,opening} from './mistvale-evolution-inlet-shoal-policy.mjs'
export function vector(norm,c,x){
  const z=opening(c,'local')
  for(const k of norm.keys)z.push(x[k])
  const v=z.map((q,j)=>Math.max(-3,Math.min(3,(q-norm.mean[j])*norm.inv[j])))
  if(!v.every(Number.isFinite))throw Error('Missing board input')
  v[0]=1
  return v
}
export function activation(vector,W,n){
  const y=[]
  for(let h=0;h<n;h++){
    let s=0
    for(let j=0,k=h*vector.length;j<vector.length;j++)s+=vector[j]*W[k+j]
    y.push(Math.tanh(s))
  }
  return [1,...y]
}
export function value(state,k,U){
  let s=0
  for(let j=0,off=k*state.length;j<state.length;j++)s+=state[j]*U[off+j]
  return s
}
export function predict(model,c,x){
  if(!x)return []
  const v=vector(model.norm,c,x),{arms,offset}=model.heads[family(c)]
  const all=model.nets.map(net=>activation(v,net.W,model.width))
  return arms.map((arm,j)=>{
    const outputs=[]
    for(let r=0;r<4;r++){
      const k=offset+4*j+r
      let s=0
      for(let i=0;i<all.length;i++)s+=value(all[i],k,model.nets[i].U)
      outputs.push(s/all.length)
    }
    const [win,timeout,lost,hit]=outputs
    return {arm,win,timeout,lost,hit}
  })
}
export function decide(pred,rule){
  let best='base',score=rule.margin
  for(const t of pred){
    const u=t.win-rule.cost*Math.max(0,t.timeout)-rule.risk*Math.max(0,t.lost)
    if(u>score){score=u;best=t.arm}
  }
  return best
}
