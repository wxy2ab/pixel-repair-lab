// Generalize the opening from the five fast losses. Same base controller
// and all physical assignments, including those already recovered.
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {boost} from './mistvale-evolution-joint-boost.mjs'
export function player(M,ctx,model,mode){
  let active=false
  return boost(M,{...ctx,notify:e=>{
    ctx.notify({...e,opening:!active})
    active=true
  }},model,mode)
}
export const trials=experiment(new URL(import.meta.url),['joint-boost'],['bank','early'],player)
if(import.meta.main)await trials.cli()
