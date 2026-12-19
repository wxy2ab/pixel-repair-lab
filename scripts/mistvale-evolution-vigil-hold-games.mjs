import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {hold} from './mistvale-evolution-vigil-hold.mjs'

export const trials=experiment(new URL(import.meta.url),
  ['vigil-field','vigil-policy','vigil-hold'],['vigil-hold'],hold)
if(import.meta.main)await trials.cli()
