// A small, public inference function. The score uses one frame only.
// No replay or model-selection code is required in the browser.
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
export function estimate(model,x){
  let z=model.intercept
  for(const [feature,weight] of Object.entries(model.weights)){
    if(!Number.isFinite(x[feature]))throw Error('Missing threat feature '+feature)
    z+=weight*x[feature]
  }
  return 1/(1+Math.exp(-z))
}
export function earlyThreat(M,live,models,phase='start'){
  if(!['start','end'].includes(phase))throw Error('Unexpected decision window')
  if(live.round<1||live.round>models.finalRound||live.config.victory!=='leaders'||
     ![3,4].includes(live.config.sides)||!live.config.townLimits?.actions)return null
  const x=observeThreat(M,live)
  if(!x)return null
  const result={}
  for(const target of ['attacked','damaged','lost']){
    const head=models[phase][target],score=estimate(head,x)
    result[target]={score,alert:score>=head.threshold}
  }
  return result
}
