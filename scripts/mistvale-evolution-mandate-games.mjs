import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {mandate} from './mistvale-evolution-mandate.mjs'
export const trials=experiment(new URL(import.meta.url),['mandate','adaptive-driver','reactive-format'],
  ['swap'],(M,ctx)=>mandate(M,ctx,()=>true))
if(import.meta.main)await trials.cli()
