import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {frozen as timing} from './mistvale-evolution-entry-fit.mjs'
import {approval,vanguard} from './mistvale-evolution-vanguard.mjs'

const {model:routes,seal}=loadModel(),{brain,key}=trained(),{gate,key:entry}=timing()
export const lineage={routes:seal,brain:key,entry}
export function start(M,ctx,model){
  return vanguard(M,ctx,routes,brain,gate,x=>approval(model,x))
}
