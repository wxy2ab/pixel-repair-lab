// Release a selected assault now, wait exactly one own activation and
// reassess, or yield to the original alarm controller. An intervening
// danger warning always takes precedence over a pending movement order.
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {response} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {once,step,state,ready} from './mistvale-evolution-inlet-advance-policy.mjs'
import {features,estimate} from './mistvale-evolution-inlet-advance-value.mjs'
export function decide(model,x){
  if(model.hold)return 'base'
  const v=features(x)
  let best='base',score=model.margin
  for(const k of ['together','sprint','later-together','later-sprint']){
    if(!(model.evidence[k]>=2))continue
    const pred=estimate(model.weights[k],v)
    if(pred>score){score=pred;best=k}
  }
  return best
}
export function pursue(heads,choose){
  return (M,ctx,base,record)=>{
    const memory=state()
    let pending,running
    return v=>{
      if(running)return running(v)
      const x=scan(M,v),t=step(heads,x,memory)
      if(t?.kind==='alarm'){
        running=response(heads.hazard,t.arm)(M,ctx,base,record)
        return running(v)
      }
      if(pending){
        const arm=pending
        pending=null
        if(!x||!ready(x))return base(v)
        running=base
        return once(heads,arm)(M,ctx,base,record)(v)
      }
      if(t?.kind!=='wave')return base(v)
      const arm=choose(x)
      record({stage:'advance',arm,x,round:v.round})
      if(arm==='base')return base(v)
      if(arm.startsWith('later-')){
        pending=arm.slice(6)
        return base(v)
      }
      running=base
      return once(heads,arm)(M,ctx,base,record)(v)
    }
  }
}
