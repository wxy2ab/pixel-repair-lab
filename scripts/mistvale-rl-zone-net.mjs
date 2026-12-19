// Compact movement-outcome model for the masked live player.
import {fields} from './mistvale-rl-zone.mjs'
export const outputs=['fire','kill','target','fall','dealt','taken']
export function predictor(net){
  const {center,factor,width,W,B,D,C,R}=net
  const count=fields.length,n=outputs.length
  if(!Number.isInteger(width)||width<1||width>256||net.format!==1||
    JSON.stringify(net.fields)!==JSON.stringify(fields)||JSON.stringify(net.labels)!==JSON.stringify(outputs))throw Error('Unknown movement model')
  for(const [a,k] of [[center,count],[factor,count],[W,count*width],[B,width],[D,width*n],[C,n],[R,count*n]])
    if(!a||a.length!==k||!a.every(Number.isFinite))throw Error('Invalid movement parameters')
  return x=>{
    if(x.length!==count||!x.every(Number.isFinite))throw Error('Invalid movement input')
    const h=Float64Array.from(B),out=Array.from(C)
    for(let i=0;i<count;i++){
      const v=Math.max(-5,Math.min(5,(x[i]-center[i])*factor[i]))
      if(!v)continue
      for(let j=0;j<width;j++)h[j]+=W[i*width+j]*v
      for(let j=0;j<n;j++)out[j]+=R[i*n+j]*v
    }
    for(let i=0;i<width;i++){
      const t=Math.tanh(h[i])
      for(let j=0;j<n;j++)out[j]+=D[i*n+j]*t
    }
    const values={}
    outputs.forEach((k,j)=>{
      values[k]=j<4?1/(1+Math.exp(-out[j])):30*Math.exp(Math.max(-12,Math.min(3,out[j])))
      if(!Number.isFinite(values[k]))throw Error('Invalid movement score')
    })
    return values
  }
}
