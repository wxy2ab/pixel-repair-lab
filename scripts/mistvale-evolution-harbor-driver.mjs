import {truce} from './mistvale-evolution-truce-play.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'

// Freeze at the boundary between training and fresh development maps.
// No map signatures, opponent plans or random state are inputs.
export function enabled(config){
  return config.victory==='leaders'&&config.sides===2&&!config.townLimits?.actions
}
export const plan=Object.freeze({start:2,fire:6,span:2,gate:13,size:2,axis:1})
export function driver(M,ctx,{intent},record=()=>{}){
  const base=truce(M,ctx,intent,()=>'base')
  const attack=convoy(M,ctx,intent,plan,record)
  return live=>enabled(live.config)?attack(live):base(live)
}
