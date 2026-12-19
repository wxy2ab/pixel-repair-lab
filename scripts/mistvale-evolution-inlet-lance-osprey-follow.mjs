import {driver as direct} from './mistvale-evolution-inlet-lance-osprey-live.mjs'
import {driver as guard,offer} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
// After a first tactical change, continue the game from its actual board.
// Keep the baseline policy in charge until the next affordable warning.
export function driver(build,{net,burst}){
  return (M,ctx,base,record)=>{
    let changed=false
    const initial=direct(build,{net,arm:'once'})
    const follow=guard(initial,{net:burst,mode:'mist'},(...args)=>changed?offer(...args):null)
    return follow(M,ctx,base,e=>{
      if(e.stage==='osprey')changed=true
      record?.(e)
    })
  }
}
