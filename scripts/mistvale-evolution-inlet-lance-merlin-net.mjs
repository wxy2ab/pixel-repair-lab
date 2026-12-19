// Inference-only multi-output forecast. All probabilities refer to an
// actual proposed movement followed by the archived player's continuation.
export const outputs=['incoming','fire','fall','lost3','contact3','contact5','ambushed','fire3']
export function forward({w,n,h},x,z=new Float64Array(h),out=new Float64Array(outputs.length)){
  if(x.length!==n||w.length!==(h+1)*outputs.length+n*h)throw Error('Wrong model dimensions')
  let p=0
  for(let i=0;i<h;i++){
    let u=0
    for(let j=0;j<n;j++)u+=x[j]*w[p++]
    z[i]=u<0?.08*u:u
  }
  for(let k=0;k<outputs.length;k++){
    let t=w[p++]
    for(let i=0;i<h;i++)t+=z[i]*w[p++]
    out[k]=1/(1+Math.exp(-Math.max(-30,Math.min(30,t))))
  }
  return out
}
export function forecast(net,x){
  const v=forward(net,x)
  if(!v.every(Number.isFinite))throw Error('Invalid movement forecast')
  return Object.fromEntries(outputs.map((k,j)=>[k,v[j]]))
}
