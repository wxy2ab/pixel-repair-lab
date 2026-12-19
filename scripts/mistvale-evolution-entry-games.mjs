import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {trained as predictor} from './mistvale-evolution-march-fit.mjs'
import {entry} from './mistvale-evolution-entry-policy.mjs'

const {brain}=trained(),{model:march}=predictor()
export function player(M,ctx,model,mode){
  return entry(M,ctx,{...model,march},brain,()=>mode==='defer'?2:1)
}
export const trials=experiment(new URL(import.meta.url),['entry-policy','joint-fit','joint-brain',
  'joint-policy','joint-orders','joint-search','march-field','rendezvous-sight'],['defer','now'],player)
if(import.meta.main)await trials.cli()
