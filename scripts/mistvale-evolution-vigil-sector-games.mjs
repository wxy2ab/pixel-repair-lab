import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {sector} from './mistvale-evolution-vigil-sector.mjs'

export const trials=experiment(new URL(import.meta.url),[
  'vigil-field','vigil-policy','vigil-hold','vigil-directions','vigil-angle','vigil-sector'
],['vigil-sector'],sector)
if(import.meta.main)await trials.cli()
