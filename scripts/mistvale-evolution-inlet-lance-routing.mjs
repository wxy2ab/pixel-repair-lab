// R1 only. Inputs are the public scene and the existing Shoal-Net arm.
// Keep every original arm available to the offline searcher.
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'

export const common=Object.freeze({margin:.015,cost:.5,risk:0})
export const network='104956ba48036a1b6a54fcd17b131115042c9b804c9ba4e8ad680f0973518408'

export function route(c,arm){
  if(![2,3,4].includes(c?.slots)||!['eliminate','leaders'].includes(c.goal))return arm
  if(arm==='foundry')return 'caravan'
  if(arm==='line'&&c.goal==='leaders')return 'base'
  return arm
}

export function infer({model},c,x){
  return route(c,decide(predict(model,c,x),common))
}
