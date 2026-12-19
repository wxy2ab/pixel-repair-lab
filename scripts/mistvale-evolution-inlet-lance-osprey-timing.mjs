// The early test transfers an end-position hazard model to the start of a
// turn. This is a policy experiment, not a calibrated start forecast.
import {offer,driver as end} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
export const phases=['early','late']
export const arms=['early-vigor','early-mist','late-vigor','late-mist']
export const active=r=>r>=4&&r<=8
export function driver(build,{arm,net},ask=offer){
  if(arm==='keep')return build
  if(!arms.includes(arm))throw Error('Unknown budget timing')
  const [when,mode]=arm.split('-')
  if(when==='late')return end(build,{mode,net},(M,v)=>active(v.round)?ask(M,v,net,mode):null)
  return (M,ctx,base,record=()=>{})=>{
    let used=false
    const original=build(M,ctx,base,record)
    return initial=>{
      if(used||!active(initial.round))return original(initial)
      const p=ask(M,initial,net,mode)
      if(!p)return original(initial)
      used=true
      let i=0,turn
      return {next(v=initial){
        if(i===p.actions.length){
          // Plan only after observing the real spent budget, gear and HP.
          turn??=original(v)
          return turn.next(v)
        }
        const action=p.actions[i]
        const e={stage:'osprey-supply',round:v.round,mode,type:p.type,price:p.price,
          probability:p.probability,index:i++}
        record(e);ctx.notify({...e,action})
        return action
      }}
    }
  }
}
