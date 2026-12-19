// Browser-safe alternative. Compare two estimates on the visible board.
// When a stationary order already has ample damage, keep the incumbent
// unless repositioning adds more than that existing surplus.
import {rally} from './mistvale-evolution-inlet-rally-policy.mjs'

export function worthwhile({standing,expected,need}){
  return expected>=need&&(standing<need||expected-standing>standing-need)
}

export function withMargin(formation){
  return (M,ctx,base,record)=>live=>{
    let original,declined
    const notify=t=>{if(!declined)ctx.notify(t)}
    const observe=t=>{
      if(worthwhile(t.plan))record(t)
      else declined=t.proposed
    }
    const turn=formation(M,{...ctx,notify},v=>(original=base(v)),observe,'spread')(live)
    return {next(state=live){
      if(declined)return original.next(state)
      const action=turn.next(state)
      // The incumbent already advanced once when proposing this action.
      return declined??action
    }}
  }
}
export const margin=withMargin(rally)
