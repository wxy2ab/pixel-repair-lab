import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {angle} from './mistvale-evolution-vigil-angle.mjs'

export const trials=experiment(new URL(import.meta.url),
  ['vigil-field','vigil-policy','vigil-hold','vigil-directions','vigil-angle'],['vigil-angle'],angle)
if(import.meta.main)await trials.cli()
