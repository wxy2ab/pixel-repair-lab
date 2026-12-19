import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {trained as predictor} from './mistvale-evolution-march-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {vanguard} from './mistvale-evolution-vanguard.mjs'

const {brain}=trained(),{model:march}=predictor(),{gate}=frozen()
export const trials=experiment(new URL(import.meta.url),['vanguard','entry-policy','entry-fit','joint-brain',
  'joint-policy','joint-orders','joint-search','march-field','rendezvous-sight','adaptive-driver','reactive-format'],
  ['draft'],(M,ctx,model)=>vanguard(M,ctx,{...model,march},brain,gate,()=>true))
if(import.meta.main)await trials.cli()
