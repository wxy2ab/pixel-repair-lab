import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {vigil} from './mistvale-evolution-vigil-policy.mjs'

export const trials=experiment(new URL(import.meta.url),['vigil-field','vigil-policy'],['vigil'],vigil)
if(import.meta.main)await trials.cli()
