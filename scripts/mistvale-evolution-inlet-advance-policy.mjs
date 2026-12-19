import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {response} from './mistvale-evolution-inlet-outlook-rush.mjs'

export const waves=['together','sprint']
// Plausible movement refreshes, not a promise of being able to pay.
// The action driver checks provisions again at each attempted purchase.
export function ready(x){
  return x.round>=5&&x.us3>=3&&(x.wind>=1||x.us2>=3&&x.gem>=1)
}
export function state(){
  return {declined:false,seen:false}
}
// The previous player commits to the first warning. Preserve this option
// including the ability to abstain. Test one new opening before commitment.
export function step(heads,x,memory){
  if(!x)return
  const risk=advice(heads.hazard,x)
  if(!memory.declined&&risk.alert){
    const arm=decide(heads.player,x)
    if(arm!=='base')return {kind:'alarm',arm}
    memory.declined=true
  }
  if(!memory.seen&&ready(x)){
    memory.seen=true
    return {kind:'wave'}
  }
}
export function first(heads,points,seat){
  const memory=state()
  for(const {x,offset,round,seat:s} of points){
    if(s!==seat)continue
    const pick=step(heads,x,memory)
    if(pick)return {...pick,offset,round,x}
  }
  return null
}
export function once(heads,arm){
  if(!waves.includes(arm))throw Error('Unknown advance')
  const h=heads.hazard
  return response({...h,cuts:{...h.cuts,[h.method]:-1}},arm)
}
// The wave model only receives public inputs. A skipped opening retains
// the prior player's warning response on subsequent turns.
export function player(heads,choose){
  return (M,ctx,base,record)=>{
    const memory=state()
    let running
    return v=>{
      if(running)return running(v)
      const x=scan(M,v),t=step(heads,x,memory)
      if(!t)return base(v)
      if(t.kind==='alarm'){
        running=response(heads.hazard,t.arm)(M,ctx,base,record)
        return running(v)
      }
      const arm=choose(x)
      record({stage:'advance',arm,x,round:v.round})
      if(arm==='base')return base(v)
      running=base
      return once(heads,arm)(M,ctx,base,record)(v)
    }
  }
}
