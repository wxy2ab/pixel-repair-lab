// Single-exchange variant. The caller retains the original visible bag
// and command points. Only Crown's local estimator is constrained.
import {contact,crown} from './mistvale-evolution-inlet-lance-starling-contact.mjs'
export function single(build){
  return (M,ctx,base,record)=>{
    const start=build(M,ctx,base,record)
    let turn,steps
    const P=Object.create(M,{
      v4Visible:{value:v=>{
        const s=M.v4Visible(v)
        if(!s.bag?.skyhorn)return s
        return Object.create(s,{bag:{value:{...s.bag,skyhorn:0},enumerable:true}})
      }},
      moves:{value:(...args)=>steps>=5?[]:M.moves(...args)},
      recipients:{value:(...args)=>steps>=5?[]:M.recipients(...args)}
    })
    const next=crown(()=>start)(P,ctx,base,e=>{steps++;record(e)})
    return v=>{
      if(!turn&&contact(M,v))turn=next
      steps=0
      return (turn??start)(v)
    }
  }
}
