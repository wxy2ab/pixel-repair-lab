// Browser-safe. Create once per game, just like player() in relay-policy.
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {tactics} from './mistvale-evolution-relay-tactics.mjs'
import {sense} from './mistvale-evolution-campaign-policy.mjs'

// Only two ballots can affect {base:'shared', axis:'flank'}. Both must
// observe every menu, even when the other expert casts the deciding vote.
export function gate(sharedPolicy,events=null){
  const general=shared(sharedPolicy),flank=tactics('flank'),phase=sense()
  let committed
  return (kind,plans,natural=0)=>{
    if(natural!==0)throw Error('Expected the natural plan at index zero')
    if(committed===false)return natural
    const x=plans[0].x,mode=phase(x)
    const ballot=general(kind,plans)
    const advice=flank(kind,plans,natural)
    // draft() has no axis fallback other than the natural plan.
    const proposed=kind==='edit-axis'?(advice??natural):ballot
    if(!Number.isInteger(proposed)||!plans[proposed])throw Error('Invalid sharedAxis proposal')
    if(committed===undefined&&proposed!==natural){
      const city=x.city===1||x.city===true
      committed=city&&kind==='edit-axis'&&ballot===0
      events?.push({kind,mode,city,shared:ballot,proposed,choice:committed?proposed:natural,accepted:committed})
    }
    return committed?proposed:natural
  }
}
