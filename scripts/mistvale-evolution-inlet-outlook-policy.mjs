import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {keepguard} from './mistvale-evolution-inlet-keepguard-policy.mjs'

export const tactics=['sortie','escort']
export function resolve(mode,x){
  if(tactics.includes(mode))return mode
  if(mode!=='adaptive')throw Error('Invalid response')
  return x.us4>=3&&x.wind>=2&&x.usStep<=x.wind+1?'sortie':'escort'
}
// Keep the same baseline and its memory through the first actual warning.
// Recheck the danger each round; a past warning never locks the garrison.
export function react(model,mode){
  return (M,ctx,base,record)=>v=>{
    const x=scan(M,v)
    if(!x)return base(v)
    const risk=advice(model,x)
    if(!risk.alert)return base(v)
    const tactic=resolve(mode,x)
    record({stage:'warning',round:v.round,tactic,scores:risk.scores,x})
    return keepguard({until:0,radius:0},tactic)(M,ctx,base,record)(v)
  }
}
