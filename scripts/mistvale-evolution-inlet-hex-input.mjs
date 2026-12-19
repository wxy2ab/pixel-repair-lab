// Inputs are taken at the first order of an activation. The memory
// given to the late option is exactly the opening public economy.
import {plane} from './mistvale-evolution-inlet-hex-plane.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
import {encode} from './mistvale-evolution-inlet-bastion-choices.mjs'
export function quantize(values){
  const v=new Int8Array(values.length)
  for(let i=0;i<v.length;i++){
    if(!Number.isFinite(values[i]))throw Error('Non-finite map input')
    v[i]=Math.max(-127,Math.min(127,Math.round(values[i]*127)))
  }
  return v
}
export function read(M,v,first=null){
  if(v.round!==(first?5:1))return null
  const {race,victory:rule}=v.config.stages?M.stageConfig(v.config,v.chapter):v.config
  const invest=first??look(M,v,'invest')
  if(!invest)return null
  const offer=first?inspect(M,v):null
  if(first&&!offer)return null
  const field=relations(M,v),g=plane(M,v)
  if(!g||!field)return null
  const late=offer?{enlist:{x:offer.x,stats:offer.stats},field}:null
  const x=encode('matrix',{rule,race,invest,field},late)
  return {invest,x,board:{w:g.w,h:g.h,c:g.c,anchor:g.anchor,values:quantize(g.values)}}
}
