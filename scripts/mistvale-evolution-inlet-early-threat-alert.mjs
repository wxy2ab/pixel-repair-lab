// Use the observed board at turn start or immediately before 'end'.
// Public scores are candidate-search triggers, never guaranteed casualties.
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
import {estimate,earlyThreat} from './mistvale-evolution-inlet-early-threat-score.mjs'
export function alertFor(M,live,models,phase='start'){
  const {sides,victory,townLimits}=live.config
  if(sides!==2)return earlyThreat(M,live,models.multi,phase)
  if(victory!=='leaders'||!townLimits?.actions||live.round<1||live.round>models.duel.finalRound)return null
  if(!['start','end'].includes(phase))throw Error('Unexpected decision window')
  const x=observeThreat(M,live)
  if(!x)return null
  return Object.fromEntries(Object.entries(models.duel[phase]).map(([target,h])=>{
    const score=estimate(h,x)
    return [target,{score,alert:score>=h.threshold}]
  }))
}
