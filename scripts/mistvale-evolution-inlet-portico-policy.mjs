// First four rounds are identical. At the fifth decision use ONLY the
// position on this economic route, not the baseline game's fifth round.
import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {select} from './mistvale-evolution-inlet-grid-player.mjs'
export const branches=['caravan','normal','guild','line']
export function decision(model,group,x){
  const a=select(model,group,'enlist',x)
  return a==='base'?'caravan':a
}
export function transition(group,source){
  return (M,ctx,base,record)=>{
    const start=grow(M,ctx,base,record,routes.caravan)
    let drive
    return live=>{
      if(live.round<5)return start(live)
      if(!drive){
        if(live.round!==5)return start(live)
        const x=look(M,live,'enlist')
        const arm=typeof source==='string'?source:decision(source,group,x)
        if(!branches.includes(arm))throw Error('Unknown post-investment plan')
        record({stage:'pivot',arm,x,round:5})
        drive=arm==='caravan'?start:arm==='normal'?base:release(M,ctx,base,record,plans[arm])
      }
      return drive(live)
    }
  }
}
