// Decision-side code. The caller supplies the same protected view to
// all seats. Keep the original controller until the first real contact.
import {frame,trajectory} from './mistvale-evolution-inlet-prospect-state.mjs'
import {predict} from './mistvale-evolution-inlet-prospect-value.mjs'
import {player} from './mistvale-evolution-inlet-contact-policy.mjs'
import {choose} from './mistvale-evolution-inlet-contact-model.mjs'

export const variants=['base','live','preserve','recover','selective']
export function route(model,x,p){
  if(!x)return Object.fromEntries(variants.map(k=>[k,'base']))
  if(!(p>=0&&p<=1&&Number.isFinite(p)))throw Error('Expected a probability')
  const chance=1/x.players
  const live=model.head==='base'?'base':choose(model.head==='recent'?model.recent:model.long,x,
    model.head==='bold'?0:model.head==='cautious'?1:.5)
  // Compare two fixed changes separately before combining them. No
  // access to whether this seat actually won the historical game.
  const preserve=p>=chance+.08?'base':live
  const behind=p<chance-.08
  const rally=behind?choose(model.long,x,0):live
  return {base:'base',live,preserve,recover:rally,selective:behind?rally:preserve}
}
export function deploy(model,value,variant='selective'){
  if(!variants.includes(variant))throw Error('Unknown route')
  return (M,ctx,base,record)=>{
    const extend=trajectory()
    let current,selected=false
    const normal=player(x=>{
      if(!current||current.round!==x.round)throw Error('Missing current turn')
      const p=predict(value,current)
      const arm=route(model,x,p)[variant]
      record({stage:'prospect',p,arm,variant})
      selected=true
      return arm
    })(M,ctx,base,record)
    return v=>{
      if(!selected)current=extend(frame(M,v))
      return normal(v)
    }
  }
}
