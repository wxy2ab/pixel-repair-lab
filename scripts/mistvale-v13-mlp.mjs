// Deterministic CPU implementation. A row contains an observation, one or
// more regression targets and optional weights (unobserved heads are masked).
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function network(widths,seed){
  const rng=random(seed)
  return widths.slice(1).map((n,i)=>{
    const m=widths[i],last=i===widths.length-2
    return {n,last,w:Array.from({length:n*(m+1)},(_,j)=>j%(m+1)===m?0:
      (rng()-.5)*Math.sqrt((last?3:18)/m))}
  })
}
export function optimize(net,rows,{seed=13,epochs=6,rate=.002,batch=96,decay=.0002}={}){
  const rng=random(seed),order=Uint32Array.from(rows,(_,i)=>i)
  const zeros=n=>new Float64Array(n)
  const layers=net.map(({w,n,last})=>({w,n,last,g:zeros(w.length),m:zeros(w.length),v:zeros(w.length),
    out:zeros(n),grad:zeros(n)}))
  const tail=layers.at(-1)
  let step=0
  for(let epoch=0;epoch<epochs;epoch++){
    for(let i=rows.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1)),t=order[i]
      order[i]=order[j];order[j]=t
    }
    for(let i=0;i<rows.length;i++){
      const [x,target,mask]=rows[order[i]]
      let input=x
      for(const layer of layers){
        const {n,w,last,out}=layer
        let k=0
        for(let j=0;j<n;j++){
          let v=0
          for(let p=0;p<input.length;p++)v+=w[k++]*input[p]
          v+=w[k++]
          out[j]=last?v:Math.max(0,v)
        }
        input=out
      }
      // Huber loss prevents a lucky early kill from dominating the update.
      for(let j=0;j<tail.n;j++)tail.grad[j]=Math.max(-1,Math.min(1,tail.out[j]-target[j]))*(mask?.[j]??1)
      for(let l=layers.length-1;l>=0;l--){
        const {n,g,w,grad}=layers[l],prev=layers[l-1]
        const u=prev?.out??x
        if(prev)prev.grad.fill(0)
        let k=0
        for(let j=0;j<n;j++){
          const dy=grad[j]
          if(!dy){k+=u.length+1;continue}
          for(let p=0;p<u.length;p++){
            g[k]+=u[p]*dy
            if(prev&&u[p]>0)prev.grad[p]+=w[k]*dy
            k++
          }
          g[k++]+=dy
        }
      }
      if((i+1)%batch&&i+1<rows.length)continue
      step++
      const a=rate*(1-.75*epoch/epochs)*Math.sqrt(1-.999**step)/(1-.9**step)
      const count=i%batch+1
      for(const {w,g,m,v} of layers){
        for(let j=0;j<w.length;j++){
          const d=g[j]/count
          m[j]=.9*m[j]+.1*d
          v[j]=.999*v[j]+.001*d*d
          w[j]-=a*m[j]/(Math.sqrt(v[j])+1e-8)+rate*decay*w[j]
          g[j]=0
        }
      }
    }
  }
  return net
}
export const compact=net=>net.map(l=>({...l,w:l.w.map(v=>+v.toFixed(6))}))
