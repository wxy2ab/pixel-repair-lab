// Fixed crossed design. The two candidate bundles and their two controls
// get the same timing, purchase limits, observation boundary and opponent.
import {counter} from './mistvale-evolution-inlet-ground-patience-counter.mjs'
import {openTown} from './mistvale-evolution-inlet-ground-policy.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'

export const pairs=Object.freeze([
  Object.freeze(['guild-picket','line-picket']),
  Object.freeze(['line-release','guild-release'])
])
export const arms=Object.freeze(pairs.flat())
export const baseline='base'
export const budget=Object.freeze({first:4,last:7,purchasesPerTurn:2,stepsPerTurn:8})
export function parameters(arm){
  if(!arms.includes(arm))throw Error('Unknown ground opening')
  const [program,kind]=arm.split('-')
  return {start:budget.first,kind,radius:kind==='picket'?4:0,until:kind==='picket'?12:7,program}
}
export function eligible(v){
  const c=v.config
  return !!c&&c.sides>=3&&c.victory==='eliminate'&&!c.townLimits?.actions
}
export function driver(arm){
  if(arm===baseline)return (_M,_ctx,base)=>base
  const q=parameters(arm)
  return (M,ctx,base,record=()=>{})=>{
    const run=commit(M,ctx,base,record,(P,c,ai,log)=>{
      const line=counter(q)(P,c,ai,log),buy=openTown(q.program,'cover')(P,c,line,log)
      return v=>v.round>=q.start&&v.round<=budget.last?buy(v):line(v)
    })
    return v=>eligible(v)?run(v):base(v)
  }
}
// Exactly one map, physical seat and opponent across all paired arms. Avoid
// comparing a best-of-two with a baseline chosen using less search.
export function schedule(){
  return pairs.map(([candidate,control])=>({candidate,control,budget}))
}
