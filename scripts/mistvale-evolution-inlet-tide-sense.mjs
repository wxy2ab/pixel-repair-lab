// Browser-safe posterior for one public activation, no game assets or traces.
import {field,distance} from './mistvale-evolution-inlet-tide-field.mjs'
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'

const dot=(x,w)=>{
  if(x.length!==w.length)throw Error('Unexpected input width')
  let y=0
  for(let j=0;j<x.length;j++)y+=x[j]*w[j]
  if(!Number.isFinite(y))throw Error('Non-finite model score')
  return y
}
export function predict(model,{refs,x}){
  if(model.kind!=='teams'||model.w.length!==5||model.aim.length!==48)throw Error('Expected public opponent model')
  const p=model.w.map(w=>1/(1+Math.exp(-Math.min(35,Math.max(-35,dot(x,w))))))
  const anchor=refs[0],v=[0,4,7,8,9,11,12,1].map(j=>x[j])
  const at=anchor.map((a,i)=>a+dot(refs.slice(1).flatMap(t=>v.map(r=>r*(t[i]-a))),model.aim))
  const [inbound,soon,lord,other,outbound]=p
  return {p,at,inbound,soon,lord,other,outbound}
}
export function forecast(model,board,memory){
  const groups=field(board,memory)
  return {sides:groups.map(t=>predict(model,t)),memory:groups.map(t=>t.mem)}
}
export function observer(model){
  let previous=null,round=0,view=null
  return (M,v)=>{
    if(v.round===round)return view
    const board=inspect(M,v)
    if(!board)return null
    const z=forecast(model,board,round+1===v.round?previous:null)
    previous=z.memory;round=v.round;view=z.sides
    return view
  }
}
// Numeric summaries for action choice. Preserve which events originate
// from the same adversary. A single enemy cannot count as a second front.
export function policyFeatures(model,target){
  const p=target.map(t=>predict(model,t)).sort((a,b)=>b.inbound-a.inbound)
  const a=p[0],b=p[1]
  const high=k=>Math.max(...p.map(t=>t[k]))
  const avg=k=>p.reduce((s,t)=>s+t[k],0)/p.length
  const pressure=p.reduce((s,t)=>s+t.inbound*(1-t.other),0)
  const projected=target[0].refs[2]
  return [...a.p,...(b?.p??[0,0,0,0,0]),high('lord'),high('soon'),high('outbound'),
    avg('other'),avg('inbound'),a.inbound*(b?.inbound??0),a.inbound-a.other,
    pressure,Math.min(2,distance(a.at,projected)/15),b?Math.min(2,distance(a.at,b.at)/20):0]
}
